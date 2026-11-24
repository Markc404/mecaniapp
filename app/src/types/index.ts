// Tipos de MecaniApp. Un "tipo" describe la forma que tienen los datos.

export type UserRole = 'client' | 'mechanic' | 'admin'

// Perfil del usuario, tal como está guardado en la tabla "profiles" de Supabase.
// El rol SIEMPRE se lee de aquí (la base de datos), nunca de lo que se elige en pantalla.
export interface Profile {
  id: string
  fullName: string
  phone: string
  role: UserRole
  // false = entró con Google y todavía no eligió rol ni escribió su celular.
  onboarded: boolean
}

export type CategoryId = 'tire' | 'battery'

export type RequestStatus =
  | 'searching'   // Buscando mecánico
  | 'assigned'    // Mecánico asignado
  | 'on_the_way'  // Mecánico en camino
  | 'arrived'     // Mecánico llegó
  | 'in_service'  // En servicio
  | 'completed'   // Completado
  | 'cancelled'   // Cancelado

export interface ServiceCategory {
  id: CategoryId
  name: string
  description: string
  services: string[]
  basePrice: number // tarifa sugerida fija en Bs. (editable por el administrador)
}

export interface Vehicle {
  id: string
  brand: string
  model: string
  year: number
  color: string
  plate: string
}

export interface Mechanic {
  id: string
  fullName: string
  phone: string
  specialties: CategoryId[]
  rating: number
  completedServices: number
  isVerified: boolean
  isAvailable: boolean
  lat: number
  lng: number
}

export interface ServiceRequest {
  id: string
  clientId: string
  categoryId: CategoryId
  vehicleId: string
  description: string
  lat: number
  lng: number
  status: RequestStatus
  photoUrl: string | null // foto adjunta (todavía no se sube: siempre null por ahora)
  estimatedPrice: number
  mechanicId: string | null
  createdAt: string // fecha en formato ISO
}

export interface Rating {
  requestId: string
  score: 1 | 2 | 3 | 4 | 5
  comment: string
}
