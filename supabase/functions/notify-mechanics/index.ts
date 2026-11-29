// Edge Function "notify-mechanics": envía el AVISO PUSH a los mecánicos cercanos.
// Corre en los servidores de Supabase (Deno), no en el teléfono.
//
// La llama la base de datos (trigger notify_nearby_mechanics, con pg_net) cada vez que se crea una
// solicitud. Pasos:
//   1. Comprueba el secreto compartido (solo la base conoce ese secreto; nadie más puede llamarla).
//   2. Pide a la base a quién avisar: mechanics_to_notify aplica la MISMA regla de despacho que RLS.
//   3. Envía el push a cada teléfono (protocolo Web Push, cifrado con claves VAPID).
//   4. Si un teléfono ya no existe (desinstaló la app: error 404/410), borra su suscripción.
import webpush from 'npm:web-push@3.6.7'
import postgres from 'npm:postgres@3.4.5'

// Conexión directa a la base como dueño (Supabase la entrega en SUPABASE_DB_URL).
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false, max: 3 })

// Claves VAPID: identifican a MecaniApp ante los servicios de push (Google, Mozilla, Apple).
// La privada es secreta y vive en los "secrets" de Supabase, nunca en el código.
webpush.setVapidDetails(
  'https://mecaniapp-ochre.vercel.app',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)

interface Target {
  endpoint: string
  p256dh: string
  auth: string
  category_name: string
  distance_km: number
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)

  // 1. Solo la base de datos conoce este secreto.
  const secret = Deno.env.get('NOTIFY_WEBHOOK_SECRET')
  if (!secret || req.headers.get('x-webhook-secret') !== secret) {
    return json({ error: 'No autorizado' }, 401)
  }

  const { request_id: requestId } = await req.json().catch(() => ({}))
  if (typeof requestId !== 'string') return json({ error: 'Falta request_id' }, 400)

  // 2. ¿A quién avisar? (la regla vive en la base, no aquí)
  const targets = await sql<Target[]>`select * from public.mechanics_to_notify(${requestId}::uuid)`

  // 3. Enviar a todos a la vez.
  let sent = 0
  let removed = 0
  let failed = 0
  await Promise.all(
    targets.map(async (t) => {
      const payload = JSON.stringify({
        title: 'Nueva solicitud de auxilio',
        body: `${t.category_name} a ${Number(t.distance_km).toFixed(1)} km de ti. Toca para verla.`,
        url: `/mecanico/solicitud/${requestId}`,
        tag: requestId, // si llegan dos avisos de la misma solicitud, se muestra uno solo
      })
      try {
        await webpush.sendNotification(
          { endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } },
          payload,
          { TTL: 300, urgency: 'high' }, // si el teléfono está apagado, el aviso vale 5 minutos
        )
        sent++
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          // 4. El teléfono ya no existe: borrar su suscripción.
          await sql`delete from public.push_subscriptions where endpoint = ${t.endpoint}`
          removed++
        } else {
          failed++
          console.error('Error al enviar push:', status, (error as Error).message)
        }
      }
    }),
  )

  return json({ request_id: requestId, mecanicos: targets.length, enviados: sent, borrados: removed, fallidos: failed })
})
