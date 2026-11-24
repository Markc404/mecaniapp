// Errores de la base de datos (PostgREST / PostgreSQL) en un mensaje legible en español.
// Los errores lanzados por nuestras funciones SQL (raise exception '...') ya vienen en español:
// esos se muestran tal cual. El resto se resume en un mensaje general.
import type { PostgrestError } from '@supabase/supabase-js'

export function dbErrorMessage(error: PostgrestError, fallback: string): string {
  console.error('Error de Supabase:', error.code, error.message, error.details)
  if (error.code === 'P0001') return error.message // raise exception de nuestras funciones SQL
  if (error.message.toLowerCase().includes('fetch')) return 'No hay conexión con el servidor. Revisa tu internet.'
  return fallback
}

// Para funciones que no pueden devolver un mensaje: lanzan un Error con el texto ya traducido.
export function throwIfError(error: PostgrestError | null, fallback: string): void {
  if (error) throw new Error(dbErrorMessage(error, fallback))
}
