# MecaniApp — Contexto del proyecto

Proyecto final universitario (Licenciatura en Innovación e Inteligencia Artificial, Unicen,
Santa Cruz de la Sierra, Bolivia). **Defensa: primera semana de diciembre de 2026.**

Plataforma web de asistencia mecánica bajo demanda (modelo Uber/inDrive aplicado al auxilio
automotriz): el cliente pide ayuda desde donde está, un mecánico cercano acepta y se desplaza.

## Reglas de trabajo con el autor

El autor está aprendiendo a programar y debe **defender este código ante un tribunal**.

1. Explicar cada archivo creado o modificado: ruta, para qué sirve y cómo funciona por bloques.
2. Relacionar lo que se hace con sus materias: Programación, Tecnología de la Computación,
   Estructura Lógica, Emprendimiento e Inglés (traducir los términos técnicos).
3. Tras cada funcionalidad: qué probar, cómo probarlo y qué resultado esperar.
4. Agregar preguntas que podría hacer el tribunal, con sus respuestas.
5. Avanzar por módulos y esperar su revisión. No reescribir código que ya funciona sin explicar por qué.
6. **Nunca simular algo y presentarlo como real.** Si una función está simulada, debe decirlo en
   pantalla (ya hay avisos "demo" y "SIMULACIÓN" en la interfaz; mantenerlos hasta que sean reales).
7. Responder en español, directo y breve. Tratarlo como "Sr. Mark".

## Alcance (MVP deliberadamente pequeño)

Solo **2 categorías**: Llanta (cambio y pinchazo) y Batería (auxilio y puente). Precio fijo
sugerido por categoría, editable por el administrador. Las demás categorías se agregan después,
si hay demanda.

Fuera del MVP: pagos, grúa, chat propio, seguimiento GPS continuo del mecánico, precios
negociados tipo inDrive, IA.

## Estado actual

- **Fase 1 (planificación):** cerrada.
- **Fases 2 y 3 (interfaz, rutas, formularios, estados):** cerradas. Los 3 roles funcionan con
  datos en memoria (se pierden al recargar; es lo esperado en esta etapa).
- **Fase 4 (base de datos):** el esquema y la seguridad ya están aplicados en Supabase mediante
  migraciones. **Pendiente: conectar la aplicación a Supabase** (hoy usa `src/context/AppContext.tsx`
  con estado en memoria).
- Fases 5 a 11: pendientes.

## Tecnologías

React 19 + TypeScript + Vite + Tailwind CSS 4 (configurado con `@tailwindcss/vite`, sin archivo
de configuración; la paleta está en `src/index.css` dentro de `@theme`).
Mapas: Leaflet + OpenStreetMap (gratis, sin tarjeta — **no usar Google Maps Platform**, porque
en Bolivia hay topes en tarjetas al exterior y el servicio podría cortarse).
Navegación del mecánico: enlace que abre Google Maps con el destino (no requiere API).
Backend: Supabase (PostgreSQL, Auth, Storage, Realtime). Cliente en `src/services/supabaseClient.ts`.
Distancia: fórmula de Haversine en `src/utils/distance.ts` (línea recta, no ruta real).

## Estructura

```
mecaniapp/
  app/                  aplicación web
    src/components/     Button, ServiceCard, StatusBadge, MapPicker, LocationMap,
                        RatingStars, ReviewList, BottomNav, RequestListItem, ProtectedRoute
    src/pages/          auth/ client/ mechanic/ admin/
    src/context/        AppContext.tsx  <- estado global, aún en memoria
    src/services/       supabaseClient.ts
    src/types/          index.ts
    src/utils/          distance.ts
    src/data/           mockData.ts  <- datos de demostración, a reemplazar
    .env.local          claves de Supabase (NO subir a GitHub)
  supabase/
    01_schema.sql, 02_security.sql           versión legible, para la documentación
    01_schema_supabase.sql, 02_*_supabase.sql versión en un solo bloque (no se usó)
    migrations/                               lo que realmente se aplicó
    pruebas_seguridad.py, runner.py, stubs.sql  31 pruebas automatizadas
  docs/                 documentos previos del autor (diseño anterior con Expo/Firebase: NO seguir)
```

## Base de datos: 7 tablas

`profiles` (perfil por usuario de Auth, con rol) · `mechanic_details` · `mechanic_specialties`
(tabla de relación) · `vehicles` · `service_categories` · `service_requests` (central) · `ratings`.

Estados de una solicitud: `searching` → `assigned` → `on_the_way` → `arrived` → `in_service` →
`completed`; `cancelled` queda fuera del flujo.

## Seguridad: la lógica crítica vive en la base de datos, no en el navegador

Esto es lo más defendible del proyecto. **No moverlo al frontend.**

- `prepare_new_request` (trigger): al crear una solicitud, el servidor fija el cliente, el estado
  y **el precio**. Un precio enviado desde el navegador se ignora. Verifica que el vehículo sea del usuario.
- `accept_request(uuid)`: "el primero en aceptar gana", con un UPDATE atómico. Exige mecánico
  verificado, disponible y con la especialidad. Devuelve `false` si otro se adelantó.
- `advance_request(uuid, text)`: el estado solo avanza en el orden permitido y solo en las
  solicitudes propias del mecánico.
- `admin_set_verified`: solo el administrador verifica o suspende mecánicos.
- `get_mechanic_rating`: promedio calculado, nunca almacenado.
- Permisos por columna: nadie puede cambiarse el rol ni auto-verificarse. El cliente solo puede
  pasar su solicitud a `cancelled`.
- Regla de despacho (conjunción lógica): la solicitud es visible si está `searching` **Y** el
  mecánico está verificado **Y** disponible **Y** tiene la especialidad **Y** está a 10 km o menos.
- El rol `admin` **no** se puede elegir al registrarse; se asigna a mano por SQL.

Las 31 pruebas de `supabase/pruebas_seguridad.py` cubren todo lo anterior contra un PostgreSQL real.
Si se cambia el SQL, volver a ejecutarlas.

## Trampas conocidas (ya nos costaron tiempo)

- **El editor SQL de Supabase del panel tiene un analizador limitado:** rechaza `text[]`, varias
  sentencias en una ejecución y los bloques `DO`. Por eso el SQL se aplica con
  `npx supabase db push --remote`, no pegándolo en el editor.
- El login es con **correo y contraseña**, no con SMS (requiere un proveedor de pago). El celular
  se guarda como dato del perfil.
- La confirmación por correo está desactivada en Supabase mientras se desarrolla.
- `app/src/pages/admin/AdminHome.tsx` y `app/src/pages/mechanic/MechanicHome.tsx` quedaron sin uso;
  se pueden borrar.
- Verificar siempre con `npm run build` antes de dar algo por terminado.

## Lo que sigue

1. Conectar la aplicación a Supabase: registro e inicio de sesión reales, y reemplazar el estado
   en memoria de `AppContext.tsx` por consultas a la base.
2. Subir las fotos de la avería a Supabase Storage.
3. Tiempo real: el cliente ve el cambio de estado sin recargar (`service_requests` ya está en
   la publicación de Realtime).
4. Fase 9: pruebas. Fase 10: propuesta de IA (clasificar la avería a partir de la descripción y
   analizar los comentarios de las calificaciones). Fase 11: documentación y defensa.
