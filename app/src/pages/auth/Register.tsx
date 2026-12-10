// Registro real con Supabase Auth.
// Los datos del perfil (nombre, celular, rol) viajan en options.data de signUp;
// el trigger handle_new_user de la base de datos crea la fila en la tabla profiles.
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../../components/Button'
import { useAuth, type SignUpRole } from '../../context/AuthContext'
import AuthShell from './AuthShell'

// Solo cliente o mecánico. "Admin" no se ofrece (y aunque se forzara, la base lo rechaza).
const roleOptions: { role: SignUpRole; label: string }[] = [
  { role: 'client', label: 'Cliente' },
  { role: 'mechanic', label: 'Mecánico' },
]

const MIN_PASSWORD_LENGTH = 6 // mínimo por defecto de Supabase Auth

export default function Register() {
  const { signUp } = useAuth()
  // Desde la página de inicio, "Soy mecánico" llega con ?rol=mecanico y deja elegido Mecánico.
  const [params] = useSearchParams()
  const [role, setRole] = useState<SignUpRole>(params.get('rol') === 'mecanico' ? 'mechanic' : 'client')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Validación en el navegador: da respuesta inmediata al usuario.
  // No reemplaza a la de la base de datos, que vuelve a validar (por ejemplo, nombre >= 2 letras).
  const validate = (): string | null => {
    if (fullName.trim().length < 2) return 'Escribe tu nombre completo (mínimo 2 letras).'
    if (!/^\d{8}$/.test(phone)) return 'El celular debe tener 8 dígitos, por ejemplo 70012345.'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Escribe un correo válido, por ejemplo ana@gmail.com.'
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `La contraseña es muy corta: usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`
    }
    return null
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setSubmitting(true)
    const message = await signUp({ email, password, fullName, phone, role })
    setSubmitting(false)
    // Si salió bien, Supabase ya inició la sesión: AuthShell redirige a la pantalla del rol.
    if (message) setError(message)
  }

  return (
    <AuthShell>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <h2 className="text-xl font-bold text-slate-800">Crear cuenta</h2>

        <div className="grid grid-cols-2 gap-2">
          {roleOptions.map((option) => (
            <button
              type="button"
              key={option.role}
              onClick={() => setRole(option.role)}
              className={`rounded-2xl border-2 py-3 font-semibold ${
                role === option.role
                  ? 'border-action-500 bg-orange-50 text-action-600'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <input
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Nombre completo"
          autoComplete="name"
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          placeholder="Celular (8 dígitos)"
          inputMode="numeric"
          autoComplete="tel"
          maxLength={8}
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Correo electrónico"
          autoComplete="email"
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={`Contraseña (mínimo ${MIN_PASSWORD_LENGTH} caracteres)`}
          autoComplete="new-password"
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
        <Button type="submit" fullWidth disabled={submitting}>
          {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
        <p className="text-center text-slate-600">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="font-semibold text-action-600">Inicia sesión</Link>
        </p>
      </form>
    </AuthShell>
  )
}
