# MecaniApp

**Asistencia mecánica bajo demanda en Santa Cruz de la Sierra, Bolivia.**
El conductor con una llanta pinchada o una batería descargada pide ayuda desde donde está, y un
mecánico verificado y cercano acepta la solicitud y va al lugar.

- **App publicada:** https://mecaniapp-ochre.vercel.app
- **Versión Python + SQLite + Flet** (tecnologías pedidas por la materia): carpeta
  [`mecaniapp-python/`](mecaniapp-python/README.md), con su propio README e instrucciones.
- **Proyecto de grado:** Licenciatura en Innovación e Inteligencia Artificial, Unicen, Santa Cruz de la Sierra (2026).

---

## El problema

En el departamento de Santa Cruz hay unos **973.537 vehículos** (36,4 % del país, 2025). Una avería
simple en la calle deja al conductor varado: no sabe a quién llamar, las gomerías están fijas en un
lugar y mucha gente no sabe cambiar una llanta ni pasar corriente a una batería.

## La solución

Una aplicación web instalable (PWA) que funciona como Uber o inDrive, pero para el auxilio mecánico:
avisa solo a los mecánicos **verificados, disponibles, con la especialidad y a 5 km o menos**, y el
primero que acepta se queda con el servicio.

El MVP cubre a propósito **dos servicios**: **Llanta** (cambio o pinchazo) y **Batería** (paso de
corriente o cambio).

## Funciones por rol

| Cliente | Mecánico | Administrador |
| --- | --- | --- |
| Registro con correo o Google | Registro y perfil profesional (experiencia, zona, presentación) | Resumen de la plataforma |
| Registrar su vehículo | Elegir especialidades | Aprobar o suspender mecánicos |
| Pedir auxilio: avería, ubicación en el mapa, foto y descripción | Ponerse "Disponible" y marcar su ubicación | Suspender usuarios |
| Ver la tarifa sugerida antes de confirmar | Aviso con sonido (push) cuando hay una solicitud cerca | Fijar tarifas, comisión y radio de búsqueda |
| Seguir el estado en tiempo real | Ver foto, vehículo y distancia; aceptar o rechazar | Ver calificaciones por mecánico |
| Llamar o escribir por WhatsApp al mecánico | Ruta en Google Maps y avance del estado | |
| Cancelar y calificar el servicio | Historial y calificaciones | |

Estados de una solicitud:

```mermaid
stateDiagram-v2
    [*] --> searching: el cliente pide auxilio
    searching --> assigned: un mecánico acepta
    assigned --> on_the_way
    on_the_way --> arrived
    arrived --> in_service
    in_service --> completed
    searching --> cancelled: el cliente cancela
    assigned --> cancelled: el cliente cancela
    completed --> [*]
```

## Arquitectura

```mermaid
flowchart LR
    C[Celular del cliente<br/>PWA React] -->|HTTPS| S[(Supabase<br/>PostgreSQL + RLS)]
    M[Celular del mecánico<br/>PWA React] -->|HTTPS| S
    A[Navegador del admin] -->|HTTPS| S
    S -->|Tiempo real| C
    S -->|Tiempo real| M
    S -->|pg_net al crear solicitud| F[Edge Function<br/>notify-mechanics]
    F -->|Web Push| M
    S --- ST[Storage<br/>fotos privadas]
    S --- AU[Auth<br/>correo y Google]
```

- **Frontend:** React + TypeScript, publicado en Vercel. No tiene lógica de seguridad propia: lee y
  escribe en la base, y la base decide qué está permitido.
- **Backend:** Supabase (PostgreSQL, Auth, Storage, Realtime y una Edge Function).

## Seguridad: la lógica crítica vive en la base de datos

Las reglas no están en el navegador (donde se podrían saltar), sino en PostgreSQL:

- **Precio fijado por el servidor:** un trigger reemplaza cualquier precio enviado desde el navegador.
- **Regla de despacho en RLS** (seguridad por fila): un mecánico solo ve una solicitud si está
  buscando mecánico **Y** él está verificado **Y** disponible **Y** no suspendido **Y** tiene la
  especialidad **Y** está a 5 km o menos (fórmula de Haversine en SQL).
- **"El primero en aceptar gana":** `accept_request` hace un UPDATE atómico.
- **Un trabajo a la vez:** índice único parcial; dos aceptaciones simultáneas no pueden pasar.
- **Estados en orden:** `advance_request` solo permite avanzar paso a paso.
- **Permisos por columna:** nadie puede cambiarse el rol ni verificarse a sí mismo.
- **Privacidad:** el mecánico ve el nombre y el celular del cliente solo después de aceptar; las fotos
  están en un bucket privado y se muestran con enlaces temporales.
- **Avisos push:** la función del servidor solo acepta llamadas con un secreto guardado en Vault.

## Tecnologías

| Parte | Tecnología |
| --- | --- |
| Interfaz | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7 |
| Mapas | Leaflet + OpenStreetMap (gratis, sin tarjeta) |
| Base de datos y seguridad | Supabase: PostgreSQL con RLS, funciones y triggers |
| Autenticación | Supabase Auth: correo y contraseña, y Google (OAuth 2.0) |
| Fotos | Supabase Storage (bucket privado) |
| Tiempo real | Supabase Realtime |
| Avisos | Web Push con claves VAPID, Edge Function en Deno |
| App instalable | PWA: manifest + service worker propio |
| Publicación | Vercel (se publica solo en cada cambio de `main`) |

## Estructura del repositorio

```
mecaniapp/
├── app/                         Aplicación web (React)
│   ├── public/                  Íconos, manifest y service worker (sw.js)
│   └── src/
│       ├── main.tsx             Punto de arranque
│       ├── App.tsx              Rutas de la aplicación
│       ├── pages/               Pantallas: auth/, client/, mechanic/, admin/, legal/
│       ├── services/            Acceso a Supabase (un archivo por tabla o tema)
│       ├── components/          Piezas reutilizables (mapas, estados, estrellas...)
│       ├── context/             Sesión (AuthContext) y categorías (AppContext)
│       ├── hooks/               Carga de datos y tiempo real
│       └── utils/               Distancia (Haversine), alertas, calificaciones
├── mecaniapp-python/             Versión Python + SQLite + Flet (ver su README)
├── supabase/
│   ├── migrations/              Base de datos y seguridad en SQL (8 migraciones)
│   ├── functions/               Edge Function de los avisos push
│   └── pruebas_*.sql            Pruebas de la base de datos
├── investigacion-auxilio-vial/  Investigación de mercado en Santa Cruz
└── docs/                        Documentos de diseño previos
```

## Base de datos

Nueve tablas: `profiles`, `mechanic_details`, `mechanic_specialties`, `vehicles`,
`service_categories`, `service_requests` (la central), `ratings`, `platform_settings` y
`push_subscriptions`.

| Migración | Qué hace |
| --- | --- |
| `000100_esquema` | Tablas y categorías iniciales |
| `000200_seguridad` | RLS, permisos por columna, triggers y funciones de negocio |
| `000300_permisos_api` | Permisos de tabla para la API |
| `000400_google_onboarding` | Primer ingreso con Google: elegir rol y celular |
| `000500_comision` | Configuración de la plataforma (comisión) |
| `000600_fotos` | Bucket privado de fotos y sus políticas |
| `000700_reglas_en_la_base` | Radio, un trabajo a la vez, perfil profesional, suspensión |
| `000800_avisos_push` | Suscripciones push y aviso automático al crear una solicitud |

## Pruebas

**108 pruebas SQL** que se ejecutan contra la base real dentro de una transacción que se deshace al
final (no dejan datos):

| Archivo | Pruebas | Qué comprueba |
| --- | --- | --- |
| `pruebas_google_onboarding.sql` | 10 | Primer ingreso con Google |
| `pruebas_cliente.sql` | 11 | Flujo del cliente, precio fijado por el servidor |
| `pruebas_mecanico.sql` | 19 | Aceptar, "el primero gana", avance de estados |
| `pruebas_admin.sql` | 17 | Permisos del administrador |
| `pruebas_fotos.sql` | 12 | Quién puede subir y ver fotos |
| `pruebas_reglas.sql` | 26 | Radio, un trabajo a la vez, suspensión |
| `pruebas_avisos.sql` | 13 | A quién se envía el aviso push |

Además se hizo una **prueba piloto en la calle** con un cliente y mecánicos reales (29/11/2026).

## Cómo ejecutarlo en una computadora

Requisitos: [Node.js](https://nodejs.org) 20.19 o superior (o 22.12 en adelante), como exige Vite 8.

```bash
cd app
npm install
```

Crear el archivo `app/.env.local` a partir de `app/.env.example` con la URL y la clave *publishable*
del proyecto de Supabase, y luego:

```bash
npm run dev       # modo desarrollo: http://localhost:5173
npm run build     # versión de producción
```

Para aplicar la base de datos en un proyecto de Supabase propio:

```bash
npx supabase db push --remote
```

Los avisos push solo funcionan en la versión publicada (el service worker no se registra en modo
desarrollo).

## Alcance y mejoras futuras

Fuera del MVP, a propósito: pagos dentro de la app, grúa, chat propio, seguimiento GPS continuo del
mecánico y precios negociados.

Mejoras previstas: elegir el problema concreto dentro de cada servicio, editar vehículos y perfil,
ver mecánicos cercanos antes de pedir, verificación de identidad con documentos, estadísticas por
zona, una propuesta de inteligencia artificial para clasificar averías y la publicación en Play Store.
