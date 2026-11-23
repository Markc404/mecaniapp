// DATOS DE DEMOSTRACIÓN: no vienen de ninguna base de datos real.
// Se reemplazarán por datos de Supabase en la Fase 4.
import type { Mechanic, ServiceCategory } from '../types'

// Centro de Santa Cruz de la Sierra (Plaza 24 de Septiembre), punto de referencia.
export const SANTA_CRUZ_CENTER = { lat: -17.7834, lng: -63.1821 }

// Los precios son valores de ejemplo; el administrador los podrá editar.
export const categories: ServiceCategory[] = [
  {
    id: 'tire',
    name: 'Llanta',
    description: 'Tu llanta se pinchó o reventó y no puedes continuar.',
    services: ['Cambio de llanta', 'Reparación de pinchazo'],
    basePrice: 80,
  },
  {
    id: 'battery',
    name: 'Batería',
    description: 'Tu vehículo no arranca por batería descargada.',
    services: ['Auxilio de batería', 'Puente de batería'],
    basePrice: 70,
  },
]

export const mechanics: Mechanic[] = [
  {
    id: 'm1', fullName: 'Carlos Mamani', phone: '+59170000001',
    specialties: ['tire', 'battery'], rating: 4.8, completedServices: 42,
    isVerified: true, isAvailable: true, lat: -17.7801, lng: -63.1795,
  },
  {
    id: 'm2', fullName: 'Luis Rojas', phone: '+59170000002',
    specialties: ['battery'], rating: 4.5, completedServices: 18,
    isVerified: true, isAvailable: true, lat: -17.7899, lng: -63.1902,
  },
  {
    id: 'm3', fullName: 'Pedro Suárez', phone: '+59170000003',
    specialties: ['tire'], rating: 0, completedServices: 0,
    isVerified: false, isAvailable: false, lat: -17.7712, lng: -63.1688,
  },
]

// El mecánico que "inicia sesión" en la demo es siempre el primero de la lista.
export const demoMechanic = mechanics[0]

// Un mecánico solo ve solicitudes a esta distancia o menos de su ubicación.
export const MECHANIC_SEARCH_RADIUS_KM = 10
