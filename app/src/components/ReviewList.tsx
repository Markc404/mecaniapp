import { useApp } from '../context/AppContext'
import type { Rating } from '../types'
import RatingStars from './RatingStars'

interface ReviewListProps {
  reviews: Rating[]
  showService?: boolean // el administrador ve a qué servicio corresponde cada calificación
}

export default function ReviewList({ reviews, showService = false }: ReviewListProps) {
  const { requests, serviceCategories } = useApp()

  if (reviews.length === 0) {
    return <p className="text-sm text-slate-500">Todavía no hay calificaciones.</p>
  }

  return (
    <ul className="space-y-3">
      {reviews.map((review) => {
        const request = requests.find((r) => r.id === review.requestId)
        const service = serviceCategories.find((c) => c.id === request?.categoryId)?.name
        return (
          <li
            key={review.requestId}
            className={`rounded-2xl border p-3 ${review.score <= 2 ? 'border-red-300 bg-red-50' : 'border-slate-200 bg-white'}`}
          >
            <RatingStars value={review.score} size={18} />
            {showService && service && <p className="mt-1 text-xs text-slate-500">{service}</p>}
            <p className="mt-1 text-sm text-slate-700">{review.comment || 'Sin comentario'}</p>
          </li>
        )
      })}
    </ul>
  )
}
