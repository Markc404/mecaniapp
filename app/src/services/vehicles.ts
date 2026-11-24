// Vehículos del cliente (tabla vehicles).
// RLS garantiza que cada cliente solo vea y cree los suyos: no hace falta filtrar por dueño aquí.
import type { Vehicle } from '../types'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

const COLUMNS = 'id, brand, model, year, color, plate'

export async function fetchMyVehicles(): Promise<Vehicle[]> {
  const { data, error } = await supabase.from('vehicles').select(COLUMNS).order('created_at')
  throwIfError(error, 'No se pudieron cargar tus vehículos.')
  return data ?? []
}

export async function addVehicle(ownerId: string, vehicle: Omit<Vehicle, 'id'>): Promise<Vehicle> {
  const { data, error } = await supabase
    .from('vehicles')
    .insert({ ...vehicle, owner_id: ownerId }) // la política RLS exige owner_id = usuario actual
    .select(COLUMNS)
    .single()
  throwIfError(error, 'No se pudo guardar el vehículo.')
  return data as Vehicle
}
