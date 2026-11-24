// Acceso a Supabase del ADMINISTRADOR. Las mismas tablas que usan cliente y mecánico,
// pero las políticas RLS le dejan ver TODO a quien tiene rol 'admin' (y a nadie más).
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - Verificar o suspender mecánicos: solo con la función admin_set_verified, que revisa el rol.
//   - Precios: la política "categories: solo admin edita".
//   - Comisión: tabla platform_settings, solo el admin la lee y la edita.
// Si alguien que no es admin llamara a estas funciones, la base devolvería 0 filas o un error.
import type { CategoryId, Rating, ServiceRequest } from '../types'
import { throwIfError } from './dbErrors'
import { REQUEST_COLUMNS, toRequest } from './requests'
import { supabase } from './supabaseClient'

// ---------- Solicitudes ----------

// TODAS las solicitudes de la plataforma (la política "requests: admin ve todas").
export async function fetchAllRequests(): Promise<ServiceRequest[]> {
  const { data, error } = await supabase
    .from('service_requests')
    .select(REQUEST_COLUMNS)
    .order('created_at', { ascending: false })
  throwIfError(error, 'No se pudieron cargar las solicitudes.')
  return (data ?? []).map(toRequest)
}

// ---------- Mecánicos ----------

export interface AdminMechanic {
  id: string
  fullName: string
  phone: string
  createdAt: string
  isVerified: boolean
  isAvailable: boolean
  specialties: CategoryId[]
}

interface DetailsRow {
  is_verified: boolean
  is_available: boolean
  mechanic_specialties: { category_id: string }[]
}

// Un perfil con sus datos de mecánico y sus especialidades, en UNA consulta: PostgREST sigue las
// claves foráneas (profiles -> mechanic_details -> mechanic_specialties) y anida los resultados.
export async function fetchAllMechanics(): Promise<AdminMechanic[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, created_at, mechanic_details(is_verified, is_available, mechanic_specialties(category_id))')
    .eq('role', 'mechanic')
    .order('created_at', { ascending: false }) // los más nuevos primero: suelen ser los pendientes
  throwIfError(error, 'No se pudo cargar la lista de mecánicos.')

  return (data ?? []).map((row) => {
    // Relación uno a uno: según la versión puede llegar como objeto o como lista de uno.
    const raw = row.mechanic_details as unknown as DetailsRow | DetailsRow[] | null
    const details = Array.isArray(raw) ? raw[0] : raw
    return {
      id: row.id,
      fullName: row.full_name,
      phone: row.phone,
      createdAt: row.created_at,
      isVerified: details?.is_verified ?? false,
      isAvailable: details?.is_available ?? false,
      specialties: (details?.mechanic_specialties ?? []).map((s) => s.category_id as CategoryId),
    }
  })
}

export async function setMechanicVerified(mechanicId: string, verified: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_verified', { mechanic: mechanicId, verified })
  throwIfError(error, 'No se pudo cambiar la verificación.')
}

// ---------- Calificaciones ----------

export interface AdminReview extends Rating {
  categoryId: CategoryId
  mechanicId: string | null
  createdAt: string
}

export async function fetchAllReviews(): Promise<AdminReview[]> {
  const { data, error } = await supabase
    .from('ratings')
    .select('request_id, score, comment, created_at, service_requests(category_id, mechanic_id)')
    .order('created_at', { ascending: false })
  throwIfError(error, 'No se pudieron cargar las calificaciones.')

  return (data ?? []).map((row) => {
    const raw = row.service_requests as unknown as
      | { category_id: string; mechanic_id: string | null }
      | { category_id: string; mechanic_id: string | null }[]
      | null
    const request = Array.isArray(raw) ? raw[0] : raw
    return {
      requestId: row.request_id,
      score: row.score as Rating['score'],
      comment: row.comment,
      createdAt: row.created_at,
      categoryId: request?.category_id as CategoryId,
      mechanicId: request?.mechanic_id ?? null,
    }
  })
}

// ---------- Tarifas y comisión ----------

export async function updateCategoryPrice(categoryId: CategoryId, basePrice: number): Promise<void> {
  const { data, error } = await supabase
    .from('service_categories')
    .update({ base_price: basePrice })
    .eq('id', categoryId)
    .select('id')
  throwIfError(error, 'No se pudo guardar el precio.')
  if (!data || data.length === 0) throw new Error('No tienes permiso para cambiar precios.')
}

export async function fetchCommissionPercent(): Promise<number> {
  const { data, error } = await supabase.from('platform_settings').select('commission_percent').maybeSingle()
  throwIfError(error, 'No se pudo cargar la comisión.')
  if (!data) throw new Error('No tienes permiso para ver la comisión.')
  return Number(data.commission_percent)
}

export async function updateCommissionPercent(percent: number): Promise<void> {
  const { data, error } = await supabase
    .from('platform_settings')
    .update({ commission_percent: percent })
    .eq('id', true)
    .select('id')
  throwIfError(error, 'No se pudo guardar la comisión.')
  if (!data || data.length === 0) throw new Error('No tienes permiso para cambiar la comisión.')
}
