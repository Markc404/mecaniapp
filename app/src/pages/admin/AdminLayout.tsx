import { BarChart3, LogOut, Star, Tag, UserCog, Users } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const links = [
  { to: '/admin', label: 'Resumen', Icon: BarChart3, end: true },
  { to: '/admin/usuarios', label: 'Usuarios', Icon: UserCog, end: false },
  { to: '/admin/mecanicos', label: 'Mecánicos', Icon: Users, end: false },
  { to: '/admin/calificaciones', label: 'Calificaciones', Icon: Star, end: false },
  { to: '/admin/tarifas', label: 'Ajustes', Icon: Tag, end: false },
]

export default function AdminLayout() {
  const { signOut, profile } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-brand-900 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <span className="text-xl font-extrabold">
            MecaniApp <span className="text-action-500">Admin</span>
          </span>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm sm:inline">{profile?.fullName}</span>
            <button aria-label="Cerrar sesión" onClick={async () => { await signOut(); navigate('/login', { replace: true }) }}>
              <LogOut size={22} />
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto whitespace-nowrap px-5">
          {links.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-t-xl px-4 py-3 text-sm font-semibold ${
                  isActive ? 'bg-slate-100 text-brand-700' : 'text-slate-300 hover:text-white'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 p-5">
        <Outlet />
      </main>
    </div>
  )
}
