# MecaniApp — Modelo de datos y motor de despacho

**Stack:** Expo (React Native) + Firebase (Firestore, Auth, Cloud Functions, FCM)
**Mapas:** MapLibre + OpenStreetMap — *no* Google Maps (ver §6)

---

## 1. Colecciones de Firestore

### `usuarios/{uid}`
Perfil común. El rol define qué app ve.

```
uid            string
rol            'cliente' | 'mecanico'
nombre         string
telefono       string          // verificado por SMS, es el login
fotoUrl        string?
creadoEn       timestamp
activo         bool            // false = suspendido por la plataforma
```

### `vehiculos/{vehiculoId}`
Un cliente puede tener varios. Es la base para fusionar con Copiloto del Conductor.

```
propietarioUid string
tipo           'auto' | 'moto' | 'camion'
marca          string
modelo         string
anio           number
placa          string
color          string?
```

### `mecanicos/{uid}`
Documento aparte del perfil: cambia mucho más seguido y lo lee el despacho.

```
uid              string
estado           'offline' | 'disponible' | 'ocupado'
ubicacion        geopoint        // última posición conocida
geohash          string          // ← CLAVE. Precisión 6-7 caracteres
ubicacionEn      timestamp       // si tiene más de 5 min → se considera offline
especialidades   string[]        // ['electrico','llantas','bateria','cerrajeria']
tiposVehiculo    string[]        // ['auto','moto']
saldo            number          // Bs. Si <= 0 no recibe solicitudes
calificacion     number          // promedio 1-5
serviciosTotal   number
verificado       bool            // documentos revisados a mano por vos
docs             { ci, licencia, foto, referencia }
```

### `solicitudes/{solicitudId}`
El corazón de la app.

```
clienteUid       string
vehiculoId       string?
tipoVehiculo     'auto' | 'moto' | 'camion'
categoria        'llanta' | 'bateria' | 'electrico' | 'combustible' | 'cerrajeria' | 'otro'
descripcion      string          // texto libre del cliente
fotos            string[]        // Storage. Muy útil para el diagnóstico previo
ubicacion        geopoint
geohash          string
direccionTexto   string          // referencia humana: "2do anillo, frente a X"
estado           'buscando' | 'asignada' | 'en_camino' | 'en_sitio'
                 | 'completada' | 'cancelada' | 'sin_respuesta'
precioBase       number          // costo de desplazamiento, visible ANTES de confirmar
mecanicoUid      string?
notificados      string[]        // a quiénes ya se ofreció (no repetir en la ronda 2)
rondaActual      number
creadaEn         timestamp
asignadaEn       timestamp?
completadaEn     timestamp?
comisionCobrada  number?
```

### `solicitudes/{id}/ofertas/{mecanicoUid}` — subcolección
Si más adelante permitís contraoferta tipo inDrive, el lugar ya está.

```
mecanicoUid  string
monto        number
etaMinutos   number
creadaEn     timestamp
```

### `movimientos/{movimientoId}`
Libro contable del saldo del mecánico. **Nunca edites `saldo` sin escribir acá.**

```
mecanicoUid      string
tipo             'recarga' | 'comision' | 'ajuste' | 'bono'
monto            number          // positivo suma, negativo resta
saldoResultante  number
solicitudId      string?
referencia       string?         // comprobante de la recarga
creadoEn         timestamp
```

### `calificaciones/{id}`

```
solicitudId   string
deUid         string
paraUid       string
estrellas     number
comentario    string?
```

---

## 2. El problema del geohash — leer antes de codear

**Firestore no soporta consultas geoespaciales.** No podés preguntar "mecánicos a menos de 5 km". La solución estándar es geohash:

1. Convertís lat/lng en un string tipo `6mc7v2`. Puntos cercanos comparten prefijo.
2. Guardás ese string en cada mecánico, junto al geopoint.
3. Para buscar cerca, calculás los rangos de geohash que cubren el radio y hacés varias consultas de rango (`>=` / `<=`) en paralelo.
4. Los resultados traen falsos positivos (el geohash cubre un cuadrado, no un círculo) → filtrás por distancia real en código.

Librería: `geofire-common` (oficial de Firebase, corre en Node y en React Native).

```js
import { geohashForLocation, geohashQueryBounds, distanceBetween } from 'geofire-common'

// Al actualizar la posición del mecánico:
const geohash = geohashForLocation([lat, lng])

// Al despachar:
const bounds = geohashQueryBounds([lat, lng], radioMetros)
// → varias queries en paralelo, después filtrar con distanceBetween()
```

---

## 3. Motor de despacho (Cloud Function)

Se dispara con `onCreate` de `solicitudes`.

```
RONDA 1 — radio 3 km
  buscar mecánicos con:
    estado == 'disponible'
    saldo > 0
    verificado == true
    tiposVehiculo incluye el de la solicitud
    ubicacionEn dentro de los últimos 5 min
  ordenar por distancia real
  notificar por FCM a los primeros 5
  esperar 90 segundos

RONDA 2 — radio 6 km, excluyendo los ya notificados
  esperar 90 segundos

RONDA 3 — radio 12 km
  esperar 120 segundos

Si nadie acepta → estado = 'sin_respuesta'
  → avisar al cliente con honestidad y ofrecer el número de una grúa
  → REGISTRAR EL EVENTO
```

> Las solicitudes **sin respuesta** son tu métrica más importante: te dicen exactamente dónde y a qué hora te falta cobertura. No las escondas.

**Primero en aceptar gana.** Resolver con transacción para evitar que dos mecánicos tomen la misma solicitud:

```js
await db.runTransaction(async (tx) => {
  const snap = await tx.get(solicitudRef)
  if (snap.data().estado !== 'buscando') throw new Error('ya-asignada')
  tx.update(solicitudRef, { estado: 'asignada', mecanicoUid, asignadaEn: now })
  tx.update(mecanicoRef, { estado: 'ocupado' })
})
```

---

## 4. Reglas de seguridad — lo mínimo indispensable

- El cliente lee y escribe **solo sus propias** solicitudes.
- El mecánico lee una solicitud solo si está en `notificados` o si es el `mecanicoUid` asignado.
- `saldo` **no** es escribible desde el cliente. Solo Cloud Functions.
- `verificado` **no** es escribible desde el cliente. Solo vos, a mano.
- El `estado` de la solicitud solo avanza en el orden permitido; nunca retrocede.
- Nadie puede leer la colección completa de `mecanicos` — protege tu red de la competencia.

---

## 5. Orden de construcción

| # | Qué | Por qué en este orden |
|---|-----|----------------------|
| 1 | Modelo de datos + reglas | Lo único caro de cambiar después |
| 2 | Auth por SMS | Todo cuelga de la identidad |
| 3 | Motor de despacho + geohash | El riesgo técnico real. Probarlo con datos falsos |
| 4 | **App del MECÁNICO** | El cuello de botella es la oferta, no la demanda |
| 5 | App del cliente | Recién cuando haya mecánicos conectados |
| 6 | Saldo y comisión | Al principio comisión 0%. No lo construyas todavía |

**Por qué la app del mecánico primero:** sin mecánicos conectados, la app del cliente no sirve para nada. Mientras tanto vos podés despachar a mano por WhatsApp del lado del cliente. Al revés no funciona.

---

## 6. Nota sobre mapas — importante para Bolivia

**No uses Google Maps Platform.** Dos razones:

1. Google eliminó el crédito de $200/mes el 1-mar-2025. Ahora es free tier por SKU (10.000 eventos/mes en Essentials) y después ~$5 por cada 1.000 llamadas de geocoding/rutas.
2. Bolivia tiene topes de $100–300/mes en tarjetas al exterior por la escasez de divisas. **El riesgo no es que sea caro: es que un mes no puedas pagarlo y se te corte el servicio en producción.**

Alternativa: **MapLibre GL + tiles de OpenStreetMap**. Gratis, sin tarjeta, y OSM tiene buena cobertura de Santa Cruz. Para geocodificación inversa (coordenada → dirección): Nominatim o Photon.

Firebase sí podés usarlo: Firestore es prácticamente gratis a esta escala, y FCM (notificaciones push) es gratis e ilimitado.

---

## 7. Seguridad de las personas — no es opcional

Santa Cruz concentra el 36,95% de las denuncias de alta connotación del país, y hay casos documentados (dic-2025, abr-2026) de delincuentes que pidieron un servicio por app a una coordenada y emboscaron al prestador al llegar. **El expuesto en MecaniApp es el mecánico.**

Mínimo desde la v1:

- Cliente verificado por SMS antes de poder pedir (nada de anónimos).
- El mecánico ve nombre, foto, calificación e historial del cliente **antes** de aceptar.
- Botón de pánico en la app del mecánico, con contacto de emergencia.
- Compartir el viaje: el mecánico manda un link con su ubicación a alguien de confianza.
- Bloqueo de cuentas: un cliente reportado dos veces queda fuera.
- Registro inmutable de quién pidió qué, dónde y cuándo.
