// Promedio de un grupo de calificaciones. Se CALCULA cada vez a partir de las calificaciones
// reales (igual que get_mechanic_rating en la base); nunca se guarda un promedio.
import type { Rating } from '../types'

export function ratingSummary(reviews: Rating[]): { average: number | null; count: number } {
  if (reviews.length === 0) return { average: null, count: 0 } // sin calificaciones: no hay promedio
  const total = reviews.reduce((sum, r) => sum + r.score, 0)
  return { average: total / reviews.length, count: reviews.length }
}
