// Datos de trabajo del MECÁNICO (tablas mechanic_details y mechanic_specialties):
// verificación, disponibilidad, ubicación, perfil profesional y especialidades.
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - Permisos por columna: el mecánico solo puede cambiar is_available, lat, lng y su perfil
//     profesional (experience_years, work_zone, about). NO puede cambiar is_verified.
//   - RLS: cada mecánico solo ve y edita su propia fila y sus propias especialidades.
//   - El radio de búsqueda lo guarda la base (platform_settings) y lo aplica RLS.
import type { CategoryId } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export interface ProfessionalProfile {
  experienceYears: number | null // años de experiencia (0 a 60)
  workZone: string | null // zona o barrio donde trabaja (ej. "Plan 3000")
  about: string | null // presentación corta (máx. 300 caracteres)
}

export interface MechanicStatus extends ProfessionalProfile {
  isVerified: boolean
  isAvailable: boolean
  lat: number | null // null = todavía no marcó su ubicación
  lng: number | null
  specialties: CategoryId[]
}

// ¿Llenó lo mínimo para que el admin pueda evaluarlo? (experiencia y zona).
export const isProfessionalProfileComplete = (p: ProfessionalProfile) =>
  p.experienceYears !== null && !!p.workZone

export async function fetchMechanicStatus(mechanicId: string): Promise<MechanicStatus | null> {
  const [detailsResult, specialtiesResult] = await Promise.all([
    supabase
      .from('mechanic_details')
      .select('is_verified, is_available, lat, lng, experience_years, work_zone, about')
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
    experienceYears: details.experience_years,
    workZone: details.work_zone,
    about: details.about,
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

// Perfil profesional: la base vuelve a validar los límites (experiencia 0-60, zona 2-80, texto 300).
export function saveProfessionalProfile(mechanicId: string, profile: ProfessionalProfile): Promise<void> {
  return updateMyDetails(
    mechanicId,
    { experience_years: profile.experienceYears, work_zone: profile.workZone, about: profile.about },
    'No se pudo guardar tu perfil profesional.',
  )
}

// Especialidades: se agregan las nuevas y se quitan las que ya no están (tabla de relación).
export async function saveSpecialties(mechanicId: string, current: CategoryId[], next: CategoryId[]): Promise<void> {
  const toAdd = next.filter((c) => !current.includes(c))
  const toRemove = current.filter((c) => !next.includes(c))
  if (toAdd.length > 0) {
    const { error } = await supabase
      .from('mechanic_specialties')
      .insert(toAdd.map((category_id) => ({ profile_id: mechanicId, category_id })))
    throwIfError(error, 'No se pudieron guardar tus especialidades.')
  }
  if (toRemove.length > 0) {
    const { error } = await supabase
      .from('mechanic_specialties')
      .delete()
      .eq('profile_id', mechanicId)
      .in('category_id', toRemove)
    throwIfError(error, 'No se pudieron guardar tus especialidades.')
  }
}

// Radio de búsqueda vigente (km), leído de la base: es la misma cifra que aplica RLS.
export async function fetchSearchRadiusKm(): Promise<number> {
  const { data, error } = await supabase.rpc('search_radius_km')
  throwIfError(error, 'No se pudo leer el radio de búsqueda.')
  return Number(data)
}
