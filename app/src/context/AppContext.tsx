// Datos compartidos por toda la app: el catálogo de servicios (Llanta y Batería con su precio),
// leído de Supabase al iniciar sesión. Lo usan los tres roles, por eso vive aquí y no en una pantalla.
//
// Todo lo demás (vehículos, solicitudes, mecánicos, calificaciones, comisión) lo lee cada pantalla
// directamente de la base mediante src/services/. Ya no queda ningún dato en memoria.
// La sesión del usuario tampoco vive aquí: está en AuthContext.tsx.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchCategories } from '../services/categories'
import type { ServiceCategory } from '../types'
import { useAuth } from './AuthContext'

// Categorías leídas para un usuario concreto (así no se mezclan entre sesiones).
interface CategoriesState {
  userId: string
  list: ServiceCategory[]
  error: string | null
}

interface AppContextValue {
  serviceCategories: ServiceCategory[]
  categoriesLoading: boolean
  categoriesError: string | null
  reloadCategories: () => void // por ejemplo, después de que el admin cambia un precio
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const userId = profile?.id ?? null
  const [categoriesState, setCategoriesState] = useState<CategoriesState | null>(null)
  const [version, setVersion] = useState(0) // subirlo = volver a leer las categorías

  // Leer las categorías de Supabase cada vez que inicia sesión un usuario distinto (o se pide recargar).
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchCategories()
      .then((list) => !cancelled && setCategoriesState({ userId, list, error: null }))
      .catch((error: Error) => !cancelled && setCategoriesState({ userId, list: [], error: error.message }))
    return () => {
      cancelled = true
    }
  }, [userId, version])

  const reloadCategories = useCallback(() => setVersion((v) => v + 1), [])

  const currentCategories = categoriesState?.userId === userId ? categoriesState : null

  return (
    <AppContext.Provider
      value={{
        serviceCategories: currentCategories?.list ?? [],
        categoriesLoading: userId !== null && currentCategories === null,
        categoriesError: currentCategories?.error ?? null,
        reloadCategories,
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
