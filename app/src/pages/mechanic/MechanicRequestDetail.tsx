// Detalle de una solicitud, visto por el MECÁNICO. Todo viene de Supabase.
//   - Si está buscando mecánico: puede Aceptar (función accept_request) o Rechazar (solo la oculta).
//   - Si es suya: ve al cliente (nombre y celular), abre Google Maps y avanza el estado
//     (función advance_request, que solo permite el orden correcto).
// Si la base no la devuelve, es porque otro mecánico la tomó o el cliente la canceló (RLS la oculta).
// Tiempo real: si el cliente cancela, el mecánico lo ve al instante (hook useLiveRequests).
import { MessageCircle, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import LiveBadge from '../../components/LiveBadge'
import LocationMap from '../../components/LocationMap'
import RequestPhoto from '../../components/RequestPhoto'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import { fetchMechanicStatus } from '../../services/mechanicDetails'
import { phoneLinks } from '../../services/mechanics'
import { fetchContact } from '../../services/profiles'
import { acceptRequest, advanceRequest, fetchRequest } from '../../services/requests'
import { fetchVehicle } from '../../services/vehicles'
import type { RequestStatus } from '../../types'
import { calculateDistanceKm } from '../../utils/distance'
import { addRejectedId } from '../../utils/rejectedRequests'

// Siguiente estado que el mecánico puede marcar desde cada estado.
const nextStep: Partial<Record<RequestStatus, { next: RequestStatus; label: string }>> = {
  assigned: { next: 'on_the_way', label: 'Voy en camino' },
  on_the_way: { next: 'arrived', label: 'Llegué al lugar' },
  arrived: { next: 'in_service', label: 'Iniciar servicio' },
  in_service: { next: 'completed', label: 'Finalizar servicio' },
}

export default function MechanicRequestDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { serviceCategories } = useApp()
  const meId = profile?.id ?? ''

  const requestQuery = useAsyncData(() => fetchRequest(id), [id])
  const request = requestQuery.data
  const isMine = request?.mechanicId === meId
  const isFinished = request?.status === 'completed' || request?.status === 'cancelled'

  const statusQuery = useAsyncData(() => fetchMechanicStatus(meId), [meId])
  const vehicleQuery = useAsyncData(
    () => (request ? fetchVehicle(request.vehicleId) : Promise.resolve(null)),
    [request?.vehicleId],
  )
  // El contacto del cliente solo se pide (y la base solo lo entrega) cuando la solicitud es mía.
  const clientQuery = useAsyncData(
    () => (request && isMine ? fetchContact(request.clientId) : Promise.resolve(null)),
    [request?.clientId, isMine],
  )

  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Tiempo real: escuchar esta solicitud mientras siga activa (por ejemplo, si el cliente cancela).
  const live = useLiveRequests({
    key: 'detalle-mecanico',
    filter: `id=eq.${id}`,
    enabled: request !== null && !isFinished,
    onChange: requestQuery.reload,
  })

  if (requestQuery.loading) return <p className="text-slate-500">Cargando…</p>
  if (requestQuery.error) return <p className="font-semibold text-danger-500">{requestQuery.error}</p>
  if (!request || (request.status !== 'searching' && !isMine)) {
    return (
      <div className="space-y-3">
        <p>Esta solicitud ya no está disponible: otro mecánico la tomó o el cliente la canceló.</p>
        <Link to="/mecanico" className="font-semibold text-action-600">Volver al panel</Link>
      </div>
    )
  }

  const category = serviceCategories.find((c) => c.id === request.categoryId)
  const vehicle = vehicleQuery.data
  const client = clientQuery.data
  const status = statusQuery.data
  const myLocation = status?.lat != null && status.lng != null ? { lat: status.lat, lng: status.lng } : undefined
  const km = myLocation ? calculateDistanceKm(myLocation.lat, myLocation.lng, request.lat, request.lng) : null
  const step = nextStep[request.status]

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true)
    setActionError(null)
    try {
      await action()
    } catch (error) {
      setActionError((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const handleAccept = () =>
    runAction(async () => {
      const won = await acceptRequest(request.id)
      if (!won) {
        alert('Otro mecánico se te adelantó o el cliente canceló.')
        navigate('/mecanico')
        return
      }
      requestQuery.reload() // ahora es mía: se ven el cliente y los botones de estado
    })

  const handleReject = () => {
    addRejectedId(meId, request.id) // solo se oculta de MI lista; la base no cambia
    navigate('/mecanico')
  }

  const handleAdvance = (next: RequestStatus) =>
    runAction(async () => {
      await advanceRequest(request.id, next)
      requestQuery.reload()
    })

  return (
    <>
      <section className="space-y-2">
        <h1 className="text-2xl font-extrabold text-brand-700">{category?.name}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={request.status} />
          {!isFinished && <LiveBadge live={live} />}
        </div>
        <p className="text-slate-600">
          {km !== null && <>A {km.toFixed(1)} km de ti · </>}
          <strong>Bs {request.estimatedPrice}</strong> (tarifa sugerida)
        </p>
      </section>

      <LocationMap client={{ lat: request.lat, lng: request.lng }} mechanic={myLocation} />

      <section className="space-y-2 rounded-3xl bg-white p-5 shadow-sm">
        <p><strong>Vehículo:</strong> {vehicle ? `${vehicle.brand} ${vehicle.model} ${vehicle.year}, ${vehicle.color}` : '—'}</p>
        {isMine && vehicle && <p><strong>Placa:</strong> {vehicle.plate}</p>}
        <p><strong>Descripción:</strong> {request.description || 'Sin descripción'}</p>
        <p className="text-sm text-slate-500">
          Fecha: {new Date(request.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
        {request.photoPath ? (
          <RequestPhoto path={request.photoPath} />
        ) : (
          <p className="text-sm text-slate-500">El cliente no envió foto.</p>
        )}
      </section>

      {isMine && client && request.status !== 'cancelled' && (
        <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">Cliente</p>
          <p className="text-lg font-bold text-brand-700">{client.fullName}</p>
          <div className="grid grid-cols-2 gap-3">
            <a href={phoneLinks(client.phone).call}
              className="flex items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3 font-semibold text-white">
              <Phone size={20} /> Llamar
            </a>
            <a href={phoneLinks(client.phone).whatsapp} target="_blank" rel="noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-ok-500 py-3 font-semibold text-white">
              <MessageCircle size={20} /> WhatsApp
            </a>
          </div>
        </section>
      )}

      {actionError && <p className="text-sm font-semibold text-danger-500">{actionError}</p>}

      {request.status === 'searching' && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="danger" disabled={busy} onClick={handleReject}>Rechazar</Button>
          <Button disabled={busy} onClick={handleAccept}>{busy ? 'Aceptando…' : 'Aceptar'}</Button>
        </div>
      )}

      {isMine && !isFinished && (
        <div className="space-y-3">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${request.lat},${request.lng}`}
            target="_blank"
            rel="noreferrer"
            className="block rounded-2xl bg-brand-700 py-4 text-center text-lg font-semibold text-white"
          >
            Ir con Google Maps
          </a>
          {step && (
            <Button fullWidth disabled={busy} onClick={() => handleAdvance(step.next)}>
              {busy ? 'Guardando…' : step.label}
            </Button>
          )}
        </div>
      )}

      {isMine && request.status === 'completed' && (
        <p className="rounded-2xl bg-green-50 p-4 font-semibold text-green-800">
          Servicio completado. Se sumó a tus ingresos estimados.
        </p>
      )}
      {isMine && request.status === 'cancelled' && (
        <p className="rounded-2xl bg-red-50 p-4 font-semibold text-red-800">El cliente canceló esta solicitud.</p>
      )}
    </>
  )
}
