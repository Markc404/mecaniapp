// Estado global de la app, en transición hacia Supabase (Fase 4, parte 2).
//   - REAL (Supabase): las categorías de servicio, que se leen de la base al iniciar sesión.
//     Las pantallas del CLIENTE ya leen y guardan todo en la base (ver src/services/).
//   - TODAVÍA EN MEMORIA (se pierde al recargar): lo que usan las pantallas del mecánico y del
//     administrador. Se conecta en los módulos 2B (mecánico) y 2C (administrador).
// La sesión del usuario no vive aquí: es real y está en AuthContext.tsx.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { mechanics as seedMechanics } from '../data/mockData'
import { fetchCategories } from '../services/categories'
import type {
  CategoryId, Mechanic, Rating, RequestStatus, ServiceCategory, ServiceRequest, Vehicle,
} from '../types'
import { useAuth } from './AuthContext'

// Categorías leídas para un usuario concreto (así no se mezclan entre sesiones).
interface CategoriesState {
  userId: string
  list: ServiceCategory[]
  error: string | null
}

interface AppContextValue {
  // En memoria (mecánico y admin, hasta los módulos 2B y 2C)
  vehicles: Vehicle[]
  requests: ServiceRequest[]
  updateRequestStatus: (id: string, status: RequestStatus) => void
  // Catálogo de servicios: REAL, leído de Supabase
  serviceCategories: ServiceCategory[]
  categoriesLoading: boolean
  categoriesError: string | null
  updateCategoryPrice: (id: CategoryId, basePrice: number) => void // en memoria hasta el módulo 2C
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
  const { profile } = useAuth()
  const userId = profile?.id ?? null
  const [vehicles] = useState<Vehicle[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [categoriesState, setCategoriesState] = useState<CategoriesState | null>(null)
  const [mechanicsList, setMechanicsList] = useState<Mechanic[]>(seedMechanics)
  const [mechanicAvailable, setMechanicAvailable] = useState(false)
  const [rejectedIds, setRejectedIds] = useState<string[]>([])
  const [ratings, setRatings] = useState<Rating[]>([])
  const [commissionPercent, setCommissionPercent] = useState(10)

  // Leer las categorías de Supabase cada vez que inicia sesión un usuario distinto.
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchCategories()
      .then((list) => !cancelled && setCategoriesState({ userId, list, error: null }))
      .catch((error: Error) => !cancelled && setCategoriesState({ userId, list: [], error: error.message }))
    return () => {
      cancelled = true
    }
  }, [userId])

  const currentCategories = categoriesState?.userId === userId ? categoriesState : null
  const serviceCategories = currentCategories?.list ?? []
  const categoriesLoading = userId !== null && currentCategories === null
  const categoriesError = currentCategories?.error ?? null

  const updateRequestStatus = (id: string, status: RequestStatus) => {
    setRequests((previous) => previous.map((r) => (r.id === id ? { ...r, status } : r)))
  }

  // Solo cambia la copia en memoria; se guardará en la base en el módulo 2C (administrador).
  const updateCategoryPrice = (id: CategoryId, basePrice: number) => {
    setCategoriesState((previous) =>
      previous && { ...previous, list: previous.list.map((c) => (c.id === id ? { ...c, basePrice } : c)) },
    )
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
        vehicles, requests, updateRequestStatus,
        serviceCategories, categoriesLoading, categoriesError, updateCategoryPrice,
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
