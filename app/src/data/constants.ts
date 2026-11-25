// Constantes de la app (no son datos de demostración: los datos reales están en Supabase).

// Centro de Santa Cruz de la Sierra (Plaza 24 de Septiembre): punto inicial de los mapas.
export const SANTA_CRUZ_CENTER = { lat: -17.7834, lng: -63.1821 }

// Un mecánico solo ve solicitudes a esta distancia o menos de su ubicación: 0 km <= distancia <= 5 km.
// Se cambia SOLO aquí: el filtro y los textos de las pantallas leen este valor.
// Ojo: esta regla se aplica en la pantalla (la base filtra estado, verificación,
// disponibilidad y especialidad, pero no la distancia).
export const MECHANIC_SEARCH_RADIUS_KM = 5
