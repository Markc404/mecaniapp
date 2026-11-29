// Acceso a Supabase del ADMINISTRADOR. Las mismas tablas que usan cliente y mecánico,
// pero las políticas RLS le dejan ver TODO a quien tiene rol 'admin' (y a nadie más).
//
// Recordatorio de seguridad (vive en la base, no aquí):
//   - Verificar o suspender mecánicos: solo con la función admin_set_verified, que revisa el rol.
//   - Precios: la política "categories: solo admin edita".
//   - Comisión y radio de búsqueda: tabla platform_settings, solo el admin la lee y la edita.
//   - Suspender usuarios: solo con la función admin_set_suspended (nunca a otro admin ni a sí mismo).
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
  isSuspended: boolean
  specialties: CategoryId[]
  // Perfil profesional que el mecánico llena en "Mi perfil" (lo que el admin revisa para verificar)
  experienceYears: number | null
  workZone: string | null
  about: string | null
}

interface DetailsRow {
  is_verified: boolean
  is_available: boolean
  experience_years: number | null
  work_zone: string | null
  about: string | null
  mechanic_specialties: { category_id: string }[]
}

// Un perfil con sus datos de mecánico y sus especialidades, en UNA consulta: PostgREST sigue las
// claves foráneas (profiles -> mechanic_details -> mechanic_specialties) y anida los resultados.
export async function fetchAllMechanics(): Promise<AdminMechanic[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, created_at, is_suspended, mechanic_details(is_verified, is_available, experience_years, work_zone, about, mechanic_specialties(category_id))')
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
      isSuspended: row.is_suspended,
      experienceYears: details?.experience_years ?? null,
      workZone: details?.work_zone ?? null,
      about: details?.about ?? null,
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

// Configuración de la plataforma (una sola fila): comisión (%) y radio de búsqueda (km).
export interface PlatformSettings {
  commissionPercent: number
  searchRadiusKm: number
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  const { data, error } = await supabase
    .from('platform_settings')
    .select('commission_percent, search_radius_km')
    .maybeSingle()
  throwIfError(error, 'No se pudo cargar la configuración.')
  if (!data) throw new Error('No tienes permiso para ver la configuración.')
  return { commissionPercent: Number(data.commission_percent), searchRadiusKm: Number(data.search_radius_km) }
}

async function updateSettings(changes: Record<string, number>, fallback: string): Promise<void> {
  const { data, error } = await supabase.from('platform_settings').update(changes).eq('id', true).select('id')
  throwIfError(error, fallback)
  if (!data || data.length === 0) throw new Error('No tienes permiso para cambiar la configuración.')
}

export const updateCommissionPercent = (percent: number) =>
  updateSettings({ commission_percent: percent }, 'No se pudo guardar la comisión.')

// El radio lo aplica la base (RLS) en cuanto se guarda: no hay que reprogramar nada.
export const updateSearchRadiusKm = (km: number) =>
  updateSettings({ search_radius_km: km }, 'No se pudo guardar el radio de búsqueda.')

// ---------- Usuarios ----------

export interface AdminUser {
  id: string
  fullName: string
  phone: string
  role: 'client' | 'mechanic' | 'admin'
  createdAt: string
  isSuspended: boolean
}

// Todos los perfiles (la política de profiles deja al admin verlos todos).
export async function fetchAllUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role, created_at, is_suspended')
    .order('created_at', { ascending: false })
  throwIfError(error, 'No se pudo cargar la lista de usuarios.')
  return (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
    isSuspended: row.is_suspended,
  }))
}

export async function setUserSuspended(userId: string, suspended: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_suspended', { target: userId, suspended })
  throwIfError(error, 'No se pudo cambiar la suspensión.')
}
