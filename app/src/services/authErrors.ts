// Traduce los errores de Supabase Auth (en inglés) a mensajes en español que el usuario entienda.
// Supabase devuelve un "code" fijo para cada tipo de error; usamos ese código y no el texto,
// porque el texto en inglés puede cambiar entre versiones.
import type { AuthError } from '@supabase/supabase-js'

const messagesByCode: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ese correo ya está registrado. Inicia sesión.',
  email_exists: 'Ese correo ya está registrado. Inicia sesión.',
  weak_password: 'La contraseña es muy corta: usa al menos 6 caracteres.',
  email_address_invalid: 'El correo no es válido.',
  validation_failed: 'Revisa el correo y la contraseña.',
  email_not_confirmed: 'Primero confirma tu correo con el enlace que te enviamos.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
  // Supabase solo envía unos pocos correos por hora con su servidor de correo gratuito.
  over_email_send_rate_limit:
    'No pudimos enviar el correo de confirmación: se alcanzó el límite de envíos por hora. Intenta más tarde.',
  signup_disabled: 'El registro de usuarios está desactivado.',
  email_provider_disabled: 'El registro con correo está desactivado en el servidor. Avisa al administrador.',
}

export function authErrorMessage(error: AuthError): string {
  // Se deja el error original en la consola del navegador (F12) para poder depurarlo.
  console.error('Error de Supabase Auth:', error.code, error.message)

  if (error.code && messagesByCode[error.code]) return messagesByCode[error.code]

  // Sin código conocido: puede ser falta de internet o el servidor caído.
  if (error.message.toLowerCase().includes('fetch')) {
    return 'No hay conexión con el servidor. Revisa tu internet.'
  }
  return 'Ocurrió un error inesperado. Intenta de nuevo.'
}
