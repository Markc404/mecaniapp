// AVISOS PUSH del mecánico: activar, desactivar y saber en qué estado están en ESTE teléfono.
//
// Cómo funciona (protocolo Web Push):
//   1. El navegador pide permiso para mostrar notificaciones.
//   2. El service worker (public/sw.js) se "suscribe" al servicio de push del teléfono
//      (Google en Android, Apple en iPhone) y recibe una dirección única (endpoint) + 2 claves.
//   3. Guardamos esa suscripción en Supabase (función save_push_subscription).
//   4. Cuando un cliente cercano pide auxilio, el servidor envía el aviso a esa dirección y el
//      teléfono lo muestra con sonido y vibración, aunque la app esté cerrada.
import { VAPID_PUBLIC_KEY } from '../data/constants'
import { throwIfError } from './dbErrors'
import { supabase } from './supabaseClient'

export type PushState =
  | 'unsupported' // este navegador no admite push (o es iPhone sin instalar la app)
  | 'no-worker' // modo desarrollo: el service worker solo se registra en la versión publicada
  | 'denied' // el usuario bloqueó las notificaciones en el navegador
  | 'enabled' // activados en este teléfono
  | 'disabled' // se pueden activar

const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// La clave VAPID viene en "base64url"; el navegador la necesita como bytes.
function keyToBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '=')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isSupported()) return null
  return (await navigator.serviceWorker.getRegistration()) ?? null
}

// Guarda en la base la suscripción de este teléfono para el usuario actual.
async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const json = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
  })
  throwIfError(error, 'No se pudieron activar los avisos.')
}

export async function getPushState(): Promise<PushState> {
  if (!isSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const registration = await getRegistration()
  if (!registration) return 'no-worker'
  const subscription = await registration.pushManager.getSubscription()
  if (subscription && Notification.permission === 'granted') {
    // Si en este teléfono entró otra cuenta, la suscripción vuelve a quedar a nombre de quien está ahora.
    await saveSubscription(subscription)
    return 'enabled'
  }
  return 'disabled'
}

// Debe llamarse al TOCAR un botón: los navegadores solo piden permiso tras un gesto del usuario.
export async function enablePush(): Promise<PushState> {
  if (!isSupported()) return 'unsupported'
  const registration = await getRegistration()
  if (!registration) return 'no-worker'

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'disabled'

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true, // cada aviso SIEMPRE se muestra al usuario (requisito de los navegadores)
      applicationServerKey: keyToBytes(VAPID_PUBLIC_KEY),
    }))
  await saveSubscription(subscription)
  return 'enabled'
}

// Desactivar en este teléfono: se borra en la base y se cancela la suscripción del navegador.
export async function disablePush(): Promise<void> {
  const registration = await getRegistration()
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  const { error } = await supabase.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint })
  throwIfError(error, 'No se pudieron desactivar los avisos.')
  await subscription.unsubscribe()
}

// Al cerrar sesión: este teléfono deja de recibir los avisos de ESTA cuenta (se borra en la base).
// No se cancela la suscripción del navegador: si el mismo mecánico vuelve a entrar, se reactiva sola.
export async function forgetPushForThisPhone(): Promise<void> {
  try {
    const registration = await getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    if (subscription) await supabase.rpc('delete_push_subscription', { p_endpoint: subscription.endpoint })
  } catch (error) {
    console.error('No se pudo desvincular el aviso push:', error) // nunca impedir el cierre de sesión
  }
}
