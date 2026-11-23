import { BadgeCheck, Clock } from 'lucide-react'
import Button from '../../components/Button'
import { useApp } from '../../context/AppContext'

export default function AdminMechanics() {
  const { mechanicsList, toggleMechanicVerified, serviceCategories, requests, mechanicRating } = useApp()

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mecánicos</h1>
      <p className="text-sm text-slate-600">
        Un mecánico sin verificar no recibe solicitudes. Así se controla quién puede ofrecer servicios.
      </p>

      <section className="space-y-3">
        {mechanicsList.map((mechanic) => {
          const jobs = requests.filter((r) => r.mechanicId === mechanic.id && r.status === 'completed').length
          return (
            <article
              key={mechanic.id}
              className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-bold text-brand-700">{mechanic.fullName}</p>
                <p className="text-sm text-slate-500">
                  {mechanic.phone} ·{' '}
                  {mechanic.specialties.map((s) => serviceCategories.find((c) => c.id === s)?.name).join(', ')}
                </p>
                <p className="text-sm text-slate-500">
                  {jobs} servicio(s) en la plataforma · Calificación {mechanicRating(mechanic.id).average?.toFixed(1) ?? '—'}
                </p>
                <p
                  className={`mt-1 flex items-center gap-1 text-sm font-semibold ${
                    mechanic.isVerified ? 'text-ok-500' : 'text-amber-600'
                  }`}
                >
                  {mechanic.isVerified ? <BadgeCheck size={16} /> : <Clock size={16} />}
                  {mechanic.isVerified ? 'Verificado' : 'Pendiente de verificación'}
                </p>
              </div>
              <Button
                variant={mechanic.isVerified ? 'danger' : 'primary'}
                onClick={() => toggleMechanicVerified(mechanic.id)}
              >
                {mechanic.isVerified ? 'Suspender' : 'Aprobar'}
              </Button>
            </article>
          )
        })}
      </section>
    </>
  )
}
