import { useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import { useApp } from '../../context/AppContext'

// Pantalla provisoria: el panel de administración se construye más adelante.
export default function AdminHome() {
  const { session, logout } = useApp()
  const navigate = useNavigate()
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-extrabold text-brand-700">Panel de administración</h1>
      <p>Hola, {session?.name}. Esta pantalla se construye más adelante.</p>
      <Button variant="secondary" onClick={() => { logout(); navigate('/login') }}>Cerrar sesión</Button>
    </main>
  )
}
