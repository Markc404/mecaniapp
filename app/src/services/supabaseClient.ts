// Conexión con Supabase. Solo se crea UNA vez y se reutiliza en toda la app.
// Usamos la clave "publishable" (pública). La seguridad real la dan las reglas RLS de la base de datos.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Faltan las variables de Supabase. Revisa el archivo .env.local')
}

export const supabase = createClient(supabaseUrl, supabaseKey)
