// Lista de calificaciones (estrellas + comentario). Las de 1 o 2 estrellas se resaltan en rojo.
import { useApp } from '../context/AppContext'
import type { CategoryId, Rating } from '../types'
import RatingStars from './RatingStars'

// Una calificación; si trae la categoría, se puede mostrar a qué servicio corresponde.
export type Review = Rating & { categoryId?: CategoryId }

interface ReviewListProps {
  reviews: Review[]
  showService?: boolean // el administrador ve a qué servicio corresponde cada calificación
}

export default function ReviewList({ reviews, showService = false }: ReviewListProps) {
  const { serviceCategories } = useApp()

  if (reviews.length === 0) {
    return <p className="text-sm text-slate-500">Todavía no hay calificaciones.</p>
  }

  return (
    <ul className="space-y-3">
      {reviews.map((review) => {
        const service = serviceCategories.find((c) => c.id === review.categoryId)?.name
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
