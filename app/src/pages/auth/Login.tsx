import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import { roleHome } from '../../components/ProtectedRoute'
import { useApp } from '../../context/AppContext'
import type { UserRole } from '../../types'

const roleOptions: { role: UserRole; label: string }[] = [
  { role: 'client', label: 'Cliente' },
  { role: 'mechanic', label: 'Mecánico' },
  { role: 'admin', label: 'Admin' },
]

export default function Login() {
  const { login } = useApp()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<UserRole>('client')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault() // evita que el navegador recargue la página
    if (name.trim().length < 2) {
      setError('Escribe tu nombre (mínimo 2 letras).')
      return
    }
    if (!/^\d{8}$/.test(phone)) {
      setError('El celular debe tener 8 dígitos, por ejemplo 70012345.')
      return
    }
    login(role, name.trim())
    navigate(roleHome[role])
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <header className="text-center">
        <h1 className="text-4xl font-extrabold text-brand-700">MecaniApp</h1>
        <p className="mt-2 text-slate-600">Asistencia mecánica donde estés</p>
      </header>

      <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-800">
        Modo demostración: todavía no hay autenticación real. Se conectará con Supabase en la Fase 4.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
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
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre completo"
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          placeholder="Celular (8 dígitos)"
          inputMode="numeric"
          maxLength={8}
          className="w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg"
        />
        {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
        <Button type="submit" fullWidth>Entrar</Button>
      </form>
    </main>
  )
}
