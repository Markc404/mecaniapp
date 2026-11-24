// Perfil del MECÁNICO, desde Supabase: verificación, especialidades, promedio (calculado en la
// base con get_mechanic_rating) y los comentarios de sus clientes.
import { BadgeCheck, Clock } from 'lucide-react'
import RatingStars from '../../components/RatingStars'
import ReviewList from '../../components/ReviewList'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchMechanicStatus } from '../../services/mechanicDetails'
import { fetchAssignedMechanic } from '../../services/mechanics'
import { fetchMechanicReviews } from '../../services/requests'

export default function MechanicProfile() {
  const { profile } = useAuth()
  const { serviceCategories } = useApp()
  const meId = profile?.id ?? ''

  const statusQuery = useAsyncData(() => fetchMechanicStatus(meId), [meId])
  const ratingQuery = useAsyncData(() => fetchAssignedMechanic(meId), [meId])
  const reviewsQuery = useAsyncData(() => fetchMechanicReviews(meId), [meId])

  if (statusQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = statusQuery.error ?? ratingQuery.error ?? reviewsQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>
  const status = statusQuery.data
  const average = ratingQuery.data?.ratingAverage ?? null

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mi perfil</h1>
      <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
        <p className="text-lg font-bold">{profile?.fullName}</p>
        <p className={`flex items-center gap-2 font-semibold ${status?.isVerified ? 'text-ok-500' : 'text-amber-600'}`}>
          {status?.isVerified ? <BadgeCheck size={20} /> : <Clock size={20} />}
          {status?.isVerified ? 'Verificado' : 'Verificación pendiente'}
        </p>
        <p>
          <strong>Especialidades:</strong>{' '}
          {status?.specialties.map((s) => serviceCategories.find((c) => c.id === s)?.name).join(', ') || '—'}
        </p>
        <p className="text-sm text-slate-500">
          Si el administrador retira tu verificación, dejas de recibir solicitudes.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Mis calificaciones</h2>
        {average !== null && (
          <div className="flex items-center gap-3">
            <p className="text-3xl font-extrabold text-brand-700">{average.toFixed(1)}</p>
            <div>
              <RatingStars value={Math.round(average)} size={20} />
              <p className="text-xs text-slate-500">{ratingQuery.data?.ratingCount} calificación(es)</p>
            </div>
          </div>
        )}
        {reviewsQuery.loading ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : (
          <ReviewList reviews={reviewsQuery.data ?? []} />
        )}
      </section>
    </>
  )
}
