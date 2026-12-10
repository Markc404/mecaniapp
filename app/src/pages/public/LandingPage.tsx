// Página de INICIO pública (https://mecaniapp-ochre.vercel.app/), para clientes y mecánicos.
// Se ve sin iniciar sesión: explica qué es MecaniApp, cómo funciona para cada uno, cómo instalarla y
// las preguntas frecuentes. Quien ya tiene sesión no la ve: entra directo a su panel (App.tsx).
//
// Regla del proyecto: solo se afirma lo que la app hace DE VERDAD hoy. Por eso:
//   - no hay precios escritos (los fija el administrador en la base) ni promesas de tiempo de llegada;
//   - el celular de la portada (PhoneDemo) dice "Ejemplo";
//   - Cerrajería móvil y Asistencia mecánica dicen "Próximamente": todavía NO existen en la base de
//     datos ni se pueden pedir en la app (decisión del Sr. Mark, 2026-12-05: se agregan después).
//
// Interacción y movimiento (todo se apaga si el teléfono pide "reducir movimiento"):
//   - modo claro/oscuro con un botón; el cambio se abre en círculo desde el botón;
//   - los bloques aparecen al bajar (Reveal); tarjetas de servicio con brillo que sigue al cursor y
//     detalle desplegable; anillos de radar detrás del celular; línea de tiempo que se dibuja.
import {
  BatteryCharging, BellRing, Camera, Check, ChevronDown, CircleDot, Cog, EllipsisVertical, KeyRound,
  MapPin, MessageCircle, Moon, Share, ShieldCheck, Smartphone, Star, Sun, UserCheck, Wrench,
} from 'lucide-react'
import {
  useEffect, useRef, useState, type ComponentType, type CSSProperties, type MouseEvent, type PointerEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { SUPPORT_EMAIL } from '../../data/constants'
import PhoneDemo from './PhoneDemo'

type Icon = ComponentType<{ size?: number; className?: string; strokeWidth?: number }>
type Step = { Icon: Icon; title: string; text: string }

const clientSteps: Step[] = [
  { Icon: Wrench, title: 'Elige la avería', text: 'Llanta (pinchazo o cambio) o batería (puente o cambio). Ves la tarifa sugerida antes de pedir.' },
  { Icon: MapPin, title: 'Marca dónde estás', text: 'Con el GPS de tu celular o tocando el mapa. Agrega una foto y una descripción si quieres.' },
  { Icon: BellRing, title: 'Un mecánico cercano acepta', text: 'Avisamos solo a mecánicos verificados y disponibles a 5 km o menos de ti.' },
  { Icon: Star, title: 'Sigue el estado y califica', text: 'Ves en vivo cuando va en camino, cuando llega y cuando termina. Al final, lo calificas.' },
]

const mechanicSteps: Step[] = [
  { Icon: UserCheck, title: 'Regístrate y verifícate', text: 'Completa tu perfil profesional y tus especialidades. El administrador te verifica antes de recibir solicitudes.' },
  { Icon: Smartphone, title: 'Ponte "Disponible"', text: 'Marca tu ubicación y activa los avisos: tu celular suena y vibra cuando alguien pide ayuda cerca.' },
  { Icon: Camera, title: 'Mira antes de ir', text: 'Ves la avería, la foto, el vehículo y la distancia. El primero en aceptar se queda con el servicio.' },
  { Icon: MessageCircle, title: 'Contacta y atiende', text: 'Al aceptar ves el nombre y el celular del cliente, abres la ruta en Google Maps y avanzas el estado.' },
]

// "ready" = se puede pedir hoy en la app · "soon" = solo anunciado, todavía no existe en la base
type Service = { Icon: Icon; name: string; tagline: string; text: string; items: string[]; status: 'ready' | 'soon' }
const services: Service[] = [
  {
    Icon: CircleDot, name: 'Llanta', tagline: 'Pinchazo o cambio de llanta', status: 'ready',
    text: 'Si se te pinchó una llanta, un mecánico cercano llega con su equipo para cambiarla por tu llanta de auxilio o reparar el pinchazo en el lugar.',
    items: ['Cambio por tu llanta de auxilio', 'Reparación del pinchazo en el lugar, para que llegues a una gomería'],
  },
  {
    Icon: BatteryCharging, name: 'Batería', tagline: 'Auxilio o cambio de batería', status: 'ready',
    text: 'Si tu auto no arranca por la batería, el mecánico le pasa corriente en el lugar o te ayuda a cambiarla si ya no sirve.',
    items: ['Paso de corriente para arrancar tu auto', 'Cambio de batería si ya no sirve'],
  },
  {
    Icon: KeyRound, name: 'Cerrajería móvil', tagline: 'Llaves dentro del auto o perdidas', status: 'soon',
    text: 'Para cuando dejaste las llaves dentro del vehículo o las perdiste. Lo estamos preparando: todavía no se puede pedir desde la app.',
    items: ['Apertura del vehículo si las llaves quedaron adentro', 'Ayuda si perdiste tus llaves'],
  },
  {
    Icon: Cog, name: 'Asistencia mecánica', tagline: 'Fallas mecánicas en la calle', status: 'soon',
    text: 'Para cuando el auto se apaga y no vuelve a arrancar, hace ruidos extraños o pierde líquidos. Lo estamos preparando: todavía no se puede pedir desde la app.',
    items: ['Revisión de la falla en el lugar', 'Si no se puede arreglar ahí, te orientamos para llevarlo a un taller'],
  },
]

const faqs: { q: string; a: string }[] = [
  { q: '¿Cuánto cuesta?', a: 'Cada servicio tiene una tarifa sugerida que ves en la app antes de confirmar. Usar la app es gratis.' },
  { q: '¿Cómo se paga?', a: 'Directamente al mecánico, como acuerden. MecaniApp todavía no procesa pagos ni guarda datos de tarjetas.' },
  { q: '¿Dónde funciona?', a: 'En Santa Cruz de la Sierra. Un mecánico solo recibe solicitudes a 5 km o menos de su ubicación.' },
  { q: '¿Qué pasa si no hay un mecánico cerca?', a: 'Tu solicitud queda buscando mecánico y la puedes cancelar cuando quieras. Estamos sumando mecánicos poco a poco.' },
  { q: '¿Es seguro?', a: 'Los mecánicos son verificados por el administrador y tienen calificaciones públicas. Tu celular solo lo ve el mecánico que acepta tu solicitud.' },
  { q: '¿Y si es una emergencia grave?', a: 'Si hay riesgo para alguien, llama primero a los servicios de emergencia. MecaniApp no los reemplaza.' },
]

// Variable CSS en un style de React (para retrasos y orden de animaciones)
const cssVar = (name: string, value: string | number) => ({ [name]: value }) as CSSProperties

// Estilos de botón reutilizados. "press" = se hunde un poco al tocarlo (index.css).
const btnBase = 'press inline-flex items-center justify-center rounded-2xl px-7 py-4 text-[1.1875rem] font-bold text-white'
const btnPrimary = `${btnBase} bg-action-600 shadow-[0_8px_20px_-8px_rgb(234_88_12/0.7)] hover:bg-action-700`
const btnBrand = `${btnBase} bg-brand-700 hover:bg-brand-900 dark:bg-brand-500 dark:hover:bg-brand-700`
const btnOutline =
  'press inline-flex items-center justify-center rounded-2xl border-2 border-brand-700 px-7 py-[14px] text-[1.1875rem] font-bold text-brand-700 hover:bg-brand-100 dark:border-white/70 dark:text-white dark:hover:bg-white/10'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Tema claro / oscuro ---------- */
const THEME_KEY = 'mecaniapp-tema'

function useTheme() {
  // Primero lo que eligió la persona (guardado en este navegador); si nunca eligió, el tema del teléfono.
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY)
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = !dark
    const apply = () => {
      flushSync(() => setDark(next)) // dibujar YA el tema nuevo, para que la "foto" lo incluya
      localStorage.setItem(THEME_KEY, next ? 'dark' : 'light')
    }
    // Sin View Transitions (Firefox viejo) o con movimiento reducido: cambio instantáneo.
    if (!('startViewTransition' in document) || reducedMotion()) return apply()

    // El círculo nace en el centro del botón y crece hasta cubrir la esquina más lejana.
    const box = event.currentTarget.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const transition = document.startViewTransition(apply)
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 600, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::view-transition-new(root)' },
      )
    })
  }
  return { dark, toggle }
}

/* ---------- Aparecer al bajar ---------- */
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  // Si el navegador no tiene IntersectionObserver, se muestra todo de entrada.
  const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!el || shown) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          observer.disconnect() // aparece una sola vez
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [shown])
  return (
    <div ref={ref} data-shown={shown} className={`reveal ${className}`} style={cssVar('--d', `${delay}ms`)}>
      {children}
    </div>
  )
}

function Heading({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`font-display text-[2rem] leading-[1.08] font-extrabold tracking-[-0.025em] text-balance text-brand-900 sm:text-[2.75rem] dark:text-white ${className}`}>
      {children}
    </h2>
  )
}

/* ---------- Portada ---------- */
function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-10 pb-16 sm:pt-16 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.15fr_0.85fr] lg:py-16">
        <div className="space-y-7">
          <h1 className="landing-enter font-display text-[2.6rem] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance text-brand-900 sm:text-6xl lg:text-[4.25rem] dark:text-white">
            ¿Llanta pinchada o batería descargada?{' '}
            <span className="block text-action-600 dark:text-action-500">Un mecánico va a donde estás.</span>
          </h1>
          <p className="landing-enter max-w-xl text-lg leading-relaxed text-pretty text-slate-600 dark:text-slate-300" style={cssVar('--d', '90ms')}>
            MecaniApp conecta a conductores varados en Santa Cruz de la Sierra con mecánicos verificados que
            están cerca, para cambiar o reparar una llanta y para auxiliar o cambiar una batería.
          </p>
          <div className="landing-enter flex flex-col gap-3 sm:flex-row" style={cssVar('--d', '180ms')}>
            <Link to="/registro" className={btnPrimary}>Pedir auxilio</Link>
            <Link to="/registro?rol=mecanico" className={btnOutline}>Soy mecánico</Link>
          </div>
          <ul className="landing-enter flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600 dark:text-slate-300" style={cssVar('--d', '270ms')}>
            {['Gratis', 'Sin descargar de una tienda', 'Se instala en tu celular'].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check size={16} strokeWidth={2.5} className="text-ok-500" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="landing-enter relative" style={cssVar('--d', '200ms')}>
          {/* Radar: el aviso sale hacia los mecánicos cercanos */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
            {[0, 1200, 2400].map((d) => (
              <span
                key={d}
                className="radar-ring absolute h-[360px] w-[360px] rounded-full border-2 border-action-500/40 sm:h-[420px] sm:w-[420px]"
                style={cssVar('--d', `${d}ms`)}
              />
            ))}
          </div>
          <div className="relative">
            <PhoneDemo />
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- Servicios (tarjetas con brillo y detalle desplegable) ---------- */
function ServiceCard({ service, index }: { service: Service; index: number }) {
  const { Icon, name, tagline, text, items, status } = service
  const [open, setOpen] = useState(false)
  const ready = status === 'ready'
  const listId = `incluye-${index}`

  // El brillo sigue al cursor: se guarda su posición en variables CSS de la tarjeta.
  const followPointer = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
    e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
  }

  return (
    <article
      onPointerMove={followPointer}
      className="group relative h-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 transition-[transform,box-shadow,border-color] duration-300 ease-[var(--ease-out-strong)] hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_18px_40px_-24px_rgb(15_59_76/0.45)] sm:p-7 dark:border-white/10 dark:bg-night-800 dark:hover:border-white/20 dark:hover:shadow-[0_18px_40px_-20px_rgb(0_0_0/0.7)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(420px circle at var(--x, 50%) var(--y, 0px), rgb(249 115 22 / 0.10), transparent 45%)' }}
      />

      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-4">
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 ease-[var(--ease-out-strong)] group-hover:scale-105 ${ready ? 'bg-action-500/12 text-action-600 dark:text-action-500' : 'bg-slate-100 text-brand-500 dark:bg-white/8 dark:text-brand-100'}`}>
            <Icon size={28} strokeWidth={1.9} />
          </span>
          <span className={`rounded-full border px-3 py-1 text-xs font-bold tracking-wide uppercase ${ready ? 'border-ok-500/30 bg-ok-500/10 text-green-700 dark:text-green-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>
            {ready ? 'Disponible' : 'Próximamente'}
          </span>
        </div>

        <div>
          <h3 className="font-display text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em] text-brand-900 dark:text-white">{name}</h3>
          <p className={`font-semibold ${ready ? 'text-action-700 dark:text-action-500' : 'text-brand-500 dark:text-brand-100/80'}`}>{tagline}</p>
        </div>

        <p className="leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>

        {/* Detalle desplegable: la fila de la grilla pasa de 0fr a 1fr (se anima la altura) */}
        <div className={`grid transition-[grid-template-rows] duration-400 ease-[var(--ease-out-strong)] ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <ul id={listId} className="space-y-2.5 overflow-hidden">
            {items.map((item, i) => (
              <li
                key={item}
                className={`flex gap-2.5 text-slate-700 transition-[opacity,transform] duration-300 dark:text-slate-200 ${open ? 'translate-y-0 opacity-100' : '-translate-y-1 opacity-0'}`}
                style={{ transitionDelay: open ? `${120 + i * 60}ms` : '0ms' }}
              >
                <Check size={20} strokeWidth={2.5} className={`mt-0.5 shrink-0 ${ready ? 'text-ok-500' : 'text-amber-500'}`} /> {item}
              </li>
            ))}
            <li aria-hidden="true" className="h-1" />
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((o) => !o)}
            className="press inline-flex items-center gap-1.5 rounded-lg py-1 font-semibold text-brand-700 hover:text-brand-900 dark:text-brand-100 dark:hover:text-white"
          >
            <ChevronDown size={18} className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
            {open ? 'Ocultar' : 'Qué incluye'}
          </button>
          {ready ? (
            <Link to="/registro" className="press rounded-xl bg-action-600 px-4 py-2 text-sm font-bold text-white hover:bg-action-700">
              Pedir este servicio
            </Link>
          ) : (
            <span className="text-sm text-slate-500 dark:text-slate-400">Aún no se puede pedir</span>
          )}
        </div>
      </div>
    </article>
  )
}

function Services() {
  return (
    <section className="border-y border-slate-200 bg-white dark:border-white/10 dark:bg-night-900">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-24">
        <Reveal className="max-w-2xl space-y-3">
          <Heading>Servicios</Heading>
          <p className="text-lg text-slate-600 dark:text-slate-300">
            Hoy atendemos llanta y batería, las dos averías que más dejan a la gente varada en la calle. Pronto
            sumaremos cerrajería móvil y asistencia mecánica.
          </p>
        </Reveal>
        <div className="mt-8 grid items-start gap-5 sm:mt-12 md:grid-cols-2">
          {services.map((s, i) => (
            <Reveal key={s.name} delay={(i % 2) * 90} className="h-full">
              <ServiceCard service={s} index={i} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Cómo funciona (selector cliente / mecánico) ---------- */
function HowItWorks() {
  const [tab, setTab] = useState<'cliente' | 'mecanico'>('cliente')
  const isClient = tab === 'cliente'
  const steps = isClient ? clientSteps : mechanicSteps
  const tabs = [
    { id: 'cliente', label: 'Necesito ayuda' },
    { id: 'mecanico', label: 'Soy mecánico' },
  ] as const

  return (
    <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-12 sm:py-24">
      <Reveal className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="space-y-6">
          <Heading>Cómo funciona</Heading>

          {/* Selector: la pastilla blanca se desliza al lado elegido */}
          <div role="tablist" aria-label="Elige tu caso" className="relative grid w-full max-w-sm grid-cols-2 rounded-2xl bg-slate-200/70 p-1 dark:bg-white/10">
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow-sm transition-transform duration-300 ease-[var(--ease-out-strong)] dark:bg-night-800"
              style={{ transform: isClient ? 'translateX(0)' : 'translateX(100%)' }}
            />
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={tab === id}
                aria-controls="pasos"
                onClick={() => setTab(id)}
                className={`press relative z-10 rounded-xl py-2.5 text-[15px] font-semibold ${tab === id ? 'text-brand-900 dark:text-white' : 'text-slate-600 hover:text-brand-900 dark:text-slate-300 dark:hover:text-white'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div key={tab} className="landing-swap space-y-5">
            <p className="text-lg text-slate-600 dark:text-slate-300">
              {isClient ? 'Pide auxilio en menos de un minuto.' : 'Recibe clientes cerca de ti, sin pagar publicidad.'}
            </p>
            {!isClient && (
              <p className="text-slate-600 dark:text-slate-300" style={cssVar('--i', 1)}>
                Te sirve si tienes moto y herramientas portátiles: gata, llave cruz, compresor, kit de tarugos o
                arrancador de batería.
              </p>
            )}
            <Link to={isClient ? '/registro' : '/registro?rol=mecanico'} className={isClient ? btnPrimary : btnBrand} style={cssVar('--i', 2)}>
              {isClient ? 'Crear mi cuenta de cliente' : 'Registrarme como mecánico'}
            </Link>
          </div>
        </div>

        {/* Línea de tiempo: el número sí importa, es el orden de los pasos */}
        <ol id="pasos" role="tabpanel" aria-labelledby={`tab-${tab}`} key={tab} className="landing-swap relative">
          {steps.map(({ Icon, title, text }, i) => (
            <li key={title} className="relative flex gap-5 pb-9 last:pb-0" style={cssVar('--i', i)}>
              {i < steps.length - 1 && (
                <span aria-hidden="true" className="step-line absolute top-12 bottom-1 left-[23px] w-0.5 rounded bg-action-500/40" style={cssVar('--i', i)} />
              )}
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 font-display text-lg font-extrabold text-white dark:bg-action-600">
                {i + 1}
              </span>
              <div className="space-y-1.5 pt-1">
                <p className="flex items-center gap-2 text-xl font-bold text-brand-900 dark:text-white">
                  <Icon size={20} className="text-action-600 dark:text-action-500" /> {title}
                </p>
                <p className="max-w-[52ch] leading-relaxed text-slate-600 dark:text-slate-300">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
    </section>
  )
}

/* ---------- Seguridad (franja oscura) ---------- */
function Safety() {
  const items = [
    { Icon: ShieldCheck, title: 'Mecánicos verificados', text: 'Nadie recibe solicitudes hasta que el administrador revisa su perfil.' },
    { Icon: UserCheck, title: 'Tus datos, protegidos', text: 'Tu nombre y celular solo los ve el mecánico que acepta tu solicitud.' },
    { Icon: Star, title: 'Calificaciones reales', text: 'Cada servicio terminado se califica; el promedio lo calcula el sistema.' },
  ]
  return (
    <section className="bg-brand-900 text-white dark:border-y dark:border-white/10 dark:bg-night-900">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-24">
        <Reveal>
          <Heading className="text-white">Pensado para tu seguridad</Heading>
        </Reveal>
        <ul className="mt-8 grid gap-10 sm:mt-12 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-white/15">
          {items.map(({ Icon, title, text }, i) => (
            <li key={title} className={`${i > 0 ? 'sm:pl-8' : ''} ${i < 2 ? 'sm:pr-8' : ''}`}>
              <Reveal delay={i * 110} className="space-y-3">
                <Icon size={32} strokeWidth={1.75} className="text-action-500" />
                <p className="text-xl font-bold">{title}</p>
                <p className="leading-relaxed text-brand-100/85">{text}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------- Instalar ---------- */
function Install() {
  return (
    <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-night-950">
      <div className="mx-auto max-w-6xl px-5 py-12 sm:py-24">
        <Reveal className="max-w-2xl space-y-3">
          <Heading>Instálala en tu celular</Heading>
          <p className="text-lg text-slate-600 dark:text-slate-300">Queda con su ícono, como cualquier aplicación.</p>
        </Reveal>
        <div className="mt-8 grid gap-10 sm:mt-12 md:grid-cols-2 md:gap-0 md:divide-x md:divide-slate-200 dark:md:divide-white/10">
          <Reveal className="space-y-3 md:pr-12">
            <p className="text-xl font-bold text-brand-900 dark:text-white">Android (Chrome)</p>
            <p className="flex flex-wrap items-center gap-1.5 text-lg text-slate-700 dark:text-slate-200">
              Abre esta página → menú <EllipsisVertical size={20} aria-label="de tres puntos" className="text-brand-700 dark:text-brand-100" /> →{' '}
              <strong>Instalar aplicación</strong>
            </p>
            <p className="text-slate-600 dark:text-slate-300">Recomendado para los mecánicos: así reciben los avisos con la app cerrada.</p>
          </Reveal>
          <Reveal delay={110} className="space-y-3 md:pl-12">
            <p className="text-xl font-bold text-brand-900 dark:text-white">iPhone (Safari)</p>
            <p className="flex flex-wrap items-center gap-1.5 text-lg text-slate-700 dark:text-slate-200">
              Abre esta página → botón Compartir <Share size={19} aria-hidden="true" className="text-brand-700 dark:text-brand-100" /> →{' '}
              <strong>Agregar a inicio</strong>
            </p>
            <p className="text-slate-600 dark:text-slate-300">Los avisos funcionan desde iOS 16.4 abriendo la app desde ese ícono.</p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ---------- Preguntas frecuentes ---------- */
function Faq() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-12 sm:py-24">
      <Reveal className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="space-y-4">
          <Heading>Preguntas frecuentes</Heading>
          <p className="text-slate-600 dark:text-slate-300">
            ¿Otra duda? Escríbenos a{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand-700 underline underline-offset-4 dark:text-white">{SUPPORT_EMAIL}</a>
          </p>
        </div>
        <div className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-white/10 dark:border-white/10">
          {faqs.map(({ q, a }) => (
            <details key={q} className="faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-bold text-brand-900 transition-colors hover:text-action-700 dark:text-white dark:hover:text-action-500">
                {q}
                <ChevronDown size={22} className="shrink-0 text-action-600 transition-transform duration-300 group-open:rotate-180 dark:text-action-500" />
              </summary>
              <p className="max-w-[60ch] pb-5 leading-relaxed text-slate-600 dark:text-slate-300">{a}</p>
            </details>
          ))}
        </div>
      </Reveal>
    </section>
  )
}

export default function LandingPage() {
  const { dark, toggle } = useTheme()

  return (
    <div className={dark ? 'dark' : ''} style={{ colorScheme: dark ? 'dark' : 'light' }}>
      <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-night-950 dark:text-slate-200">
        {/* Barra superior (respeta el notch del iPhone con safe-area) */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50 pt-[env(safe-area-inset-top)] dark:border-white/10 dark:bg-night-950">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
            <span className="flex items-center gap-2.5 font-display text-xl font-extrabold text-brand-900 dark:text-white">
              <img src="/icons/icon-192.png" alt="" className="h-8 w-8 rounded-lg" /> MecaniApp
            </span>
            <nav className="flex items-center gap-2">
              <Link to="/registro?rol=mecanico" className="hidden rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:text-brand-900 sm:block dark:text-slate-300 dark:hover:text-white">
                Soy mecánico
              </Link>
              <button
                type="button"
                onClick={toggle}
                aria-label={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                title={dark ? 'Modo claro' : 'Modo oscuro'}
                className="press relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-slate-300 bg-white text-brand-900 hover:border-brand-700 dark:border-white/15 dark:bg-night-800 dark:text-white dark:hover:border-white/40"
              >
                {/* El sol y la luna giran y se cruzan al cambiar */}
                <Sun size={19} className={`absolute transition-all duration-500 ease-[var(--ease-out-strong)] ${dark ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'}`} />
                <Moon size={18} className={`absolute transition-all duration-500 ease-[var(--ease-out-strong)] ${dark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'}`} />
              </button>
              <Link to="/login" className="press rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:border-brand-700 dark:border-white/15 dark:bg-night-800 dark:text-white dark:hover:border-white/40">
                Iniciar sesión
              </Link>
            </nav>
          </div>
        </header>

        <main>
          <Hero />
          <Services />
          <HowItWorks />
          <Safety />
          <Install />
          <Faq />

          {/* Cierre: la acción principal otra vez, al final del recorrido */}
          <section className="bg-brand-700 text-white dark:bg-night-800">
            <Reveal className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 py-14 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-display text-3xl font-extrabold tracking-[-0.02em] text-balance sm:text-4xl">
                ¿Te quedaste varado? Pide auxilio.
              </p>
              <Link to="/registro" className={`${btnPrimary} shrink-0`}>Pedir auxilio</Link>
            </Reveal>
          </section>
        </main>

        {/* Pie */}
        <footer className="bg-brand-900 pb-[env(safe-area-inset-bottom)] text-brand-100/80 dark:bg-black/40">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 py-10 text-sm sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-display text-lg font-extrabold text-white">MecaniApp</p>
              <p>Proyecto de grado · Licenciatura en Innovación e Inteligencia Artificial · Unicen, Santa Cruz de la Sierra, Bolivia.</p>
            </div>
            <div className="space-y-2 sm:text-right">
              <p>Contacto: <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-white underline underline-offset-4">{SUPPORT_EMAIL}</a></p>
              <p className="flex flex-wrap gap-x-4 gap-y-1 sm:justify-end">
                <Link to="/privacidad" className="underline underline-offset-4 hover:text-white">Política de privacidad</Link>
                <Link to="/terminos" className="underline underline-offset-4 hover:text-white">Términos de uso</Link>
                <Link to="/login" className="underline underline-offset-4 hover:text-white">Iniciar sesión</Link>
              </p>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
