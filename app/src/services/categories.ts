// Categorías de servicio (Llanta, Batería) leídas de la tabla service_categories.
// El precio viene de la base de datos: lo edita el administrador, no está fijo en el código.
import type { CategoryId, ServiceCategory } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export async function fetchCategories(): Promise<ServiceCategory[]> {
  const { data, error } = await supabase
    .from('service_categories')
    .select('id, name, description, services, base_price')
    .eq('is_active', true)
    .order('id', { ascending: false }) // 'tire' antes que 'battery'
  throwIfError(error, 'No se pudieron cargar los servicios.')

  return (data ?? []).map((row) => ({
    id: row.id as CategoryId,
    name: row.name,
    description: row.description,
    services: row.services as string[], // columna jsonb con una lista de textos
    basePrice: Number(row.base_price), // numeric de PostgreSQL -> número
  }))
}
