// Contacto de la otra persona de una solicitud (tabla profiles).
// RLS (has_request_with): solo se ve el perfil de alguien con quien tienes una solicitud.
// Por eso el mecánico NO ve el nombre ni el celular del cliente hasta que acepta.
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export interface Contact {
  id: string
  fullName: string
  phone: string // 8 dígitos, sin código de país
}

export async function fetchContact(userId: string): Promise<Contact | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone')
    .eq('id', userId)
    .maybeSingle()
  throwIfError(error, 'No se pudo cargar el contacto.')
  return data ? { id: data.id, fullName: data.full_name, phone: data.phone } : null
}
