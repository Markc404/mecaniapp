import { History, Home, LogOut } from 'lucide-react'
import { Outlet, useNavigate } from 'react-router-dom'
import BottomNav, { type NavItem } from '../../components/BottomNav'
import { useApp } from '../../context/AppContext'

const navItems: NavItem[] = [
  { to: '/cliente', label: 'Inicio', Icon: Home, end: true },
  { to: '/cliente/historial', label: 'Historial', Icon: History },
]

export default function ClientLayout() {
  const { logout } = useApp()
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-md">
      <header className="flex items-center justify-between bg-brand-700 px-5 py-4 text-white">
        <span className="text-xl font-extrabold">MecaniApp</span>
        <button
          aria-label="Cerrar sesión"
          onClick={() => {
            logout()
            navigate('/login')
          }}
        >
          <LogOut size={22} />
        </button>
      </header>
      <main className="space-y-6 p-5 pb-28">
        <Outlet />
      </main>
      <BottomNav items={navItems} />
    </div>
  )
}
