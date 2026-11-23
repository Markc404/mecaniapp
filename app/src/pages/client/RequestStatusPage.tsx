import { CheckCircle2, Circle, MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import RatingStars from '../../components/RatingStars'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import type { Rating, RequestStatus } from '../../types'

// Orden normal de una solicitud (el estado "cancelado" queda fuera del flujo).
const flow: RequestStatus[] = ['searching', 'assigned', 'on_the_way', 'arrived', 'in_service', 'completed']
const flowLabels: Record<RequestStatus, string> = {
  searching: 'Buscando mecánico',
  assigned: 'Mecánico asignado',
  on_the_way: 'Mecánico en camino',
  arrived: 'Mecánico llegó',
  in_service: 'En servicio',
  completed: 'Completado',
  cancelled: 'Cancelado',
}

export default function RequestStatusPage() {
  const { id } = useParams()
  const { requests, updateRequestStatus, ratings, addRating, serviceCategories, mechanicsList, mechanicRating } = useApp()
  const [score, setScore] = useState(0)
  const [comment, setComment] = useState('')

  const request = requests.find((r) => r.id === id)

  if (!request) {
    return (
      <div className="space-y-3">
        <p>No encontramos esa solicitud (se pierden al recargar la página en esta fase).</p>
        <Link to="/cliente" className="font-semibold text-action-600">Volver al inicio</Link>
      </div>
    )
  }

  const category = serviceCategories.find((c) => c.id === request.categoryId)
  const currentIndex = flow.indexOf(request.status) // -1 si está cancelada
  const nextStatus = currentIndex >= 0 ? flow[currentIndex + 1] : undefined
  const canCancel = request.status === 'searching' || request.status === 'assigned'
  const existingRating = ratings.find((rt) => rt.requestId === request.id)

  // Mecánico real asignado; si el estado se simuló, usamos uno de ejemplo.
  const assignedMechanic = mechanicsList.find((m) => m.id === request.mechanicId)
  const isDemoMechanic = !assignedMechanic
  const mechanic = assignedMechanic ?? (currentIndex > 0 ? mechanicsList[0] : null)

  const submitRating = () => {
    if (score === 0) return
    const rating: Rating = { requestId: request.id, score: score as Rating['score'], comment: comment.trim() }
    addRating(rating)
  }

  return (
    <>
      <section className="space-y-2">
        <h1 className="text-2xl font-extrabold text-brand-700">{category?.name}</h1>
        <StatusBadge status={request.status} />
        <p className="text-slate-600">Tarifa sugerida: Bs {request.estimatedPrice} (demo)</p>
      </section>

      <ol className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
        {flow.map((status, index) => {
          const done = index <= currentIndex
          return (
            <li key={status} className={`flex items-center gap-3 ${done ? 'text-brand-700' : 'text-slate-400'}`}>
              {done ? <CheckCircle2 className="text-ok-500" size={22} /> : <Circle size={22} />}
              <span className={index === currentIndex ? 'font-bold' : ''}>{flowLabels[status]}</span>
            </li>
          )
        })}
      </ol>

      {mechanic && request.status !== 'cancelled' && (
        <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          {isDemoMechanic && (
            <p className="text-xs font-semibold uppercase text-amber-700">Mecánico de ejemplo (demo)</p>
          )}
          <p className="text-lg font-bold text-brand-700">{mechanic.fullName}</p>
          <p className="text-sm text-slate-500">
            Calificación {(mechanicRating(mechanic.id).average ?? mechanic.rating).toFixed(1)} · {mechanic.completedServices} servicios · Verificado
          </p>
          <div className="grid grid-cols-2 gap-3">
            <a href={`tel:${mechanic.phone}`}
              className="flex items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3 font-semibold text-white">
              <Phone size={20} /> Llamar
            </a>
            <a href={`https://wa.me/${mechanic.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-ok-500 py-3 font-semibold text-white">
              <MessageCircle size={20} /> WhatsApp
            </a>
          </div>
        </section>
      )}

      {canCancel && (
        <Button variant="danger" fullWidth onClick={() => updateRequestStatus(request.id, 'cancelled')}>
          Cancelar solicitud
        </Button>
      )}

      {request.status === 'completed' && (
        <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          {existingRating ? (
            <>
              <p className="font-bold text-brand-700">Gracias por calificar</p>
              <RatingStars value={existingRating.score} />
              {existingRating.comment && <p className="text-sm text-slate-600">{existingRating.comment}</p>}
            </>
          ) : (
            <>
              <p className="font-bold text-brand-700">¿Cómo fue el servicio?</p>
              <RatingStars value={score} onChange={setScore} />
              <textarea
                className="h-24 w-full rounded-2xl border border-slate-300 p-3"
                placeholder="Comentario (opcional)"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <Button fullWidth disabled={score === 0} onClick={submitRating}>Enviar calificación</Button>
            </>
          )}
        </section>
      )}

      {nextStatus && (
        <div className="rounded-2xl border-2 border-dashed border-amber-400 p-4">
          <p className="mb-2 text-sm text-amber-800">
            SIMULACIÓN (solo demostración): en la app real, el mecánico cambia este estado desde su panel.
            Para probar el flujo real, entra como Mecánico.
          </p>
          <Button variant="secondary" fullWidth onClick={() => updateRequestStatus(request.id, nextStatus)}>
            Simular: {flowLabels[nextStatus]}
          </Button>
        </div>
      )}
    </>
  )
}
