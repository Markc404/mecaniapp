import { Link, useNavigate, useParams } from 'react-router-dom'
import Button from '../../components/Button'
import LocationMap from '../../components/LocationMap'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import type { RequestStatus } from '../../types'
import { calculateDistanceKm } from '../../utils/distance'

// Siguiente estado que el mecánico puede marcar desde cada estado.
const nextStep: Partial<Record<RequestStatus, { next: RequestStatus; label: string }>> = {
  assigned: { next: 'on_the_way', label: 'Voy en camino' },
  on_the_way: { next: 'arrived', label: 'Llegué al lugar' },
  arrived: { next: 'in_service', label: 'Iniciar servicio' },
  in_service: { next: 'completed', label: 'Finalizar servicio' },
}

export default function MechanicRequestDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { requests, vehicles, acceptRequest, rejectRequest, updateRequestStatus, serviceCategories, currentMechanic } = useApp()
  const me = currentMechanic

  const request = requests.find((r) => r.id === id)
  if (!request) {
    return (
      <div className="space-y-3">
        <p>Esta solicitud ya no existe.</p>
        <Link to="/mecanico" className="font-semibold text-action-600">Volver al panel</Link>
      </div>
    )
  }

  const category = serviceCategories.find((c) => c.id === request.categoryId)
  const vehicle = vehicles.find((v) => v.id === request.vehicleId)
  const km = calculateDistanceKm(me.lat, me.lng, request.lat, request.lng)
  const isMine = request.mechanicId === me.id
  const step = nextStep[request.status]

  // Si no está buscando y no es mía, otro mecánico ya la tomó o fue cancelada.
  if (request.status !== 'searching' && !isMine) {
    return (
      <div className="space-y-3">
        <p>Esta solicitud ya fue tomada por otro mecánico.</p>
        <Link to="/mecanico" className="font-semibold text-action-600">Volver al panel</Link>
      </div>
    )
  }

  const handleAccept = () => {
    if (!acceptRequest(request.id, me.id)) {
      alert('Otro mecánico se te adelantó o el cliente canceló.')
      navigate('/mecanico')
    }
  }

  const handleReject = () => {
    rejectRequest(request.id)
    navigate('/mecanico')
  }

  return (
    <>
      <section className="space-y-2">
        <h1 className="text-2xl font-extrabold text-brand-700">{category?.name}</h1>
        <StatusBadge status={request.status} />
        <p className="text-slate-600">
          A {km.toFixed(1)} km de ti · <strong>Bs {request.estimatedPrice}</strong> (tarifa sugerida, demo)
        </p>
      </section>

      <LocationMap client={{ lat: request.lat, lng: request.lng }} mechanic={{ lat: me.lat, lng: me.lng }} />

      <section className="space-y-2 rounded-3xl bg-white p-5 shadow-sm">
        <p><strong>Vehículo:</strong> {vehicle ? `${vehicle.brand} ${vehicle.model} ${vehicle.year}, ${vehicle.color}` : '—'}</p>
        <p><strong>Descripción:</strong> {request.description || 'Sin descripción'}</p>
        <p className="text-sm text-slate-500">
          Fecha: {new Date(request.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
        {request.photoUrl && (
          <img src={request.photoUrl} alt="Foto de la avería" className="h-40 rounded-2xl object-cover" />
        )}
      </section>

      {request.status === 'searching' && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="danger" onClick={handleReject}>Rechazar</Button>
          <Button onClick={handleAccept}>Aceptar</Button>
        </div>
      )}

      {isMine && request.status !== 'completed' && request.status !== 'cancelled' && (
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
            <Button fullWidth onClick={() => updateRequestStatus(request.id, step.next)}>
              {step.label}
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
