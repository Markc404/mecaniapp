// Constantes de la app (no son datos de demostración: los datos reales están en Supabase).

// Centro de Santa Cruz de la Sierra (Plaza 24 de Septiembre): punto inicial de los mapas.
export const SANTA_CRUZ_CENTER = { lat: -17.7834, lng: -63.1821 }

// El radio de búsqueda del mecánico YA NO está aquí: desde la migración 000700 lo guarda la base
// (platform_settings.search_radius_km, 5 km por defecto), lo aplica RLS y lo edita el administrador.

// Clave PÚBLICA VAPID de los avisos push. Es pública por diseño: el teléfono la usa para comprobar
// que los avisos vienen de MecaniApp. La clave PRIVADA está en los "secrets" de Supabase, nunca aquí.
export const VAPID_PUBLIC_KEY = 'BLvcu4YFiSHTcoPnrRbY0h-t0pFy4uyUhNbH7iGrxfZuUcMw6mQVy3U-6VFxU8m29Wyodb47KMjBtLdOTSUdmfM'

// Correo público de soporte (aparece en Privacidad y Términos). Es un correo creado SOLO para la app,
// para no publicar el correo personal del autor. Vacío = todavía no definido (la página lo dice).
export const SUPPORT_EMAIL = 'mecaniapp.soporte@gmail.com'
