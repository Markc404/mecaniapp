// Estado de una solicitud, visto por el CLIENTE. Todo viene de Supabase:
//   - la solicitud (RLS: solo si es tuya),
//   - el mecánico asignado (nombre, celular y promedio calculado en la base),
//   - la calificación, si ya calificaste.
// Mientras la solicitud está activa, Supabase Realtime avisa AL INSTANTE cada cambio de estado
// (hook useLiveRequests); como respaldo, se vuelve a consultar cada 60 s.
import { CheckCircle2, Circle, MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import LiveBadge from '../../components/LiveBadge'
import RatingStars from '../../components/RatingStars'
import RequestPhoto from '../../components/RequestPhoto'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import { fetchAssignedMechanic, phoneLinks } from '../../services/mechanics'
import { cancelRequest, fetchRating, fetchRequest, rateRequest } from '../../services/requests'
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
  const { id = '' } = useParams()
  const { serviceCategories } = useApp()
  const requestQuery = useAsyncData(() => fetchRequest(id), [id])
  const request = requestQuery.data
  const mechanicId = request?.mechanicId ?? null
  const isFinished = request?.status === 'completed' || request?.status === 'cancelled'

  const mechanicQuery = useAsyncData(
    () => (mechanicId ? fetchAssignedMechanic(mechanicId) : Promise.resolve(null)),
    [mechanicId],
  )
  const ratingQuery = useAsyncData(
    () => (request?.status === 'completed' ? fetchRating(id) : Promise.resolve(null)),
    [id, request?.status],
  )

  const [score, setScore] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Tiempo real: escuchar SOLO esta solicitud mientras siga activa. Al terminar, se deja de escuchar.
  const live = useLiveRequests({
    key: 'estado-cliente',
    filter: `id=eq.${id}`,
    enabled: request !== null && !isFinished,
    onChange: requestQuery.reload,
  })

  if (requestQuery.loading) return <p className="text-slate-500">Cargando…</p>
  if (requestQuery.error) return <p className="font-semibold text-danger-500">{requestQuery.error}</p>
  if (!request) {
    return (
      <div className="space-y-3">
        <p>No encontramos esa solicitud.</p>
        <Link to="/cliente" className="font-semibold text-action-600">Volver al inicio</Link>
      </div>
    )
  }

  const category = serviceCategories.find((c) => c.id === request.categoryId)
  const currentIndex = flow.indexOf(request.status) // -1 si está cancelada
  // La base solo deja cancelar mientras se busca mecánico o recién asignado.
  const canCancel = request.status === 'searching' || request.status === 'assigned'
  const mechanic = mechanicQuery.data
  const existingRating = ratingQuery.data

  const runAction = async (action: () => Promise<void>, after: () => void) => {
    setBusy(true)
    setActionError(null)
    try {
      await action()
      after()
    } catch (error) {
      setActionError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleCancel = () => {
    if (!window.confirm('¿Seguro que quieres cancelar la solicitud?')) return
    runAction(() => cancelRequest(request.id), requestQuery.reload)
  }

  const submitRating = () => {
    if (score === 0) return
    const rating: Rating = { requestId: request.id, score: score as Rating['score'], comment: comment.trim() }
    runAction(() => rateRequest(rating), ratingQuery.reload)
  }

  return (
    <>
      <section className="space-y-2">
        <h1 className="text-2xl font-extrabold text-brand-700">{category?.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={request.status} />
          {!isFinished && <LiveBadge live={live} />}
        </div>
        {/* El precio lo fijó el servidor al crear la solicitud (trigger prepare_new_request). */}
        <p className="text-slate-600">Tarifa sugerida: Bs {request.estimatedPrice}</p>
      </section>

      {/* La foto que enviaste (la ve también el mecánico que atiende la solicitud). */}
      {request.photoPath && <RequestPhoto path={request.photoPath} />}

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

      {request.status === 'searching' && (
        <p className="rounded-2xl bg-brand-100 p-4 text-sm text-brand-700">
          Estamos avisando a los mecánicos verificados y disponibles cerca de ti. Cuando uno acepte,
          lo verás aquí al instante.
        </p>
      )}

      {mechanic && request.status !== 'cancelled' && (
        <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-lg font-bold text-brand-700">{mechanic.fullName}</p>
          <p className="text-sm text-slate-500">
            {mechanic.ratingAverage !== null
              ? `Calificación ${mechanic.ratingAverage.toFixed(1)} (${mechanic.ratingCount})`
              : 'Todavía sin calificaciones'}{' '}
            · Verificado
          </p>
          <div className="grid grid-cols-2 gap-3">
            <a href={phoneLinks(mechanic.phone).call}
              className="flex items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3 font-semibold text-white">
              <Phone size={20} /> Llamar
            </a>
            <a href={phoneLinks(mechanic.phone).whatsapp} target="_blank" rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-ok-500 py-3 font-semibold text-white">
              <MessageCircle size={20} /> WhatsApp
            </a>
          </div>
        </section>
      )}

      {actionError && <p className="text-sm font-semibold text-danger-500">{actionError}</p>}

      {canCancel && (
        <Button variant="danger" fullWidth disabled={busy} onClick={handleCancel}>
          Cancelar solicitud
        </Button>
      )}

      {request.status === 'completed' && !ratingQuery.loading && (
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
              <Button fullWidth disabled={score === 0 || busy} onClick={submitRating}>Enviar calificación</Button>
            </>
          )}
        </section>
      )}
    </>
  )
}
