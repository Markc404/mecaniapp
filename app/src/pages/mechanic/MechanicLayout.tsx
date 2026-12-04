import { History, LogOut, User, Wrench } from 'lucide-react'
import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import BottomNav, { type NavItem } from '../../components/BottomNav'
import SuspendedBanner from '../../components/SuspendedBanner'
import { useAuth } from '../../context/AuthContext'
import { unlockAlertSound } from '../../utils/alertSound'
import NewRequestAlert from './NewRequestAlert'

const navItems: NavItem[] = [
  { to: '/mecanico', label: 'Panel', Icon: Wrench, end: true },
  { to: '/mecanico/historial', label: 'Historial', Icon: History },
  { to: '/mecanico/perfil', label: 'Perfil', Icon: User },
]

export default function MechanicLayout() {
  const { signOut } = useAuth()
  const navigate = useNavigate()

  // El navegador solo deja sonar la alerta después de un toque: el primer toque "despierta" el audio.
  useEffect(() => {
    document.addEventListener('pointerdown', unlockAlertSound, { once: true })
    return () => document.removeEventListener('pointerdown', unlockAlertSound)
  }, [])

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
        {/* Con la app abierta (cualquier pantalla): suena y avisa si llega una solicitud cerca */}
        <NewRequestAlert />
        <Outlet />
      </main>
      <BottomNav items={navItems} />
    </div>
  )
}
