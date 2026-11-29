// Aviso visible si el administrador suspendió la cuenta. La suspensión la hace cumplir la BASE
// (no se puede pedir ni aceptar servicios); este aviso solo explica por qué.
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function SuspendedBanner() {
  const { profile } = useAuth()
  if (!profile?.isSuspended) return null
  return (
    <p className="flex items-start gap-2 rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-800">
      <ShieldAlert size={20} className="shrink-0" />
      Tu cuenta está suspendida por el administrador: no puedes pedir ni aceptar servicios.
      Comunícate con MecaniApp.
    </p>
  )
}
