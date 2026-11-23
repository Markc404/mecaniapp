import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import type { ServiceRequest } from '../types'
import StatusBadge from './StatusBadge'

export default function RequestListItem({ request }: { request: ServiceRequest }) {
  const { serviceCategories } = useApp()
  const category = serviceCategories.find((c) => c.id === request.categoryId)
  return (
    <Link
      to={`/cliente/solicitud/${request.id}`}
      className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm"
    >
      <div>
        <p className="font-bold text-brand-700">{category?.name}</p>
        <p className="text-sm text-slate-500">
          {new Date(request.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
        </p>
      </div>
      <StatusBadge status={request.status} />
    </Link>
  )
}
