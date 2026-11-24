// Estado global de la app, en transición hacia Supabase (Fase 4, parte 2).
//   - REAL (Supabase): las categorías de servicio, que se leen de la base al iniciar sesión.
//     Las pantallas del CLIENTE (2A) y del MECÁNICO (2B) ya leen y guardan todo en la base
//     directamente (ver src/services/); no usan los datos en memoria de abajo.
//   - TODAVÍA EN MEMORIA (se pierde al recargar): lo que usan las pantallas del administrador.
//     Se conecta en el módulo 2C.
// La sesión del usuario no vive aquí: es real y está en AuthContext.tsx.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { mechanics as seedMechanics } from '../data/mockData'
import { fetchCategories } from '../services/categories'
import type { CategoryId, Mechanic, Rating, ServiceCategory, ServiceRequest } from '../types'
import { useAuth } from './AuthContext'

// Categorías leídas para un usuario concreto (así no se mezclan entre sesiones).
interface CategoriesState {
  userId: string
  list: ServiceCategory[]
  error: string | null
}

interface AppContextValue {
  // En memoria (pantallas del admin, hasta el módulo 2C)
  requests: ServiceRequest[]
  // Catálogo de servicios: REAL, leído de Supabase
  serviceCategories: ServiceCategory[]
  categoriesLoading: boolean
  categoriesError: string | null
  updateCategoryPrice: (id: CategoryId, basePrice: number) => void // en memoria hasta el módulo 2C
  // Mecánicos de ejemplo (lista del admin, hasta el módulo 2C)
  mechanicsList: Mechanic[]
  toggleMechanicVerified: (id: string) => void
  // Calificaciones (admin, en memoria)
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
  const [requests] = useState<ServiceRequest[]>([])
  const [categoriesState, setCategoriesState] = useState<CategoriesState | null>(null)
  const [mechanicsList, setMechanicsList] = useState<Mechanic[]>(seedMechanics)
  const [ratings] = useState<Rating[]>([])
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
        requests,
        serviceCategories, categoriesLoading, categoriesError, updateCategoryPrice,
        mechanicsList, toggleMechanicVerified,
        mechanicReviews, mechanicRating, commissionPercent, setCommissionPercent,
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
