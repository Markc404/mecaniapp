// Constantes de la app (no son datos de demostración: los datos reales están en Supabase).

// Centro de Santa Cruz de la Sierra (Plaza 24 de Septiembre): punto inicial de los mapas.
export const SANTA_CRUZ_CENTER = { lat: -17.7834, lng: -63.1821 }

// El radio de búsqueda del mecánico YA NO está aquí: desde la migración 000700 lo guarda la base
// (platform_settings.search_radius_km, 5 km por defecto), lo aplica RLS y lo edita el administrador.
