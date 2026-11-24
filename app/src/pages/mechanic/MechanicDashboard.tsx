import { Link } from 'react-router-dom'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { MECHANIC_SEARCH_RADIUS_KM } from '../../data/mockData'
import { calculateDistanceKm } from '../../utils/distance'

export default function MechanicDashboard() {
  const { requests, rejectedIds, mechanicAvailable, setMechanicAvailable, mechanicRating, serviceCategories, currentMechanic } = useApp()
  const { profile } = useAuth()
  const me = currentMechanic

  // Trabajos de este mecánico
  const myJobs = requests.filter((r) => r.mechanicId === me.id)
  const activeJob = myJobs.find((r) => r.status !== 'completed' && r.status !== 'cancelled')
  const completedJobs = myJobs.filter((r) => r.status === 'completed')
  const income = completedJobs.reduce((total, r) => total + r.estimatedPrice, 0)
  const { average: averageScore } = mechanicRating(me.id)
  const average = averageScore !== null ? averageScore.toFixed(1) : '—'

  // Regla de negocio: una solicitud es visible si está buscando mecánico Y el mecánico
  // está verificado Y tiene esa especialidad Y no la rechazó Y está a <= 10 km.
  const nearby = requests
    .map((request) => ({
      request,
      km: calculateDistanceKm(me.lat, me.lng, request.lat, request.lng),
    }))
    .filter(
      ({ request, km }) =>
        request.status === 'searching' &&
        me.isVerified &&
        me.specialties.includes(request.categoryId) &&
        !rejectedIds.includes(request.id) &&
        km <= MECHANIC_SEARCH_RADIUS_KM,
    )
    .sort((a, b) => a.km - b.km)

  return (
    <>
      <section className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-sm">
        <div>
          <p className="text-lg font-bold text-brand-700">Hola, {profile?.fullName}</p>
          <p className={`text-sm font-semibold ${mechanicAvailable ? 'text-ok-500' : 'text-slate-500'}`}>
            {mechanicAvailable ? 'Disponible: recibes solicitudes' : 'No disponible'}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={mechanicAvailable}
          aria-label="Cambiar disponibilidad"
          onClick={() => setMechanicAvailable(!mechanicAvailable)}
          className={`relative h-9 w-16 rounded-full transition ${mechanicAvailable ? 'bg-ok-500' : 'bg-slate-300'}`}
        >
          <span
            className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all ${
              mechanicAvailable ? 'left-8' : 'left-1'
            }`}
          />
        </button>
      </section>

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
        <h2 className="text-lg font-bold">Solicitudes cercanas</h2>
        {!mechanicAvailable ? (
          <p className="text-sm text-slate-500">Activa "Disponible" para ver solicitudes.</p>
        ) : activeJob ? (
          <p className="text-sm text-slate-500">Termina tu trabajo en curso para recibir otras.</p>
        ) : nearby.length === 0 ? (
          <p className="text-sm text-slate-500">
            No hay solicitudes por ahora. Solo se muestran las de {MECHANIC_SEARCH_RADIUS_KM} km o menos
            de tu ubicación (en la demo: Plaza 24 de Septiembre).
          </p>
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
