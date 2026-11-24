// Inicio de sesión real con correo y contraseña (Supabase Auth).
// Aquí NO se elige el rol: después de entrar, AuthShell lee el perfil de la base de datos
// y manda al usuario a la pantalla de su rol.
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/Button'
import { useAuth } from '../../context/AuthContext'
import AuthShell from './AuthShell'

export default function Login() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault() // evita que el navegador recargue la página
    if (!email.trim() || !password) {
      setError('Escribe tu correo y tu contraseña.')
      return
    }
    setError(null)
    setSubmitting(true)
    const message = await signIn(email, password)
    setSubmitting(false)
    // Si salió bien no hacemos nada más: AuthContext detecta la sesión nueva,
    // lee el perfil y AuthShell redirige a la pantalla del rol.
    if (message) setError(message)
  }

  return (
    <AuthShell>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <h2 className="text-xl font-bold text-slate-800">Iniciar sesión</h2>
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
          placeholder="Contraseña"
          autoComplete="current-password"
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
        <Button type="submit" fullWidth disabled={submitting}>
          {submitting ? 'Entrando…' : 'Entrar'}
        </Button>
        <p className="text-center text-slate-600">
          ¿No tienes cuenta?{' '}
          <Link to="/registro" className="font-semibold text-action-600">Regístrate</Link>
        </p>
      </form>
    </AuthShell>
  )
}
