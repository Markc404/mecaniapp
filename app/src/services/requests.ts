// Solicitudes de asistencia (tabla service_requests) y sus calificaciones (tabla ratings),
// vistas desde el CLIENTE.
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - RLS: el cliente solo ve sus propias solicitudes.
//   - Trigger prepare_new_request: al crear, el servidor fija cliente, estado y PRECIO.
//   - Política "el cliente solo puede cancelar": el único cambio de estado permitido al cliente.
import type { CategoryId, Rating, RequestStatus, ServiceRequest } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

const COLUMNS =
  'id, category_id, vehicle_id, description, photo_url, lat, lng, status, estimated_price, mechanic_id, created_at'

// Fila de la base (snake_case) -> objeto de la app (camelCase).
interface RequestRow {
  id: string
  category_id: string
  vehicle_id: string
  description: string
  photo_url: string | null
  lat: number
  lng: number
  status: string
  estimated_price: number | string
  mechanic_id: string | null
  created_at: string
}

function toRequest(row: RequestRow): ServiceRequest {
  return {
    id: row.id,
    categoryId: row.category_id as CategoryId,
    vehicleId: row.vehicle_id,
    description: row.description,
    photoUrl: row.photo_url,
    lat: row.lat,
    lng: row.lng,
    status: row.status as RequestStatus,
    estimatedPrice: Number(row.estimated_price),
    mechanicId: row.mechanic_id,
    createdAt: row.created_at,
  }
}

export async function fetchMyRequests(): Promise<ServiceRequest[]> {
  const { data, error } = await supabase
    .from('service_requests')
    .select(COLUMNS)
    .order('created_at', { ascending: false }) // las más recientes primero
  throwIfError(error, 'No se pudieron cargar tus solicitudes.')
  return (data ?? []).map(toRequest)
}

// Devuelve null si no existe O si no es tuya (RLS la oculta: para la app es lo mismo).
export async function fetchRequest(id: string): Promise<ServiceRequest | null> {
  const { data, error } = await supabase.from('service_requests').select(COLUMNS).eq('id', id).maybeSingle()
  throwIfError(error, 'No se pudo cargar la solicitud.')
  return data ? toRequest(data) : null
}

export interface NewRequestData {
  categoryId: CategoryId
  vehicleId: string
  description: string
  lat: number
  lng: number
}

export async function createRequest(clientId: string, input: NewRequestData): Promise<string> {
  const { data, error } = await supabase
    .from('service_requests')
    .insert({
      client_id: clientId,
      category_id: input.categoryId,
      vehicle_id: input.vehicleId,
      description: input.description,
      lat: input.lat,
      lng: input.lng,
      // Enviamos 0 a propósito: el trigger prepare_new_request lo REEMPLAZA por el precio de la
      // categoría. Aunque alguien manipule el navegador y mande otro precio, se ignora.
      estimated_price: 0,
    })
    .select('id')
    .single()
  throwIfError(error, 'No se pudo crear la solicitud.')
  return data!.id
}

export async function cancelRequest(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('service_requests')
    .update({ status: 'cancelled' })
    .eq('id', id)
    .select('id')
  throwIfError(error, 'No se pudo cancelar la solicitud.')
  // Si RLS no lo permitió (por ejemplo, el mecánico ya está en camino), no se actualiza ninguna fila.
  if (!data || data.length === 0) {
    throw new Error('Esta solicitud ya no se puede cancelar.')
  }
}

export async function fetchRating(requestId: string): Promise<Rating | null> {
  const { data, error } = await supabase
    .from('ratings')
    .select('request_id, score, comment')
    .eq('request_id', requestId)
    .maybeSingle()
  throwIfError(error, 'No se pudo cargar la calificación.')
  return data ? { requestId: data.request_id, score: data.score as Rating['score'], comment: data.comment } : null
}

// La política de ratings solo deja calificar un servicio COMPLETADO y PROPIO, una sola vez.
export async function rateRequest(rating: Rating): Promise<void> {
  const { error } = await supabase
    .from('ratings')
    .insert({ request_id: rating.requestId, score: rating.score, comment: rating.comment })
  throwIfError(error, 'No se pudo enviar la calificación.')
}
