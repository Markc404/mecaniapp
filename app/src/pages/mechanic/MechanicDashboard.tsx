// Panel del MECÁNICO. Todo viene de Supabase:
//   - sus datos (verificado, disponible, ubicación, especialidades): mechanic_details
//   - sus trabajos (en curso y completados) y su calificación promedio
//   - las solicitudes que buscan mecánico. Desde la migración 000700, la BASE aplica la regla de despacho
//     completa: buscando Y verificado Y disponible Y no suspendido Y con la especialidad Y dentro del
//     radio (5 km, configurable por el admin). La pantalla solo calcula los km para mostrarlos y ordenar.
// Tiempo real: cuando llega una solicitud nueva (o cambia una suya), Supabase avisa al instante y la
// lista se vuelve a leer. Respaldo: cada 60 s (por ejemplo, para quitar las que tomó otro mecánico).
import { useState } from 'react'
import { Link } from 'react-router-dom'
import LiveBadge from '../../components/LiveBadge'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import {
  fetchMechanicStatus, fetchSearchRadiusKm, isProfessionalProfileComplete, setAvailability,
} from '../../services/mechanicDetails'
import { fetchAssignedMechanic } from '../../services/mechanics'
import { fetchMechanicJobs, fetchOpenRequests } from '../../services/requests'
import { calculateDistanceKm } from '../../utils/distance'
import { getRejectedIds } from '../../utils/rejectedRequests'
import MechanicLocation from './MechanicLocation'
import PushCard from './PushCard'
import { enablePush } from '../../services/push'
import { unlockAlertSound } from '../../utils/alertSound'

export default function MechanicDashboard() {
  const { profile } = useAuth()
  const { serviceCategories } = useApp()
  const meId = profile?.id ?? ''

  const statusQuery = useAsyncData(() => fetchMechanicStatus(meId), [meId])
  const jobsQuery = useAsyncData(() => fetchMechanicJobs(meId), [meId])
  const openQuery = useAsyncData(fetchOpenRequests, [])
  const ratingQuery = useAsyncData(() => fetchAssignedMechanic(meId), [meId]) // mi propio promedio
  const radiusQuery = useAsyncData(fetchSearchRadiusKm, []) // el mismo radio que aplica la base
  const [rejectedIds] = useState(() => getRejectedIds(meId))
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pushCheck, setPushCheck] = useState(0)

  // Tiempo real: cualquier cambio en una solicitud que yo pueda ver (RLS) -> volver a leer la lista
  // de solicitudes abiertas y mis trabajos. Sin filtro: la base decide qué avisos me llegan.
  const reloadOpen = openQuery.reload
  const reloadJobs = jobsQuery.reload
  const live = useLiveRequests({
    key: 'panel-mecanico',
    enabled: true,
    onChange: () => {
      reloadOpen()
      reloadJobs()
    },
  })

  if (statusQuery.loading || jobsQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const loadError = statusQuery.error ?? jobsQuery.error
  if (loadError) return <p className="font-semibold text-danger-500">{loadError}</p>
  const status = statusQuery.data
  if (!status) return <p className="font-semibold text-danger-500">No encontramos tus datos de mecánico.</p>

  const jobs = jobsQuery.data ?? []
  const activeJob = jobs.find((r) => r.status !== 'completed' && r.status !== 'cancelled')
  const completedJobs = jobs.filter((r) => r.status === 'completed')
  const income = completedJobs.reduce((total, r) => total + r.estimatedPrice, 0)
  const average = ratingQuery.data?.ratingAverage?.toFixed(1) ?? '—'
  const myLocation = status.lat !== null && status.lng !== null ? { lat: status.lat, lng: status.lng } : null

  const radiusKm = radiusQuery.data
  const radiusText = radiusKm !== null ? `${radiusKm} km` : 'tu radio de búsqueda'

  // La base ya entregó solo las solicitudes que cumplen la regla de despacho (incluida la distancia).
  // Aquí solo se calculan los km para mostrarlos, se ordenan de la más cercana a la más lejana y se
  // quitan las que este mecánico tocó "Rechazar".
  const nearby = myLocation
    ? (openQuery.data ?? [])
        .map((request) => ({
          request,
          km: calculateDistanceKm(myLocation.lat, myLocation.lng, request.lat, request.lng),
        }))
        .filter(({ request }) => !rejectedIds.includes(request.id))
        .sort((a, b) => a.km - b.km)
    : []

  const toggleAvailability = async () => {
    setBusy(true)
    setActionError(null)
    try {
      const turningOn = !status.isAvailable
      if (turningOn) {
        // Este toque es un gesto del usuario: se aprovecha para activar el sonido y pedir el permiso
        // de avisos ANTES de cualquier espera (los navegadores solo piden permiso tras un toque).
        unlockAlertSound()
        await enablePush().catch((e: Error) => console.error('No se pudieron activar los avisos:', e))
        setPushCheck((n) => n + 1) // que la tarjeta "Avisos" vuelva a revisar su estado
      }
      await setAvailability(meId, turningOn)
      statusQuery.reload()
      reloadOpen() // al cambiar la disponibilidad, la base muestra u oculta las solicitudes
    } catch (error) {
      setActionError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Mensaje de por qué no se ven solicitudes (en el orden en que se revisan las condiciones).
  let emptyReason: string | null = null
  if (profile?.isSuspended) {
    emptyReason = 'Tu cuenta está suspendida: no recibes solicitudes.'
  } else if (!status.isVerified) {
    emptyReason = 'Tu cuenta todavía no está verificada. El administrador debe revisarla antes de que recibas solicitudes.'
  } else if (!status.isAvailable) {
    emptyReason = 'Activa "Disponible" para ver solicitudes.'
  } else if (!myLocation) {
    emptyReason = 'Marca tu ubicación para ver las solicitudes cercanas.'
  } else if (activeJob) {
    emptyReason = 'Termina tu trabajo en curso para recibir otras.'
  } else if (openQuery.error) {
    emptyReason = openQuery.error
  } else if (nearby.length === 0) {
    emptyReason = `No hay solicitudes por ahora a ${radiusText} o menos de tu ubicación. Te avisaremos aquí apenas llegue una.`
  }

  return (
    <>
      <section className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-sm">
        <div>
          <p className="text-lg font-bold text-brand-700">Hola, {profile?.fullName}</p>
          <p className={`text-sm font-semibold ${status.isAvailable ? 'text-ok-500' : 'text-slate-500'}`}>
            {status.isAvailable ? 'Disponible: recibes solicitudes' : 'No disponible'}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={status.isAvailable}
          aria-label="Cambiar disponibilidad"
          disabled={busy}
          onClick={toggleAvailability}
          className={`relative h-9 w-16 rounded-full transition disabled:opacity-60 ${status.isAvailable ? 'bg-ok-500' : 'bg-slate-300'}`}
        >
          <span
            className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${
              status.isAvailable ? 'left-8' : 'left-1'
            }`}
          />
        </button>
      </section>
      {actionError && <p className="text-sm font-semibold text-danger-500">{actionError}</p>}

      {/* Avisos push: el teléfono suena y vibra con cada solicitud cercana, aunque la app esté cerrada. */}
      <PushCard key={pushCheck} available={status.isAvailable} />

      {!isProfessionalProfileComplete(status) && (
        <Link to="/mecanico/perfil" className="block rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          Completa tu perfil profesional (experiencia y zona) para que el administrador pueda verificarte.
          Toca aquí para completarlo.
        </Link>
      )}

      <MechanicLocation
        mechanicId={meId}
        saved={myLocation}
        radiusKm={radiusKm}
        onSaved={() => {
          statusQuery.reload()
          reloadOpen() // la base decide qué solicitudes están cerca de la NUEVA ubicación
        }}
      />

      <section className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-extrabold text-brand-700">{completedJobs.length}</p>
          <p className="text-xs text-slate-500">Servicios</p>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-extrabold text-brand-700">Bs {income}</p>
          <p className="text-xs text-slate-500">Ingresos est.</p>
        </div>
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <p className="text-2xl font-extrabold text-brand-700">{average}</p>
          <p className="text-xs text-slate-500">Calificación</p>
        </div>
      </section>

      {activeJob && (
        <Link
          to={`/mecanico/solicitud/${activeJob.id}`}
          className="block space-y-2 rounded-3xl border-2 border-action-500 bg-orange-50 p-5"
        >
          <p className="text-sm font-bold uppercase text-action-600">Trabajo en curso</p>
          <p className="text-lg font-bold text-brand-700">
            {serviceCategories.find((c) => c.id === activeJob.categoryId)?.name}
          </p>
          <StatusBadge status={activeJob.status} />
        </Link>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Solicitudes cercanas</h2>
          <LiveBadge live={live} />
        </div>
        {emptyReason ? (
          <p className="text-sm text-slate-500">{emptyReason}</p>
        ) : (
          nearby.map(({ request, km }) => (
            <Link
              key={request.id}
              to={`/mecanico/solicitud/${request.id}`}
              className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm"
            >
              <div>
                <p className="font-bold text-brand-700">
                  {serviceCategories.find((c) => c.id === request.categoryId)?.name}
                </p>
                <p className="text-sm text-slate-500">A {km.toFixed(1)} km de ti</p>
              </div>
              <span className="text-lg font-extrabold text-action-600">Bs {request.estimatedPrice}</span>
            </Link>
          ))
        )}
      </section>
    </>
  )
}
