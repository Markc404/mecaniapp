// Autenticación REAL con Supabase: registro, inicio de sesión, sesión persistente y cierre de sesión.
// Este contexto solo se ocupa de "quién es el usuario". Los datos de la app (solicitudes, vehículos)
// siguen en AppContext, todavía en memoria: se conectan a Supabase en el módulo siguiente.
import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { authErrorMessage } from '../services/authErrors'
import { forgetPushForThisPhone } from '../services/push'
import { supabase } from '../services/supabaseClient'
import type { Profile, UserRole } from '../types'

// Al registrarse solo se puede elegir cliente o mecánico. El rol "admin" se asigna a mano por SQL.
export type SignUpRole = Exclude<UserRole, 'admin'>

export interface SignUpData {
  email: string
  password: string
  fullName: string
  phone: string
  role: SignUpRole
}

// Resultado de signIn / signUp: null si salió bien, o un mensaje de error en español.
type AuthResult = string | null

interface AuthContextValue {
  session: Session | null // sesión de Supabase (el "token" que prueba quién eres)
  profile: Profile | null // fila de la tabla profiles (nombre, celular y ROL)
  loading: boolean // true mientras todavía no sabemos si hay sesión o perfil
  profileError: string | null // hay sesión pero no se pudo leer el perfil
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (data: SignUpData) => Promise<AuthResult>
  signInWithGoogle: () => Promise<AuthResult>
  completeProfile: (role: SignUpRole, phone: string) => Promise<AuthResult>
  signOut: () => Promise<void>
}

// Lo que guardamos tras leer el perfil. Guardamos también el id del usuario para saber
// si el perfil corresponde a la sesión actual (y no a un usuario anterior).
interface ProfileState {
  userId: string
  profile: Profile | null
  error: string | null
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionResolved, setSessionResolved] = useState(false)
  const [profileState, setProfileState] = useState<ProfileState | null>(null)
  const [profileVersion, setProfileVersion] = useState(0) // subirlo obliga a volver a leer el perfil

  // 1. Escuchar a Supabase. Al suscribirse, avisa de inmediato si ya había una sesión guardada
  //    en el navegador (evento INITIAL_SESSION). Así la sesión sobrevive a una recarga (F5).
  //    También avisa cada vez que alguien inicia o cierra sesión, o cuando se renueva el token.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setSessionResolved(true)
    })
    return () => data.subscription.unsubscribe() // dejar de escuchar al desmontar
  }, [])

  // 2. Cada vez que cambia el usuario, leer SU perfil de la tabla profiles.
  //    RLS en la base garantiza que solo pueda leer el suyo (o los permitidos por las políticas).
  const userId = session?.user.id ?? null
  useEffect(() => {
    if (!userId) return
    let cancelled = false // por si el usuario cambia antes de que llegue la respuesta

    supabase
      .from('profiles')
      .select('id, full_name, phone, role, onboarded, is_suspended')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error || !data) {
          if (error) console.error('Error al leer el perfil:', error)
          setProfileState({
            userId,
            profile: null,
            error: 'No se pudo cargar tu perfil. Cierra sesión e intenta de nuevo.',
          })
          return
        }
        setProfileState({
          userId,
          profile: {
            id: data.id, fullName: data.full_name, phone: data.phone, role: data.role, onboarded: data.onboarded,
            isSuspended: data.is_suspended,
          },
          error: null,
        })
      })

    return () => {
      cancelled = true
    }
  }, [userId, profileVersion])

  // 3. Valores derivados. Solo usamos el perfil si corresponde al usuario de la sesión actual.
  const currentProfileState = userId && profileState?.userId === userId ? profileState : null
  const profile = currentProfileState?.profile ?? null
  const profileError = currentProfileState?.error ?? null
  // Cargando = no sabemos aún si hay sesión, O hay sesión pero el perfil todavía no llegó.
  const loading = !sessionResolved || (userId !== null && currentProfileState === null)

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? authErrorMessage(error) : null
  }

  const signUp = async ({ email, password, fullName, phone, role }: SignUpData): Promise<AuthResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // options.data se guarda en auth.users.raw_user_meta_data. El trigger handle_new_user
      // de la base lo lee y crea la fila en profiles. Si alguien manipula el navegador y manda
      // role = 'admin', el trigger lo convierte en 'client': el admin nunca se elige al registrarse.
      options: { data: { full_name: fullName.trim(), phone, role } },
    })
    if (error) return authErrorMessage(error)

    // Si la confirmación por correo estuviera activada, Supabase no da error con un correo
    // repetido (para no revelar qué correos existen): devuelve un usuario sin "identities".
    if (data.user && data.user.identities?.length === 0) {
      return 'Ese correo ya está registrado. Inicia sesión.'
    }
    // Con confirmación por correo activada, no hay sesión hasta hacer clic en el enlace.
    if (!data.session) {
      return 'Cuenta creada. Revisa tu correo y confirma tu cuenta antes de iniciar sesión.'
    }
    return null
  }

  // Inicio de sesión con Google (OAuth 2.0). El navegador SALE de la app hacia Google; al volver,
  // Supabase trae la sesión en la dirección y onAuthStateChange la detecta como cualquier otra.
  // Si es la primera vez, el trigger crea el perfil con onboarded = false.
  const signInWithGoogle = async (): Promise<AuthResult> => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/login` },
    })
    return error ? authErrorMessage(error) : null
  }

  // "Completa tu perfil": la función complete_profile de la base valida todo (rol, celular,
  // que sea la primera vez). Aquí solo la llamamos y volvemos a leer el perfil actualizado.
  const completeProfile = async (role: SignUpRole, phone: string): Promise<AuthResult> => {
    const { error } = await supabase.rpc('complete_profile', { new_role: role, new_phone: phone })
    if (error) {
      console.error('Error al completar el perfil:', error)
      return error.message.includes('ya está completo')
        ? 'Tu perfil ya estaba completo.'
        : 'No se pudo guardar tu perfil. Revisa los datos e intenta de nuevo.'
    }
    setProfileVersion((v) => v + 1)
    return null
  }

  const signOut = async () => {
    await forgetPushForThisPhone() // antes de salir (todavía con sesión): este teléfono deja de recibir avisos de esta cuenta
    const { error } = await supabase.auth.signOut()
    if (error) console.error('Error al cerrar sesión:', error)
  }

  return (
    <AuthContext.Provider value={{
        session, profile, loading, profileError, signIn, signUp, signInWithGoogle, completeProfile, signOut,
      }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return context
}
