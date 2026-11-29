import { History, LogOut, User, Wrench } from 'lucide-react'
import { Outlet, useNavigate } from 'react-router-dom'
import BottomNav, { type NavItem } from '../../components/BottomNav'
import SuspendedBanner from '../../components/SuspendedBanner'
import { useAuth } from '../../context/AuthContext'

const navItems: NavItem[] = [
  { to: '/mecanico', label: 'Panel', Icon: Wrench, end: true },
  { to: '/mecanico/historial', label: 'Historial', Icon: History },
  { to: '/mecanico/perfil', label: 'Perfil', Icon: User },
]

export default function MechanicLayout() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-md">
      <header className="flex items-center justify-between bg-brand-900 px-5 py-4 text-white">
        <span className="text-xl font-extrabold">MecaniApp <span className="text-action-500">Pro</span></span>
        <button aria-label="Cerrar sesión" onClick={async () => { await signOut(); navigate('/login', { replace: true }) }}>
          <LogOut size={22} />
        </button>
      </header>
      <main className="space-y-6 p-5 pb-28">
        <SuspendedBanner />
        <Outlet />
      </main>
      <BottomNav items={navItems} />
    </div>
  )
}
