// Marco común de las pantallas de Login y Registro.
// Además decide qué mostrar según el estado de la sesión:
//   cargando           -> pantalla de espera
//   ya hay perfil      -> redirige: a "Completa tu perfil" (si entró con Google por primera vez)
//                         o a la pantalla de SU rol (el que está en la base de datos)
//   sesión sin perfil  -> mensaje de error y botón para salir
//   sin sesión         -> botón de Google + el formulario de correo (children)
import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../../components/Button'
import LoadingScreen from '../../components/LoadingScreen'
import { homeFor } from '../../components/ProtectedRoute'
import { useAuth } from '../../context/AuthContext'
import { initialOAuthError } from '../../services/supabaseClient'
import GoogleButton from './GoogleButton'

export default function AuthShell({ children }: { children: ReactNode }) {
  const { session, profile, loading, profileError, signOut } = useAuth()
  // Si se volvió de Google con un error, se avisa (el error se leyó al cargar la página).
  const oauthError = initialOAuthError
    ? 'No se pudo iniciar sesión con Google. Intenta de nuevo o usa tu correo.'
    : null

  if (loading) return <LoadingScreen />
  if (profile) return <Navigate to={homeFor(profile)} replace />

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <header className="text-center">
        <h1 className="text-4xl font-extrabold text-brand-700">MecaniApp</h1>
        <p className="mt-2 text-slate-600">Asistencia mecánica donde estés</p>
        <p className="mt-2 text-sm text-slate-500">
          ¿Llanta pinchada o batería descargada en Santa Cruz? Pide auxilio y un mecánico verificado
          cercano va a donde estás.
        </p>
      </header>

      {session && profileError ? (
        <div className="space-y-4">
          <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger-500">{profileError}</p>
          <Button variant="secondary" fullWidth onClick={signOut}>Cerrar sesión</Button>
        </div>
      ) : (
        <>
          {oauthError && (
            <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-danger-500">{oauthError}</p>
          )}
          <GoogleButton />
          <div className="flex items-center gap-3 text-sm text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            o con tu correo
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          {children}
        </>
      )}

      <footer className="text-center text-xs text-slate-500">
        <Link to="/" className="underline">Qué es MecaniApp</Link>
        {' · '}
        <Link to="/privacidad" className="underline">Política de privacidad</Link>
        {' · '}
        <Link to="/terminos" className="underline">Términos de uso</Link>
      </footer>
    </main>
  )
}
