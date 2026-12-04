# MecaniApp — versión Python + SQLite + Flet

Versión de MecaniApp hecha con las tecnologías que pide la materia:

| Requisito | Cómo se cumple |
| --- | --- |
| **Python** | Toda la aplicación está escrita en Python 3 (probada con 3.11 y 3.14). |
| **SQLite** | Base de datos en un archivo (`datos/mecaniapp.db`) con el módulo `sqlite3`, que ya viene con Python. |
| **Flet** | Toda la interfaz está hecha con Flet 0.28.3: ventana de escritorio o navegador. |

La app conecta a **conductores varados** (llanta o batería) con **mecánicos verificados y cercanos**
en Santa Cruz de la Sierra. Tiene tres roles: **cliente**, **mecánico** y **administrador**.

## Cómo ejecutarla

Se necesita Python 3.10 o superior (probada con 3.11 y 3.14 en Windows).

```bash
cd mecaniapp-python
python -m venv .venv
.venv\Scripts\activate          # en Windows  (Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
python cargar_demo.py           # opcional: crea cuentas de prueba
python main.py                  # abre la app de escritorio
```

Otras formas de abrirla:

```bash
python main.py --web            # en el navegador: http://localhost:8550
python crear_admin.py           # crea una cuenta de administrador propia
python -m unittest -v           # corre las 32 pruebas automáticas
```

**Cuentas de demostración** (las crea `cargar_demo.py`; contraseña `demo1234` en todas):

| Rol | Correo |
| --- | --- |
| Administrador | admin@demo.bo |
| Cliente | cliente@demo.bo |
| Mecánico verificado | mecanico@demo.bo |
| Mecánico sin verificar | nuevo@demo.bo |

**Para ver el tiempo real**, abra la app con `python main.py --web` y use dos pestañas del navegador:
una con el cliente y otra con el mecánico. Cuando el cliente pide auxilio, al mecánico le suena una
alerta y su lista se actualiza sola, sin recargar.

## Estructura

```
mecaniapp-python/
├── main.py                 Punto de arranque: crea la base y abre la interfaz
├── cargar_demo.py          Cuentas de demostración
├── crear_admin.py          Crea un administrador (el rol admin no se elige al registrarse)
├── requirements.txt        Librerías: flet (y fastapi en una versión compatible)
├── mecaniapp/
│   ├── config.py           Rutas de archivos y valores fijos (centro de Santa Cruz, 2 MB por foto)
│   ├── geo.py              Fórmula de Haversine (distancia en km)
│   ├── seguridad.py        Hash de contraseñas con PBKDF2 y sal
│   ├── db/
│   │   ├── esquema.sql     8 tablas, restricciones, índices, vista y 10 triggers (las reglas)
│   │   └── conexion.py     Conexión a SQLite, transacciones y creación de la base
│   ├── servicios/          Lógica de negocio: lo único que habla con la base
│   │   ├── auth.py         Registro e inicio de sesión
│   │   ├── catalogo.py     Categorías y radio de búsqueda
│   │   ├── cliente.py      Vehículos, pedir auxilio, cancelar, calificar
│   │   ├── mecanico.py     Disponibilidad, ubicación, solicitudes cercanas, aceptar, avanzar
│   │   ├── admin.py        Resumen, verificar, suspender, tarifas, comisión y radio
│   │   └── errores.py      Errores en español y control de permisos por rol
│   └── ui/                 Interfaz con Flet
│       ├── app.py          Sesión, rutas (pantallas) y avisos en tiempo real
│       ├── componentes.py  Piezas reutilizables: mapa, estados, estrellas, foto, sonido
│       ├── vistas_auth.py  Iniciar sesión y crear cuenta
│       ├── vistas_cliente.py   Inicio, pedir auxilio, estado y calificación
│       ├── vistas_mecanico.py  Panel, detalle, perfil e historial
│       └── vistas_admin.py     Resumen, mecánicos, usuarios, ajustes y calificaciones
├── tests/
│   ├── test_reglas.py      31 pruebas de las reglas de negocio
│   └── test_interfaz.py    1 prueba: todas las pantallas se construyen sin errores
└── assets/fotos/           Fotos de las averías (no se suben al repositorio)
```

Arquitectura en **tres capas**: **interfaz** (`ui/`) → **servicios** (`servicios/`) → **base de
datos** (`db/`). Las pantallas no escriben SQL: le piden todo a los servicios.

## Base de datos (SQLite)

Hay 8 tablas: `usuarios`, `mecanicos`, `categorias`, `especialidades`, `vehiculos`, `ajustes`,
`solicitudes` (la central) y `calificaciones`. A eso se suma la vista `promedio_mecanico`.

Estados de una solicitud: `buscando → asignado → en_camino → llego → en_servicio → completado`.
Desde `buscando` o `asignado` también puede pasar a `cancelado`.

**Las reglas críticas viven en la base de datos**, en `esquema.sql`, y no en la pantalla:

- **Precio fijado por el sistema:** el trigger `solicitud_fijar_precio` copia el precio de la
  categoría. Cualquier otro precio se rechaza (`solicitud_precio_inmutable`).
- **Regla de despacho:** el trigger `solicitud_regla_de_despacho` exige que el mecánico esté
  verificado, disponible y no suspendido, que tenga la especialidad y que esté dentro del radio
  (5 km por defecto). La distancia se calcula con Haversine dentro de SQLite: Python registra la
  función `distancia_km` en cada conexión.
- **"El primero en aceptar gana":** el `UPDATE … WHERE estado = 'buscando'` es atómico. Si otro
  mecánico se adelantó, no cambia ninguna fila.
- **Un trabajo a la vez:** índice único parcial `un_trabajo_activo_por_mecanico`.
- **Estados en orden:** el trigger `solicitud_orden_de_estados` rechaza los saltos.
- **El rol no se cambia:** trigger `usuario_rol_inmutable`.
- **Una calificación por servicio completado:** la clave primaria y el trigger `calificacion_validar`.
- **Contraseñas:** se guarda solo el hash PBKDF2-SHA256 con sal (200 000 iteraciones).

SQLite no tiene usuarios ni seguridad por fila como PostgreSQL. Por eso **quién puede hacer qué**
se controla en la capa de servicios: cada función vuelve a leer al usuario desde la base y revisa
su rol (`exigir_rol`). **Qué está permitido** (precio, estados, despacho) lo controlan los triggers.

## Pruebas

```bash
python -m unittest -v
```

Son 32 pruebas. Cada una usa una base SQLite nueva y temporal, así que no tocan los datos reales.
Revisan el registro, el hash, el precio fijado por la base, el vehículo ajeno, el radio, la
especialidad, la verificación, "el primero gana", un trabajo a la vez, el orden de los estados,
la cancelación, la calificación, los permisos del administrador y la suspensión.

## Diferencias con la versión web (React + Supabase)

Esta versión reproduce las funciones principales, con estos límites:

- **Sin inicio de sesión con Google:** solo correo y contraseña.
- **Sin avisos push con la app cerrada.** La alerta con sonido funciona mientras la app está abierta.
- **Tiempo real solo dentro del mismo servidor:** varias pestañas de `main.py --web` o la ventana
  de escritorio. Se usa `page.pubsub` de Flet.
- **Fotos guardadas en una carpeta local** (`assets/fotos/`), no en la nube.
- **Mapa:** OpenStreetMap con el control de mapa de Flet; necesita internet para dibujar las calles.
