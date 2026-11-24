// Calificaciones de todos los mecánicos (ADMINISTRADOR), desde Supabase.
// Sirve para control de calidad: las de 1 o 2 estrellas se marcan en rojo.
import ReviewList from '../../components/ReviewList'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchAllMechanics, fetchAllReviews } from '../../services/admin'
import { ratingSummary } from '../../utils/ratings'

export default function AdminReviews() {
  const mechanicsQuery = useAsyncData(fetchAllMechanics, [])
  const reviewsQuery = useAsyncData(fetchAllReviews, [])

  if (mechanicsQuery.loading || reviewsQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = mechanicsQuery.error ?? reviewsQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  const mechanics = mechanicsQuery.data ?? []
  const reviews = reviewsQuery.data ?? []

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Calificaciones</h1>
      <p className="text-sm text-slate-600">
        Lo que opinan los clientes de cada mecánico. Las calificaciones de 1 o 2 estrellas se marcan en rojo
        para revisarlas.
      </p>
      {mechanics.length === 0 && <p className="text-sm text-slate-500">Todavía no hay mecánicos registrados.</p>}

      {mechanics.map((mechanic) => {
        const mine = reviews.filter((r) => r.mechanicId === mechanic.id)
        const { average, count } = ratingSummary(mine)
        return (
          <section key={mechanic.id} className="space-y-3 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="font-bold text-brand-700">{mechanic.fullName}</h2>
              <p className="text-sm text-slate-500">
                {average !== null ? `Promedio ${average.toFixed(1)} (${count})` : 'Sin calificaciones'}
              </p>
            </div>
            <ReviewList reviews={mine} showService />
          </section>
        )
      })}
    </>
  )
}
