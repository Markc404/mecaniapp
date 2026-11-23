import { useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import { useApp } from '../../context/AppContext'

// Pantalla provisoria: el panel del mecánico se construye en el siguiente módulo.
export default function MechanicHome() {
  const { session, logout } = useApp()
  const navigate = useNavigate()
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-extrabold text-brand-700">Panel del mecánico</h1>
      <p>Hola, {session?.name}. Esta pantalla se construye en el siguiente módulo.</p>
      <Button variant="secondary" onClick={() => { logout(); navigate('/login') }}>Cerrar sesión</Button>
    </main>
  )
}
