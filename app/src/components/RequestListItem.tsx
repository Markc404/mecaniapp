import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import type { ServiceRequest } from '../types'
import StatusBadge from './StatusBadge'

interface RequestListItemProps {
  request: ServiceRequest
  to?: string // a dónde lleva al tocarla (por defecto, la pantalla del cliente)
  showPrice?: boolean
}

// Una fila de la lista de solicitudes: servicio, fecha y estado. La usan el cliente y el mecánico.
export default function RequestListItem({ request, to, showPrice = false }: RequestListItemProps) {
  const { serviceCategories } = useApp()
  const category = serviceCategories.find((c) => c.id === request.categoryId)
  return (
    <Link
      to={to ?? `/cliente/solicitud/${request.id}`}
      className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm"
    >
      <div>
        <p className="font-bold text-brand-700">{category?.name}</p>
        <p className="text-sm text-slate-500">
          {new Date(request.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
          {showPrice && ` · Bs ${request.estimatedPrice}`}
        </p>
      </div>
      <StatusBadge status={request.status} />
    </Link>
  )
}
