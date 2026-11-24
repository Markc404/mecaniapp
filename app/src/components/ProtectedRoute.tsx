import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Profile, UserRole } from '../types'
import LoadingScreen from './LoadingScreen'

export const roleHome: Record<UserRole, string> = {
  client: '/cliente',
  mechanic: '/mecanico',
  admin: '/admin',
}

export const COMPLETE_PROFILE_PATH = '/completar-perfil'

// A dónde debe ir un usuario con sesión: si entró con Google y aún no completó su perfil,
// a "Completa tu perfil"; si no, a la pantalla de su rol.
export function homeFor(profile: Profile): string {
  return profile.onboarded ? roleHome[profile.role] : COMPLETE_PROFILE_PATH
}

// Solo deja pasar a usuarios con el rol indicado; al resto los redirige.
// El rol viene del perfil guardado en la base de datos, no de algo elegido en pantalla.
// Ojo: esto solo decide QUÉ PANTALLA se muestra. La seguridad de los DATOS la dan las
// políticas RLS de Supabase, que se aplican aunque alguien manipule el navegador.
export default function ProtectedRoute({ role }: { role: UserRole }) {
  const { profile, loading } = useAuth()
  if (loading) return <LoadingScreen /> // todavía no sabemos: esperar, no redirigir
  if (!profile) return <Navigate to="/login" replace />
  if (!profile.onboarded || profile.role !== role) return <Navigate to={homeFor(profile)} replace />
  return <Outlet />
}
