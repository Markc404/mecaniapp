// Datos de trabajo del MECÁNICO (tablas mechanic_details y mechanic_specialties):
// si está verificado, si está disponible, dónde está y qué especialidades tiene.
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - Permisos por columna: el mecánico solo puede cambiar is_available, lat y lng.
//     NO puede cambiar is_verified (eso lo hace el administrador con admin_set_verified).
//   - RLS: cada mecánico solo ve y edita su propia fila.
import type { CategoryId } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export interface MechanicStatus {
  isVerified: boolean
  isAvailable: boolean
  lat: number | null // null = todavía no marcó su ubicación
  lng: number | null
  specialties: CategoryId[]
}

export async function fetchMechanicStatus(mechanicId: string): Promise<MechanicStatus | null> {
  const [detailsResult, specialtiesResult] = await Promise.all([
    supabase
      .from('mechanic_details')
      .select('is_verified, is_available, lat, lng')
      .eq('profile_id', mechanicId)
      .maybeSingle(),
    supabase.from('mechanic_specialties').select('category_id').eq('profile_id', mechanicId),
  ])
  throwIfError(detailsResult.error, 'No se pudieron cargar tus datos de mecánico.')
  throwIfError(specialtiesResult.error, 'No se pudieron cargar tus especialidades.')
  if (!detailsResult.data) return null

  const details = detailsResult.data
  return {
    isVerified: details.is_verified,
    isAvailable: details.is_available,
    lat: details.lat,
    lng: details.lng,
    specialties: (specialtiesResult.data ?? []).map((row) => row.category_id as CategoryId),
  }
}

// Actualiza solo las columnas permitidas y comprueba que de verdad se guardó una fila.
async function updateMyDetails(mechanicId: string, changes: Record<string, unknown>, fallback: string) {
  const { data, error } = await supabase
    .from('mechanic_details')
    .update(changes)
    .eq('profile_id', mechanicId)
    .select('profile_id')
  throwIfError(error, fallback)
  if (!data || data.length === 0) throw new Error(fallback)
}

export function setAvailability(mechanicId: string, available: boolean): Promise<void> {
  return updateMyDetails(mechanicId, { is_available: available }, 'No se pudo cambiar tu disponibilidad.')
}

// Se guarda un punto fijo (el que el mecánico marca). NO es seguimiento GPS continuo:
// eso quedó fuera del MVP.
export function saveLocation(mechanicId: string, lat: number, lng: number): Promise<void> {
  return updateMyDetails(mechanicId, { lat, lng }, 'No se pudo guardar tu ubicación.')
}
