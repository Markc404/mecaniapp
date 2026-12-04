# MecaniApp — Contexto del proyecto

Proyecto final universitario (Licenciatura en Innovación e Inteligencia Artificial, Unicen,
Santa Cruz de la Sierra, Bolivia). **Defensa: primera semana de diciembre de 2026.**
Publicada en https://mecaniapp-ochre.vercel.app · Código: https://github.com/Markc404/mecaniapp

## El problema

En Santa Cruz de la Sierra circulan cerca de **un millón de vehículos** (973.537 en el departamento,
36,4 % del país, 2025). Una llanta pinchada o una batería descargada deja al conductor varado en la
calle: no sabe a quién llamar, las gomerías y talleres están fijos en un lugar, y mucha gente no sabe
cambiar una llanta ni pasar corriente (la idea nació de ver a personas, sobre todo mujeres conductoras,
esperando ayuda al costado de la vía). Pedir ayuda hoy depende de conocidos, de redes sociales o del
seguro del auto, cuando lo tiene.

## La solución

MecaniApp es una **plataforma web de asistencia mecánica bajo demanda** (modelo Uber/inDrive aplicado
al auxilio automotriz): el cliente pide ayuda desde donde está, la plataforma avisa a los mecánicos
**verificados, disponibles y cercanos** (5 km o menos) y el primero que acepta va al lugar.

- **Cliente:** elige la avería (Llanta o Batería), registra su vehículo, marca su ubicación en el mapa,
  agrega foto y descripción, ve la tarifa sugerida antes de confirmar, sigue el estado en tiempo real,
  contacta al mecánico (llamada o WhatsApp) y lo califica al terminar.
- **Mecánico:** completa su perfil profesional y especialidades, se pone "Disponible", marca su
  ubicación, recibe un aviso con sonido (push) cuando hay una solicitud cerca, ve la foto y la distancia,
  acepta, abre la ruta en Google Maps y avanza el estado hasta completar el servicio.
- **Administrador:** verifica o suspende mecánicos y usuarios, fija las tarifas, la comisión y el radio
  de búsqueda, y supervisa solicitudes, estadísticas y calificaciones.

## Objetivos

- **General:** conectar en tiempo real a conductores varados con mecánicos cercanos y verificados,
  para resolver averías de llanta y batería en el lugar.
- **Específicos:** (1) registro y roles seguros (cliente, mecánico, administrador); (2) solicitud con
  ubicación, foto y precio fijado por el servidor; (3) despacho por cercanía y especialidad aplicado en
  la base de datos; (4) seguimiento del estado en tiempo real y avisos push; (5) panel de administración
  para verificar y supervisar; (6) pruebas automatizadas de las reglas de seguridad y una prueba piloto
  con usuarios reales.

## Propuesta de valor y competencia

- **Precio sugerido visible antes de pedir**, fijado por el servidor (no se puede manipular).
- **Especialización** en las dos averías más comunes en la vía, con foto previa para que el mecánico
  llegue con la herramienta correcta.
- **Mecánicos verificados** por el administrador y **calificaciones** calculadas por el sistema.
- **Sin instalar desde una tienda:** es una PWA, se abre con un enlace y se instala en el celular.
- **Competencia** (ver `investigacion-auxilio-vial/`): Ecotaxi (app de auxilio en Santa Cruz que
  muestra solo el costo del traslado), gomerías móviles en moto, auxilio de las aseguradoras y tiendas
  de baterías con delivery. Mercado emergente; semáforo de viabilidad amarillo.

## Principios del proyecto

- **La lógica crítica vive en la base de datos**, no en el navegador (precio, despacho, estados,
  permisos): ver "Seguridad" más abajo.
- **Nunca simular algo y presentarlo como real.** Lo estimado se marca como tal: los montos
  "Facturado/Comisión" del administrador dicen "est." porque la app no procesa pagos.
- **Alcance pequeño y bien hecho** antes de crecer (ver "Alcance").

## Estado al 4 de diciembre de 2026

Fases 1 a 8 terminadas y probadas; publicada en Vercel con registro abierto (correo y Google); prueba
piloto en la calle con un cliente y mecánicos reales el 29/11/2026; 108 pruebas SQL de seguridad.
Pendientes: Fase 9 (recorrido completo en celulares), Fase 10 (propuesta de IA) y Fase 11 (defensa).
Detalle por módulo en "Estado actual".

## Versión Python + SQLite + Flet (`mecaniapp-python/`, 2026-12-04)

El docente exige **Python + SQLite + Flet** (requisito de la materia desde el inicio). Se hizo una
versión con esas tecnologías en `mecaniapp-python/` (la web React + Supabase sigue igual). Capas:
`ui/` (Flet) → `servicios/` (permisos por rol con `exigir_rol`) → `db/esquema.sql` (10 triggers:
precio, despacho con Haversine registrada como función SQL, estados, un trabajo a la vez).
Flet **0.28.3** con **fastapi==0.115.12** (Flet 0.28 falla con FastAPI nuevo) y Python 3.11 en
`.venv`. `import flet.map` está roto en 0.28.3: importar desde `flet.core.map.*`. Trampas de Flet
encontradas: reemplazar una vista por otra con la MISMA ruta deja los botones muertos (se actualiza
el contenido en su lugar, `Contexto._mostrar`); cerrar un AlertDialog y cambiar de ruta deja la
pantalla en blanco (la alerta del mecánico es un SnackBar). Pruebas: `python -m unittest` (32).
Demo: `python cargar_demo.py` (contraseña demo1234). Navegador: `python main.py --web` (8550).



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
  migraciones.
  - **Parte 1, autenticación real: hecha** (rama `fase4/auth-supabase`). Registro, login, sesión
    persistente y cierre de sesión con Supabase Auth, en `src/context/AuthContext.tsx`. El rol se lee
    de `profiles`. Errores traducidos en `src/services/authErrors.ts`.
  - **Google + correo:** botón "Continuar con Google" arriba y correo debajo (se mantiene para la
    demo con varias cuentas). Tras el primer ingreso con Google, `/completar-perfil` pide rol y
    celular UNA vez mediante `complete_profile` (nunca admin). `profiles.onboarded = false` hasta
    entonces. **Google ya funciona** (configurado en Google Cloud y Supabase; Site URL
    `http://localhost:5173`, Redirect URL `http://localhost:5173/**`).
    Supabase **vincula automáticamente** Google con una cuenta de correo ya existente del mismo
    correo (una persona, dos formas de entrar; no se crea perfil nuevo). Por eso, para probar
    "Completa tu perfil" hace falta un Gmail que nunca se registró con correo.
    `/completar-perfil` **probado** con una cuenta de Google nueva (David → mecánico).
  - Google Cloud: proyecto `mecaniapp`, cliente OAuth tipo **Aplicación web**. La app queda en
    estado **"En producción" desde 2026-11-29**: cualquier cuenta de Google entra (solo permisos básicos
    correo y perfil: sin verificación de Google ni límite de 100). No subir logo (obligaría a verificar).
  - **Parte 2, datos reales, dividida en 3 módulos:**
    - **2A Cliente: hecho y probado por el Sr. Mark en la app (2026-11-24).** Categorías (desde la base, en
      `AppContext`), vehículos, crear solicitud, inicio, historial, estado, cancelar y calificar
      leen/guardan en Supabase vía `src/services/` (`categories`, `vehicles`, `requests`,
      `mechanics`, `dbErrors`) y el hook `src/hooks/useAsyncData.ts`. El estado se refresca cada
      vez que llega un aviso de Tiempo real (ver abajo).
      Pruebas: `supabase/pruebas_cliente.sql` (11, sin COMMIT).
    - **2B Mecánico: hecho y probado por el Sr. Mark en la app (2026-11-24)** de buscar a completado; falta confirmar calificación y perfil. Disponible (switch), ubicación (punto
      fijo marcado con GPS o en el mapa, `MechanicLocation.tsx`; NO es seguimiento continuo),
      solicitudes cercanas, aceptar (`accept_request`), avanzar (`advance_request`), contacto del
      cliente tras aceptar, perfil con promedio y comentarios. Servicios nuevos: `mechanicDetails`,
      `profiles`, y funciones de mecánico al final de `requests.ts`; `fetchVehicle` en `vehicles.ts`.
      "Rechazar" NO toca la base: solo oculta la solicitud en ese navegador
      (`src/utils/rejectedRequests.ts`, localStorage). Se actualiza con Tiempo real.
      **Desde la migración 000700 (2026-11-25) la base aplica TODA la regla de despacho**, incluido el
      radio (5 km, en `platform_settings.search_radius_km`, editable por el admin en "Ajustes") y
      "un trabajo a la vez" (índice único parcial + mensaje en `accept_request`). La pantalla ya no
      filtra por distancia: solo calcula los km para mostrar y ordenar.
      **Para probarlo, el mecánico debe estar verificado**; hasta 2C, por SQL (`supabase/demo_verificar_mecanico.sql`; David ya está verificado).
      Pruebas: `supabase/pruebas_mecanico.sql` (19, sin COMMIT).
    - **2C Admin: hecho y probado por el Sr. Mark en la app (2026-11-24).** El admin es su propia cuenta (MarkoStart); para probar como cliente hace falta registrar otra cuenta. Resumen (todas
      las solicitudes, facturado y comisión ESTIMADOS: no hay pagos), aprobar/suspender mecánicos
      (`admin_set_verified`), calificaciones por mecánico, precios y comisión guardados en la base.
      Todo en `src/services/admin.ts`; promedio en `src/utils/ratings.ts`.
      **Comisión:** decidido guardarla. Migración `000500_comision.sql`: tabla `platform_settings`
      de UNA fila (PK booleana `check (id)`), solo el admin la lee y edita, con su propio GRANT.
      **Otra cuenta admin:** registrarla como Cliente y convertirla con
      `supabase/demo_hacer_admin.sql` (reemplazar CORREO_DEL_ADMIN en una copia temporal; no subir correos al repo). Pruebas:
      `supabase/pruebas_admin.sql` (17, sin COMMIT; hace admin temporal al mecánico más antiguo).
      Ya no queda ningún dato en memoria: `AppContext` solo tiene las categorías (reales).
  - **Fotos de la avería: hechas y probadas por el Sr. Mark en la app (2026-11-24).** Botón grande "Tomar o subir foto" (label sobre input oculto, sin `capture` para que el celular ofrezca cámara o galería). Migración `000600_fotos.sql`:
    bucket PRIVADO `request-photos` (2 MB, jpeg/png/webp); se sube a `<id del cliente>/<uuid>.jpg`;
    `service_requests.photo_url` guarda la RUTA (en TS: `photoPath`). Ve la foto quien puede ver la
    solicitud (la política de Storage reutiliza el RLS de `service_requests`); sin políticas de
    UPDATE/DELETE. El trigger `prepare_new_request` ahora exige que la foto esté en la carpeta del
    cliente. La app reduce la foto a 1280 px / JPEG 80 % antes de subirla (`services/photos.ts`) y la
    muestra con enlace firmado de 1 h (`components/RequestPhoto.tsx`). Pruebas:
    `supabase/pruebas_fotos.sql` (12, sin COMMIT). Supabase prohíbe DELETE directo en
    `storage.objects` por SQL (`storage.protect_delete`): borrar archivos solo por la API.
  - **Tiempo real: hecho y probado por el Sr. Mark en la app (2026-11-24).** Hook `src/hooks/useLiveRequests.ts`:
    se suscribe a `postgres_changes` de `service_requests` (Supabase Realtime respeta RLS: a cada
    usuario solo le llegan avisos de las filas que puede ver) y, al recibir uno, vuelve a leer los
    datos. Respaldo: consulta cada 60 s. Usado en: estado (cliente, filtro `id=eq.<id>`), inicio del
    cliente, panel y detalle del mecánico, resumen del admin. `components/LiveBadge.tsx` muestra
    "En vivo" SOLO si el canal está `SUBSCRIBED`. **Límite conocido:** cuando una fila deja de ser
    visible (otro mecánico tomó la solicitud), Realtime no avisa a quien la perdió: la lista se
    corrige con el respaldo de 60 s, y si intenta aceptar, `accept_request` devuelve false.
  - **Cuentas de prueba:** MarkoStart = **admin** (cuenta del Sr. Mark) · "mark tenory" = cliente
    (Google, agregado como usuario de prueba en Google Cloud) · David = mecánico verificado ·
    antonio Tenorio = mecánico sin verificar. Las pruebas SQL usan "el primer cliente" y los
    mecánicos más recientes; tras la migración 000600 se repitieron: cliente 11/11, mecánico 19/19.

  - **Revisión de fases 5 a 8 (2026-11-25), prioridad alta: hecha y probada por el Sr. Mark en la app (2026-11-29).**
    Migración `000700_reglas_en_la_base.sql` + pruebas `supabase/pruebas_reglas.sql` (26, sin COMMIT):
    radio y un-trabajo-a-la-vez en la base; descripción ≤ 500 caracteres; perfil profesional del
    mecánico (`experience_years`, `work_zone`, `about`, editables en "Mi perfil"; el admin los ve en
    Mecánicos; aviso en el panel si falta); especialidades editables (checkboxes, mínimo 1);
    historial del mecánico (`/mecanico/historial`); usuarios del admin (`/admin/usuarios`, filtros por
    rol) con suspensión (`profiles.is_suspended` + `admin_set_suspended`; un suspendido no pide ni
    acepta; aviso `SuspendedBanner`). No se pide CI: es sensible y el cliente puede leer
    `mechanic_details` (mejora futura). Tras 000700 se repitieron todas: **95 pruebas SQL**
    (10 Google + 11 cliente + 19 mecánico + 17 admin + 12 fotos + 26 reglas). `pruebas_mecanico` y
    `pruebas_fotos` se ajustaron para no depender del historial real.
    **Pendiente (media/baja, el Sr. Mark decide):** elegir el problema concreto dentro de la categoría
    (pinchazo/cambio, puente/cambio); editar o borrar vehículos; editar nombre y celular; "Rechazar"
    solo local; el cliente no ve mecánicos cercanos ni la distancia al mecánico asignado; detalle y
    filtros de solicitudes en el admin; el admin no puede cancelar una solicitud trabada;
    estadísticas por categoría/día/zona; seguimiento de posición en vivo (fuera del MVP).

  - **Avisos push al mecánico: hechos, falta prueba del Sr. Mark en el celular (2026-11-29).**
    El mecánico toca "Activar avisos" (`pages/mechanic/PushCard.tsx`, `services/push.ts`); su
    suscripción Web Push se guarda en `push_subscriptions` (función `save_push_subscription`, solo
    mecánicos). Al crear una solicitud, el trigger `notify_nearby_mechanics` llama con **pg_net** a la
    **Edge Function `notify-mechanics`** (`supabase/functions/notify-mechanics/index.ts`, Deno,
    `npm:web-push` + `npm:postgres` con `SUPABASE_DB_URL`), con un secreto compartido guardado en
    **Vault** (`notify_webhook_secret`). La función pide a la base `mechanics_to_notify(request)` (MISMA
    regla de despacho que RLS + sin trabajo en curso + con avisos) y envía el push; borra suscripciones
    muertas (404/410). `public/sw.js` (CACHE v2) muestra la notificación (sonido del sistema, vibración,
    `requireInteraction`) y al tocarla abre `/mecanico/solicitud/<id>`. Al cerrar sesión se desvincula
    el teléfono (`forgetPushForThisPhone`). Clave pública VAPID en `src/data/constants.ts` (pública por
    diseño); privada y secreto en `supabase secrets` (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
    `NOTIFY_WEBHOOK_SECRET`), **nunca en el repo**. Si se rotan, actualizar también el secreto de Vault.
    Desplegar: `npx supabase functions deploy notify-mechanics --no-verify-jwt --use-api --yes`
    (`secrets set` también exige `--yes`). Solo funciona en la versión publicada (el service worker no
    se registra con `npm run dev`); en iPhone, solo con iOS 16.4+ y la app agregada a inicio.
    Probado: función rechaza sin secreto (401); base → Vault → pg_net → función responde 200;
    `supabase/pruebas_avisos.sql` (13, sin COMMIT). Total: **108 pruebas SQL**.

  - **Prueba en la calle (2026-11-29) y correcciones de avisos.** Resultado: el push SÍ se envió al único
    mecánico con avisos activados; Antonio y David nunca tocaron "Activar avisos". Corregido: al encender
    "Disponible" se piden los avisos en el mismo toque (`enablePush` en `MechanicDashboard`); recuadro
    rojo en `PushCard` si está disponible sin avisos; **alerta dentro de la app** con sonido (Web Audio,
    `src/utils/alertSound.ts`), vibración y aviso grande (`pages/mechanic/NewRequestAlert.tsx`, montado en
    `MechanicLayout`, funciona en cualquier pantalla del mecánico; solo alerta por solicitudes NUEVAS).
    Investigación de mercado en `investigacion-auxilio-vial/` (informe.md + competidores.csv): competidor
    directo **Ecotaxi** (app de auxilio en Santa Cruz); semáforo amarillo; reclutar gomeros con moto.
  - **Página de inicio pública (2026-12-03):** `src/pages/public/LandingPage.tsx`, en `/` para quien no
    tiene sesión (`RootRedirect` en `App.tsx`; con sesión va a su panel). Para clientes y mecánicos:
    servicios, cómo funciona (4 pasos cada uno), seguridad, cómo instalar, preguntas frecuentes, pie con
    contacto y enlaces legales. Sin precios escritos (los fija el admin en la base) ni tiempos prometidos.
    "Soy mecánico" abre `/registro?rol=mecanico` con Mecánico elegido.
  - **Registro abierto a todos: hecho (2026-11-29). Google Cloud en "En producción"** (correo de soporte: mecaniapp.soporte@gmail.com, también propietario del proyecto en IAM junto al correo personal del Sr. Mark). Supabase ya está abierto (registro con
    correo y con Google activados). Lo único restringido es Google Cloud en modo **"Prueba"** (solo
    usuarios de prueba). Para pasarlo a **"En producción"** Google exige página de inicio y política
    de privacidad públicas: hechas en `src/pages/legal/LegalPages.tsx` (rutas públicas `/privacidad`
    y `/terminos`, enlazadas desde el login, que hace de página de inicio). Correo de contacto en
    `SUPPORT_EMAIL` (`src/data/constants.ts`): un Gmail SOLO para la app (decisión del Sr. Mark: no
    publicar su correo personal). **No publicar con `SUPPORT_EMAIL` vacío.** Luego, en Google Cloud →
    Branding: página de inicio, privacidad, términos y dominio autorizado; Público → "Publicar app".
    Con solo los permisos básicos (correo, perfil) no requiere verificación de Google.

### Fases 5 a 11, tal como las pide la universidad

Lo que cada fase debe entregar (del prompt maestro del autor) y cómo está hoy:

- **Fase 5 — Sistema de solicitudes.** Crear solicitud, seleccionar la avería, registrar el
  vehículo, añadir descripción, adjuntar fotos, confirmar y gestionar los estados. **Hecha.**
- **Fase 6 — Sistema de mecánicos.** Registro profesional, perfil, especialidades, disponibilidad,
  recepción de solicitudes, aceptar y rechazar, actualización de estados e historial. **Hecha.**
- **Fase 7 — Geolocalización.** Ubicación del cliente, mapa, mecánicos cercanos, selección del
  punto de asistencia, distancia y seguimiento si es técnicamente posible. **Hecha**
  (Leaflet + OpenStreetMap, Haversine, radio de 5 km y tiempo real con Supabase Realtime).
- **Fase 8 — Administración.** Panel, usuarios, mecánicos, solicitudes, estadísticas, verificación
  y supervisión. **Hecha.**
- **Fase 9 — Pruebas.** Funcionales, de navegación, validación de formularios, de roles, de
  seguridad, en móvil y corrección de errores. **Parcial:** hay **108 pruebas SQL** que SÍ corren contra Supabase
  (`supabase/pruebas_*.sql`; las 31 de `pruebas_seguridad.py` no corren en esta PC); falta el
  recorrido completo de la aplicación con los tres roles y desde el celular.
- **Fase 10 — IA e innovación.** Evaluar asistente de diagnóstico preliminar, clasificación de
  averías a partir de la descripción, recomendación de especialidades, análisis de solicitudes,
  zonas de alta demanda y predicción. Cada propuesta debe explicar el modelo, los datos
  necesarios, sus límites, su costo y cómo se evaluarían los resultados. **Pendiente:** se
  presenta como propuesta fundamentada, no se construye antes de la defensa.
- **Fase 11 — Defensa.** Documentación técnica, problema, justificación, objetivos, propuesta de
  valor, arquitectura, diagramas, modelo de datos, tecnologías, manual de usuario, manual
  técnico, casos de prueba, resultados, limitaciones, mejoras futuras, guion de exposición y
  preguntas probables del tribunal con sus respuestas. **Pendiente.**

Además, en cada fase la entrega se presenta con este formato: objetivo, qué se desarrolló,
archivos creados o modificados, código, explicación pedagógica, conceptos técnicos relacionados
con sus materias, pruebas, resultado esperado, errores conocidos, preguntas de defensa y estado
del proyecto.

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
                        RatingStars, ReviewList, BottomNav, RequestListItem, ProtectedRoute,
                        RequestPhoto, LiveBadge, SuspendedBanner
    src/pages/          auth/ client/ mechanic/ admin/
    src/context/        AuthContext.tsx (sesión real) · AppContext.tsx (categorías reales)
    src/services/       supabaseClient.ts, authErrors, dbErrors, categories, vehicles,
                        requests, mechanics, mechanicDetails, profiles, admin, photos, push
                        (acceso a Supabase, una tabla por archivo)
    src/hooks/          useAsyncData.ts (cargar datos de la base con loading/error/reload)
    src/types/          index.ts
    src/utils/          distance.ts, rejectedRequests.ts, ratings.ts
    src/data/           constants.ts (centro de Santa Cruz; el radio ya NO está aquí, está en la base)
    .env.local          claves de Supabase (NO subir a GitHub)
  supabase/
    01_schema.sql, 02_security.sql           versión legible, para la documentación
    01_schema_supabase.sql, 02_*_supabase.sql versión en un solo bloque (no se usó)
    migrations/                               lo que realmente se aplicó:
                                              000100 esquema, 000200 seguridad,
                                              000300 permisos de tabla (GRANT) para la API,
                                              000400 Google: profiles.onboarded + complete_profile,
                                              000500 comisión: tabla platform_settings,
                                              000600 fotos: bucket request-photos + políticas,
                                              000700 reglas en la base (radio, un trabajo, perfil
                                              profesional, suspensión, descripción ≤ 500),
                                              000800 avisos push (push_subscriptions, pg_net, trigger)
    functions/notify-mechanics/               Edge Function que envía los avisos push
    pruebas_google_onboarding.sql             10 pruebas de 000400 contra Supabase (sin COMMIT)
    pruebas_cliente.sql                       11 pruebas del flujo del cliente (sin COMMIT)
    pruebas_mecanico.sql                      19 pruebas del flujo del mecánico (sin COMMIT)
    pruebas_admin.sql                         17 pruebas del flujo del administrador (sin COMMIT)
    pruebas_fotos.sql                         12 pruebas de las fotos en Storage (sin COMMIT)
    pruebas_reglas.sql                        26 pruebas de la migración 000700 (sin COMMIT)
    pruebas_avisos.sql                        13 pruebas de los avisos push (sin COMMIT)
    demo_verificar_mecanico.sql, demo_hacer_admin.sql   cambios REALES a mano (sí guardan)
    pruebas_seguridad.py, runner.py, stubs.sql  31 pruebas automatizadas
  docs/                 documentos previos del autor (diseño anterior con Expo/Firebase: NO seguir)
```

## Base de datos: 9 tablas

`profiles` (perfil por usuario de Auth, con rol) · `mechanic_details` · `mechanic_specialties`
(tabla de relación) · `vehicles` · `service_categories` · `service_requests` (central) · `ratings` ·
`platform_settings` (una fila: comisión % y radio, solo admin) · `push_subscriptions` (avisos push).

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
  mecánico está verificado **Y** disponible **Y** tiene la especialidad **Y** está a 5 km o menos (0 ≤ distancia ≤ 5 km).
- El rol `admin` **no** se puede elegir al registrarse; se asigna a mano por SQL.
- Radio de búsqueda en RLS (`request_in_my_radius`, Haversine en SQL con `distance_km`) y también en
  `accept_request`: un mecánico no ve ni acepta solicitudes fuera de su radio, ni sin ubicación.
- Un trabajo a la vez: índice único parcial `service_requests_un_trabajo_activo_por_mecanico`.
- Suspensión: `admin_set_suspended`; un suspendido no crea solicitudes (trigger) ni acepta (función).

Las 31 pruebas de `supabase/pruebas_seguridad.py` cubren todo lo anterior contra un PostgreSQL real.
Si se cambia el SQL, volver a ejecutarlas.

## Trampas conocidas (ya nos costaron tiempo)

- **El editor SQL de Supabase del panel tiene un analizador limitado:** rechaza `text[]`, varias
  sentencias en una ejecución y los bloques `DO`. Por eso el SQL se aplica con
  `npx supabase db push --remote`, no pegándolo en el editor.
- **Los proyectos nuevos de Supabase no dan permisos de tabla a `anon` ni a `authenticated`.**
  Sin `GRANT` explícito, toda consulta desde la app da `401` / `42501 permission denied`, aunque
  RLS esté bien. Lo resuelve la migración `000300_permisos_api.sql`. **Cada tabla nueva necesita su
  propio `GRANT`** en la migración que la crea. `anon` no recibe nada a propósito (todo requiere login).
- **Las 31 pruebas de Python no corren en esta PC** (Windows, Python 3.15: no existe `pgserver`).
  Alternativa usada: probar contra Supabase dentro de `begin;` SIN `commit` (todo se deshace al
  cerrar la conexión), como `pruebas_google_onboarding.sql`. Verificar después que no quedó nada.
- Las 31 pruebas no detectan permisos faltantes: `stubs.sql` concede todo por defecto (más
  permisivo que Supabase real). `runner.py` usa rutas de Linux; no corre tal cual en Windows.
- **CLI de Supabase v3:** sin `--remote`, `db push` y `db query` apuntan a una base local en Docker
  (no instalado → `ECONNREFUSED 127.0.0.1:54322`). Usar siempre `--remote`. Para consultas,
  `npx supabase db query --remote --read-only -f archivo.sql` (con SQL largo en la línea de
  comandos se queda colgado).
- El login es con **correo y contraseña**, no con SMS (requiere un proveedor de pago). El celular
  se guarda como dato del perfil.
- En Supabase (Authentication → Sign In / Providers → Email): **"Enable Email provider" encendido**
  y **"Confirm email" apagado**. Con la confirmación encendida, el correo gratuito de Supabase solo
  envía unos pocos por hora (`over_email_send_rate_limit`). Si se apaga el proveedor entero, el
  registro falla con `email_provider_disabled`. Comprobar con
  `GET https://prpumxvdcgnqwycsrftt.supabase.co/auth/v1/settings` (`external.email` = true y
  `mailer_autoconfirm` = true).
- Para ver el error real de Auth: `npx supabase logs --remote --service auth --since 1h --output-format json`.
- Verificar siempre con `npm run build` antes de dar algo por terminado.

## Lo que sigue

0. **PWA: hecha** (sin librerías): `public/manifest.webmanifest`, `public/sw.js` (guarda la app,
   NUNCA datos de Supabase ni mapas), íconos en `public/icons/` (SVG fuente + PNG 192/512/maskable/
   apple), registro del service worker en `src/main.tsx` **solo en producción** (`npm run build` +
   `npm run preview`; con `npm run dev` no se registra). Al cambiar `sw.js`, subir `CACHE` (v1→v2).
   El navegador integrado de Claude no admite service workers: verificar en Chrome (F12 →
   Application). **Publicada en Vercel (2026-11-25): https://mecaniapp-ochre.vercel.app** (proyecto
   `mecaniapp`, equipo Hobby de la cuenta del Sr. Mark; cada push a `main` republica solo).
   Variables en Vercel como "Config" (no son secretas: todo `VITE_` va dentro del JS). Trampa: las
   variables nuevas solo se aplican tras **Redeploy**; sin ellas la página queda en blanco con
   "Faltan las variables de Supabase". Redirect URL `https://mecaniapp-ochre.vercel.app/**` ya agregada en Supabase (junto a la de localhost). **Pendiente:** probar Google en la versión publicada e instalar en el celular.
   Detalle de cómo se hizo: `app/vercel.json` ya está: reenvía
   toda ruta a `index.html` (rutas de React) y sirve `sw.js` sin caché. Plan: subir el código a
   GitHub (`origin` = github.com/Markc404/mecaniapp; `main` está atrasada) → Vercel importa el repo
   con **Root Directory = `app`** y las 2 variables `VITE_SUPABASE_URL` y
   `VITE_SUPABASE_PUBLISHABLE_KEY` → agregar `https://<dominio>.vercel.app/**` en Supabase
   (Authentication → URL Configuration → Redirect URLs). En Google Cloud NO hace falta cambiar
   nada: el URI de redirección de Google es el de Supabase, no el de la app.
   Build de producción probado con `npm run preview` (config `mecaniapp-produccion` en launch.json).
   **Play Store queda para DESPUÉS de la defensa**, envolviendo esta misma app con Capacitor
   (no reescribir en Expo/Flutter). Motivos: cuenta de desarrollador de 25 USD con tarjeta y,
   para cuentas personales nuevas, prueba cerrada con 12 testers durante 14 días antes de publicar.
   Ojo: Google bloquea OAuth dentro de un WebView; en Capacitor habrá que abrir el navegador
   del sistema o usar el plugin nativo de Google, y agregar un cliente OAuth "Android".
1. ~~Reemplazar el estado en memoria por consultas a la base~~: **hecho** (módulos 2A, 2B, 2C).
2. ~~Subir las fotos de la avería a Supabase Storage~~: **hecho y probado**.
3. ~~Tiempo real~~: **hecho y probado**. Siguiente: publicar con HTTPS (punto 0).
4. Fase 9: pruebas. Fase 10: propuesta de IA (clasificar la avería a partir de la descripción y
   analizar los comentarios de las calificaciones). Fase 11: documentación y defensa.
