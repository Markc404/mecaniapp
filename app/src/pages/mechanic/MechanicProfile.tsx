import { BadgeCheck, Clock } from 'lucide-react'
import RatingStars from '../../components/RatingStars'
import ReviewList from '../../components/ReviewList'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'

export default function MechanicProfile() {
  const { currentMechanic: me, serviceCategories, mechanicRating, mechanicReviews } = useApp()
  const { profile } = useAuth()
  const { average, count } = mechanicRating(me.id)

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mi perfil</h1>
      <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
        <p className="text-lg font-bold">{profile?.fullName}</p>
        <p className={`flex items-center gap-2 font-semibold ${me.isVerified ? 'text-ok-500' : 'text-amber-600'}`}>
          {me.isVerified ? <BadgeCheck size={20} /> : <Clock size={20} />}
          {me.isVerified ? 'Verificado' : 'Verificación pendiente'}
        </p>
        <p>
          <strong>Especialidades:</strong>{' '}
          {me.specialties.map((s) => serviceCategories.find((c) => c.id === s)?.name).join(', ')}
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
              <p className="text-xs text-slate-500">{count} calificación(es)</p>
            </div>
          </div>
        )}
        <ReviewList reviews={mechanicReviews(me.id)} />
      </section>
    </>
  )
}
