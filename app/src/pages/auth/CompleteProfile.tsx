// "Completa tu perfil": aparece UNA sola vez, después del primer inicio con Google.
// Google nos dio el nombre y el correo; aquí falta lo que Google no sabe: el rol y el celular.
// Quien valida de verdad es la función complete_profile de la base de datos
// (rol solo cliente o mecánico, celular de 8 dígitos, y que sea la primera vez).
import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import Button from '../../components/Button'
import LoadingScreen from '../../components/LoadingScreen'
import { roleHome } from '../../components/ProtectedRoute'
import { useAuth, type SignUpRole } from '../../context/AuthContext'

const roleOptions: { role: SignUpRole; label: string; hint: string }[] = [
  { role: 'client', label: 'Cliente', hint: 'Necesito ayuda con mi vehículo' },
  { role: 'mechanic', label: 'Mecánico', hint: 'Quiero atender servicios' },
]

export default function CompleteProfile() {
  const { profile, loading, completeProfile, signOut } = useAuth()
  const [role, setRole] = useState<SignUpRole>('client')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <LoadingScreen />
  if (!profile) return <Navigate to="/login" replace />
  // Ya completo (o acaba de completarse): a la pantalla de su rol, leído de la base.
  if (profile.onboarded) return <Navigate to={roleHome[profile.role]} replace />

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!/^\d{8}$/.test(phone)) {
      setError('El celular debe tener 8 dígitos, por ejemplo 70012345.')
      return
    }
    setError(null)
    setSubmitting(true)
    const message = await completeProfile(role, phone)
    setSubmitting(false)
    // Si salió bien, AuthContext vuelve a leer el perfil (onboarded = true) y la línea
    // "if (profile.onboarded)" de arriba redirige a la pantalla del rol.
    if (message) setError(message)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <header className="text-center">
        <h1 className="text-3xl font-extrabold text-brand-700">¡Hola, {profile.fullName}!</h1>
        <p className="mt-2 text-slate-600">Un último paso: cuéntanos cómo usarás MecaniApp.</p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-2">
          {roleOptions.map((option) => (
            <button
              type="button"
              key={option.role}
              onClick={() => setRole(option.role)}
              className={`rounded-2xl border-2 p-3 text-left ${
                role === option.role
                  ? 'border-action-500 bg-orange-50 text-action-600'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span className="block font-semibold">{option.label}</span>
              <span className="block text-xs">{option.hint}</span>
            </button>
          ))}
        </div>

        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          placeholder="Celular (8 dígitos)"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={8}
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        <p className="text-xs text-slate-500">
          El rol se elige una sola vez. Si eres mecánico, un administrador debe verificarte antes de
          que recibas solicitudes.
        </p>
        {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
        <Button type="submit" fullWidth disabled={submitting}>
          {submitting ? 'Guardando…' : 'Continuar'}
        </Button>
        <button type="button" onClick={signOut} className="w-full text-center text-sm text-slate-500 underline">
          Salir y usar otra cuenta
        </button>
      </form>
    </main>
  )
}
