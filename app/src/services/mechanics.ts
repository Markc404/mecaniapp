// Datos del mecánico asignado, tal como los ve el CLIENTE.
// RLS (has_request_with) solo deja ver el perfil de un mecánico si tiene una solicitud contigo:
// un cliente no puede listar a todos los mecánicos ni sus teléfonos.
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export interface AssignedMechanic {
  id: string
  fullName: string
  phone: string // 8 dígitos, sin código de país
  ratingAverage: number | null // null = todavía no tiene calificaciones
  ratingCount: number
}

export async function fetchAssignedMechanic(mechanicId: string): Promise<AssignedMechanic | null> {
  const [profileResult, ratingResult] = await Promise.all([
    supabase.from('profiles').select('id, full_name, phone').eq('id', mechanicId).maybeSingle(),
    // Promedio calculado en la base cada vez (nunca guardado): función get_mechanic_rating.
    supabase.rpc('get_mechanic_rating', { mechanic: mechanicId }).maybeSingle(),
  ])
  throwIfError(profileResult.error, 'No se pudo cargar el mecánico.')
  throwIfError(ratingResult.error, 'No se pudo cargar la calificación del mecánico.')
  if (!profileResult.data) return null

  const rating = ratingResult.data as { average: number | null; total: number } | null
  return {
    id: profileResult.data.id,
    fullName: profileResult.data.full_name,
    phone: profileResult.data.phone,
    ratingAverage: rating?.average != null ? Number(rating.average) : null,
    ratingCount: Number(rating?.total ?? 0),
  }
}

// Bolivia: código de país 591. El celular se guarda con 8 dígitos.
export const phoneLinks = (phone: string) => ({
  call: `tel:+591${phone}`,
  whatsapp: `https://wa.me/591${phone}`,
})
