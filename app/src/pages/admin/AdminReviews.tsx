import ReviewList from '../../components/ReviewList'
import { useApp } from '../../context/AppContext'

export default function AdminReviews() {
  const { mechanicsList, mechanicReviews, mechanicRating } = useApp()

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Calificaciones</h1>
      <p className="text-sm text-slate-600">
        Lo que opinan los clientes de cada mecánico. Las calificaciones de 1 o 2 estrellas se marcan en rojo
        para revisarlas.
      </p>

      {mechanicsList.map((mechanic) => {
        const { average, count } = mechanicRating(mechanic.id)
        return (
          <section key={mechanic.id} className="space-y-3 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-bold text-brand-700">{mechanic.fullName}</h2>
              <p className="text-sm text-slate-500">
                {average !== null ? `Promedio ${average.toFixed(1)} (${count})` : 'Sin calificaciones'}
              </p>
            </div>
            <ReviewList reviews={mechanicReviews(mechanic.id)} showService />
          </section>
        )
      })}
    </>
  )
}
