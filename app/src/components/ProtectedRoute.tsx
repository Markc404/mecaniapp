import { Navigate, Outlet } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import type { UserRole } from '../types'

export const roleHome: Record<UserRole, string> = {
  client: '/cliente',
  mechanic: '/mecanico',
  admin: '/admin',
}

// Solo deja pasar a usuarios con el rol indicado; al resto los redirige.
export default function ProtectedRoute({ role }: { role: UserRole }) {
  const { session } = useApp()
  if (!session) return <Navigate to="/login" replace />
  if (session.role !== role) return <Navigate to={roleHome[session.role]} replace />
  return <Outlet />
}
