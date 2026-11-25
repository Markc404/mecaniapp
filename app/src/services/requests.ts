// Solicitudes de asistencia (tabla service_requests) y sus calificaciones (tabla ratings),
// vistas desde el CLIENTE (arriba) y desde el MECÁNICO (abajo).
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - RLS: el cliente solo ve sus propias solicitudes.
//   - RLS: el mecánico ve las suyas y las que buscan mecánico, solo si está verificado Y
//     disponible Y tiene la especialidad. (La regla de distancia, 5 km, se aplica en la pantalla.)
//   - Trigger prepare_new_request: al crear, el servidor fija cliente, estado y PRECIO.
//   - Política "el cliente solo puede cancelar": el único cambio de estado permitido al cliente.
//   - El mecánico NO hace UPDATE directo: usa las funciones accept_request y advance_request.
import type { CategoryId, Rating, RequestStatus, ServiceRequest } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export const REQUEST_COLUMNS =
  'id, client_id, category_id, vehicle_id, description, photo_url, lat, lng, status, estimated_price, mechanic_id, created_at'

// Fila de la base (snake_case) -> objeto de la app (camelCase).
export interface RequestRow {
  id: string
  client_id: string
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

export function toRequest(row: RequestRow): ServiceRequest {
  return {
    id: row.id,
    clientId: row.client_id,
    categoryId: row.category_id as CategoryId,
    vehicleId: row.vehicle_id,
    description: row.description,
    photoPath: row.photo_url, // la columna se llama photo_url, pero guarda la ruta en Storage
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
    .select(REQUEST_COLUMNS)
    .order('created_at', { ascending: false }) // las más recientes primero
  throwIfError(error, 'No se pudieron cargar tus solicitudes.')
  return (data ?? []).map(toRequest)
}

// Devuelve null si no existe O si no es tuya (RLS la oculta: para la app es lo mismo).
export async function fetchRequest(id: string): Promise<ServiceRequest | null> {
  const { data, error } = await supabase.from('service_requests').select(REQUEST_COLUMNS).eq('id', id).maybeSingle()
  throwIfError(error, 'No se pudo cargar la solicitud.')
  return data ? toRequest(data) : null
}

export interface NewRequestData {
  categoryId: CategoryId
  vehicleId: string
  description: string
  lat: number
  lng: number
  photoPath: string | null // ruta de la foto ya subida a Storage, o null si no hay foto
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
      // El trigger comprueba que la foto esté en la carpeta del propio cliente.
      photo_url: input.photoPath,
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

// ============================== MECÁNICO ==============================

// Solicitudes que están buscando mecánico y que la base me deja ver (RLS).
// Si no estoy verificado o no estoy disponible, la base devuelve una lista vacía.
export async function fetchOpenRequests(): Promise<ServiceRequest[]> {
  const { data, error } = await supabase
    .from('service_requests')
    .select(REQUEST_COLUMNS)
    .eq('status', 'searching')
    .order('created_at', { ascending: true }) // las que más esperan, primero
  throwIfError(error, 'No se pudieron cargar las solicitudes cercanas.')
  return (data ?? []).map(toRequest)
}

// Trabajos que este mecánico aceptó (en curso, completados o cancelados por el cliente).
export async function fetchMechanicJobs(mechanicId: string): Promise<ServiceRequest[]> {
  const { data, error } = await supabase
    .from('service_requests')
    .select(REQUEST_COLUMNS)
    .eq('mechanic_id', mechanicId)
    .order('created_at', { ascending: false })
  throwIfError(error, 'No se pudieron cargar tus trabajos.')
  return (data ?? []).map(toRequest)
}

// "El primero en aceptar gana": la función accept_request hace un UPDATE atómico en la base.
// Devuelve false si otro mecánico se adelantó o el cliente canceló.
export async function acceptRequest(requestId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('accept_request', { request: requestId })
  throwIfError(error, 'No se pudo aceptar la solicitud.')
  return data === true
}

// La función advance_request solo deja avanzar en orden: asignado -> en camino -> llegó ->
// en servicio -> completado. Cualquier otro salto lo rechaza la base.
export async function advanceRequest(requestId: string, newStatus: RequestStatus): Promise<void> {
  const { error } = await supabase.rpc('advance_request', { request: requestId, new_status: newStatus })
  throwIfError(error, 'No se pudo actualizar el estado.')
}

// Calificaciones de los servicios de este mecánico (las más recientes primero).
// "!inner" une cada calificación con su solicitud para filtrar por mecánico.
export async function fetchMechanicReviews(mechanicId: string): Promise<Rating[]> {
  const { data, error } = await supabase
    .from('ratings')
    .select('request_id, score, comment, service_requests!inner(mechanic_id)')
    .eq('service_requests.mechanic_id', mechanicId)
    .order('created_at', { ascending: false })
  throwIfError(error, 'No se pudieron cargar tus calificaciones.')
  return (data ?? []).map((row) => ({
    requestId: row.request_id,
    score: row.score as Rating['score'],
    comment: row.comment,
  }))
}
