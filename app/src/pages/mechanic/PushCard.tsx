// Tarjeta "Avisos de solicitudes" del panel del mecánico: activar o desactivar las notificaciones
// push en ESTE teléfono, y explicar con honestidad cuándo no se puede (sin instalar, bloqueado, etc.).
import { BellOff, BellRing } from 'lucide-react'
import { useEffect, useState } from 'react'
import Button from '../../components/Button'
import { disablePush, enablePush, getPushState, type PushState } from '../../services/push'

const isIphone = /iPhone|iPad|iPod/i.test(navigator.userAgent)

const explanations: Record<Exclude<PushState, 'enabled' | 'disabled'>, string> = {
  unsupported: isIphone
    ? 'En iPhone, primero agrega MecaniApp a la pantalla de inicio (Compartir → "Agregar a inicio") y ábrela desde ese ícono.'
    : 'Este navegador no permite avisos. Usa Chrome en Android con la app instalada.',
  'no-worker': 'Los avisos funcionan en la app publicada (mecaniapp-ochre.vercel.app), no en modo desarrollo.',
  denied: 'Bloqueaste las notificaciones. Actívalas en Ajustes del teléfono → Apps → Chrome (o MecaniApp) → Notificaciones.',
}

export default function PushCard({ available }: { available: boolean }) {
  const [state, setState] = useState<PushState | null>(null) // null = revisando
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getPushState()
      .then((s) => !cancelled && setState(s))
      .catch((e: Error) => !cancelled && (setState('disabled'), setError(e.message)))
    return () => {
      cancelled = true
    }
  }, [])

  const run = async (action: () => Promise<PushState>) => {
    setBusy(true)
    setError(null)
    try {
      setState(await action())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (state === null) return null
  const enabled = state === 'enabled'
  const danger = available && !enabled // disponible pero el teléfono NO sonará: hay que verlo sí o sí

  return (
    <section className={`space-y-3 rounded-3xl p-5 shadow-sm ${enabled ? 'bg-green-50' : danger ? 'border-2 border-danger-500 bg-red-50' : 'bg-white'}`}>
      <p className={`flex items-center gap-2 font-bold ${enabled ? 'text-green-800' : 'text-brand-700'}`}>
        {enabled ? <BellRing size={20} /> : <BellOff size={20} />}
        {enabled ? 'Avisos activados en este teléfono' : 'Avisos de solicitudes'}
      </p>
      {danger && (
        <p className="text-sm font-bold text-danger-500">
          Estás disponible pero tu teléfono NO sonará si la app está cerrada. Activa los avisos.
        </p>
      )}
      <p className="text-sm text-slate-600">
        {enabled
          ? 'Cuando estés disponible, tu teléfono sonará y vibrará al llegar una solicitud cerca, aunque la app esté cerrada.'
          : 'Actívalos para que tu teléfono suene y vibre cuando un cliente cercano pida auxilio, aunque la app esté cerrada.'}
      </p>

      {state === 'disabled' && (
        <Button fullWidth disabled={busy} onClick={() => run(enablePush)}>
          {busy ? 'Activando…' : 'Activar avisos'}
        </Button>
      )}
      {enabled && (
        <button className="text-sm font-semibold text-slate-500 underline" disabled={busy}
          onClick={() => run(async () => (await disablePush(), 'disabled'))}>
          Desactivar avisos en este teléfono
        </button>
      )}
      {state !== 'enabled' && state !== 'disabled' && (
        <p className="text-sm font-semibold text-amber-700">{explanations[state]}</p>
      )}
      {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
    </section>
  )
}
