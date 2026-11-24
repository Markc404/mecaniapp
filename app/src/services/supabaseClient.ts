// Conexión con Supabase. Solo se crea UNA vez y se reutiliza en toda la app.
// Usamos la clave "publishable" (pública). La seguridad real la dan las reglas RLS de la base de datos.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Faltan las variables de Supabase. Revisa el archivo .env.local')
}

// Si el inicio con Google falla, Supabase vuelve a la app con "error=..." en la dirección.
// Hay que leerlo AHORA, antes de crear el cliente, porque el cliente limpia la dirección al iniciar.
function readOAuthErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
  const code = params.get('error')
  if (!code) return null
  console.error('Error de inicio con Google:', code, params.get('error_description'))
  return code
}

export const initialOAuthError = readOAuthErrorFromUrl()

export const supabase = createClient(supabaseUrl, supabaseKey)
