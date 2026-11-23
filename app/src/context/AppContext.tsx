// Estado global de la app (en memoria). En la Fase 4 se reemplaza por Supabase.
// Si recargas la página, estos datos se pierden: es normal en esta fase.
import { createContext, useContext, useState, type ReactNode } from 'react'
import { categories as seedCategories, mechanics as seedMechanics } from '../data/mockData'
import type {
  CategoryId, Mechanic, Rating, RequestStatus, ServiceCategory, ServiceRequest, UserRole, Vehicle,
} from '../types'

interface Session {
  role: UserRole
  name: string
}

export interface NewRequestData {
  categoryId: CategoryId
  vehicleId: string
  description: string
  lat: number
  lng: number
  photoUrl: string | null
}

interface AppContextValue {
  session: Session | null
  login: (role: UserRole, name: string) => void
  logout: () => void
  vehicles: Vehicle[]
  addVehicle: (vehicle: Omit<Vehicle, 'id'>) => Vehicle
  requests: ServiceRequest[]
  createRequest: (data: NewRequestData) => ServiceRequest
  updateRequestStatus: (id: string, status: RequestStatus) => void
  // Catálogo de servicios (lo edita el administrador)
  serviceCategories: ServiceCategory[]
  updateCategoryPrice: (id: CategoryId, basePrice: number) => void
  // Mecánicos
  mechanicsList: Mechanic[]
  currentMechanic: Mechanic // en la demo, el mecánico que inicia sesión es siempre el primero
  toggleMechanicVerified: (id: string) => void
  mechanicAvailable: boolean
  setMechanicAvailable: (value: boolean) => void
  rejectedIds: string[]
  rejectRequest: (id: string) => void
  acceptRequest: (id: string, mechanicId: string) => boolean
  // Calificaciones
  ratings: Rating[]
  addRating: (rating: Rating) => void
  mechanicReviews: (mechanicId: string) => Rating[]
  mechanicRating: (mechanicId: string) => { average: number | null; count: number }
  // Comisión de la plataforma (porcentaje)
  commissionPercent: number
  setCommissionPercent: (value: number) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>(seedCategories)
  const [mechanicsList, setMechanicsList] = useState<Mechanic[]>(seedMechanics)
  const [mechanicAvailable, setMechanicAvailable] = useState(false)
  const [rejectedIds, setRejectedIds] = useState<string[]>([])
  const [ratings, setRatings] = useState<Rating[]>([])
  const [commissionPercent, setCommissionPercent] = useState(10)

  const login = (role: UserRole, name: string) => setSession({ role, name })
  const logout = () => setSession(null)

  const addVehicle = (vehicle: Omit<Vehicle, 'id'>): Vehicle => {
    const newVehicle: Vehicle = { ...vehicle, id: crypto.randomUUID() }
    setVehicles((previous) => [...previous, newVehicle])
    return newVehicle
  }

  const createRequest = (data: NewRequestData): ServiceRequest => {
    const category = serviceCategories.find((c) => c.id === data.categoryId)
    const newRequest: ServiceRequest = {
      id: crypto.randomUUID(),
      ...data,
      status: 'searching',
      estimatedPrice: category?.basePrice ?? 0,
      mechanicId: null,
      createdAt: new Date().toISOString(),
    }
    setRequests((previous) => [newRequest, ...previous])
    return newRequest
  }

  const updateRequestStatus = (id: string, status: RequestStatus) => {
    setRequests((previous) => previous.map((r) => (r.id === id ? { ...r, status } : r)))
  }

  const updateCategoryPrice = (id: CategoryId, basePrice: number) => {
    setServiceCategories((previous) => previous.map((c) => (c.id === id ? { ...c, basePrice } : c)))
  }

  const toggleMechanicVerified = (id: string) => {
    setMechanicsList((previous) =>
      previous.map((m) => (m.id === id ? { ...m, isVerified: !m.isVerified } : m)),
    )
  }

  const rejectRequest = (id: string) => setRejectedIds((previous) => [...previous, id])

  // "El primero en aceptar gana": solo se puede aceptar si sigue en estado "searching".
  // Devuelve false si otro mecánico (o el cliente al cancelar) ya la cambió.
  const acceptRequest = (id: string, mechanicId: string): boolean => {
    const target = requests.find((r) => r.id === id)
    if (!target || target.status !== 'searching') return false
    setRequests((previous) =>
      previous.map((r) => (r.id === id ? { ...r, status: 'assigned', mechanicId } : r)),
    )
    return true
  }

  const addRating = (rating: Rating) => setRatings((previous) => [...previous, rating])

  // Calificaciones de los servicios que atendió ese mecánico (las más recientes primero).
  const mechanicReviews = (mechanicId: string): Rating[] =>
    ratings
      .filter((rt) => requests.find((r) => r.id === rt.requestId)?.mechanicId === mechanicId)
      .slice()
      .reverse()

  // Promedio calculado con las calificaciones reales; null si todavía no tiene ninguna.
  const mechanicRating = (mechanicId: string) => {
    const reviews = mechanicReviews(mechanicId)
    if (reviews.length === 0) return { average: null, count: 0 }
    const total = reviews.reduce((sum, rt) => sum + rt.score, 0)
    return { average: total / reviews.length, count: reviews.length }
  }

  return (
    <AppContext.Provider
      value={{
        session, login, logout, vehicles, addVehicle, requests, createRequest, updateRequestStatus,
        serviceCategories, updateCategoryPrice,
        mechanicsList, currentMechanic: mechanicsList[0], toggleMechanicVerified,
        mechanicAvailable, setMechanicAvailable, rejectedIds, rejectRequest, acceptRequest,
        ratings, addRating, mechanicReviews, mechanicRating, commissionPercent, setCommissionPercent,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp debe usarse dentro de <AppProvider>')
  return context
}
