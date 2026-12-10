// Celular de EJEMPLO para la portada: muestra cómo se ve la pantalla de estado de una solicitud.
// Reutiliza los MISMOS componentes de la app (StatusBadge, LiveBadge) y los mismos textos de
// RequestStatusPage, para que lo que se muestra sea fiel a la app real.
//
// Regla del proyecto "nunca simular algo y presentarlo como real": el celular lleva la etiqueta
// "Ejemplo", el mecánico es un nombre de muestra y NO se inventan calificaciones ni precios.
//
// Animación: cada 2,6 s el estado avanza (buscando → asignado → en camino → llegó) y vuelve a
// empezar, para mostrar el "tiempo real". Si el teléfono pide reducir movimiento, queda quieto
// en "en camino".
import { CheckCircle2, Circle, MessageCircle, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import LiveBadge from '../../components/LiveBadge'
import StatusBadge from '../../components/StatusBadge'
import type { RequestStatus } from '../../types'

const flow: RequestStatus[] = ['searching', 'assigned', 'on_the_way', 'arrived', 'in_service', 'completed']
const flowLabels: Record<string, string> = {
  searching: 'Buscando mecánico',
  assigned: 'Mecánico asignado',
  on_the_way: 'Mecánico en camino',
  arrived: 'Mecánico llegó',
  in_service: 'En servicio',
  completed: 'Completado',
}
const LOOP_LAST = 3 // la animación recorre hasta "Mecánico llegó"
const STILL_INDEX = 2 // con movimiento reducido: "Mecánico en camino"

function useDemoStep() {
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [step, setStep] = useState(reduced ? STILL_INDEX : 0)
  useEffect(() => {
    if (reduced) return
    const timer = window.setInterval(() => setStep((s) => (s >= LOOP_LAST ? 0 : s + 1)), 2600)
    return () => window.clearInterval(timer)
  }, [reduced])
  return step
}

export default function PhoneDemo() {
  const step = useDemoStep()
  const status = flow[step]

  return (
    <div
      role="img"
      aria-label="Ejemplo de la pantalla de estado de una solicitud en MecaniApp: el cliente ve en vivo cuando un mecánico acepta, va en camino y llega."
      className="mx-auto w-[288px] rounded-[2.75rem] bg-brand-900 p-3 shadow-[0_30px_60px_-20px_rgb(11_42_55/0.55)] sm:w-[310px] dark:ring-1 dark:ring-white/15 dark:shadow-[0_30px_70px_-20px_rgb(0_0_0/0.8)]"
    >
      <div aria-hidden="true" className="overflow-hidden rounded-[2.1rem] bg-slate-50">
        {/* Barra superior, como en la app */}
        <div className="flex items-center justify-between bg-brand-700 px-5 pt-5 pb-3 text-white">
          <span className="font-display text-base font-bold">MecaniApp</span>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">Ejemplo</span>
        </div>

        <div className="space-y-4 p-4">
          <div className="space-y-2">
            <p className="text-xl font-extrabold text-brand-700">Llanta</p>
            <div className="flex flex-wrap items-center gap-2">
              <span key={status} className="landing-enter" style={{ ['--d' as string]: '0ms' }}>
                <StatusBadge status={status} />
              </span>
              <LiveBadge live />
            </div>
          </div>

          <ol className="space-y-2.5 rounded-2xl bg-white p-4 text-sm shadow-sm">
            {flow.map((s, index) => {
              const done = index <= step
              return (
                <li key={s} className={`flex items-center gap-2.5 transition-colors duration-300 ${done ? 'text-brand-700' : 'text-slate-400'}`}>
                  {done ? <CheckCircle2 className="shrink-0 text-ok-500" size={18} /> : <Circle className="shrink-0" size={18} />}
                  <span className={index === step ? 'font-bold' : ''}>{flowLabels[s]}</span>
                </li>
              )
            })}
          </ol>

          {/* Altura fija: el celular no "salta" cuando aparece el mecánico */}
          <div className="h-[132px]">
            {step === 0 ? (
              <p key="buscando" className="landing-enter rounded-2xl bg-brand-100 p-4 text-[13px] leading-snug text-brand-700">
                Estamos avisando a los mecánicos verificados y disponibles cerca de ti. Cuando uno acepte,
                lo verás aquí al instante.
              </p>
            ) : (
              <div key="mecanico" className="landing-enter space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
                <p className="font-bold text-brand-700">Carlos M.</p>
                <p className="text-xs text-slate-500">Todavía sin calificaciones · Verificado</p>
                <div className="grid grid-cols-2 gap-2 text-sm font-semibold text-white">
                  <span className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-700 py-2">
                    <Phone size={16} /> Llamar
                  </span>
                  <span className="flex items-center justify-center gap-1.5 rounded-xl bg-ok-500 py-2">
                    <MessageCircle size={16} /> WhatsApp
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
