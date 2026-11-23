import {
  CheckCircle2, MapPin, Navigation, Search, UserCheck, Wrench, XCircle,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { RequestStatus } from '../types'

interface StatusConfig {
  label: string
  classes: string
  Icon: ComponentType<{ size?: number }>
}

const statusConfig: Record<RequestStatus, StatusConfig> = {
  searching: { label: 'Buscando mecánico', classes: 'bg-amber-100 text-amber-800', Icon: Search },
  assigned: { label: 'Mecánico asignado', classes: 'bg-blue-100 text-blue-800', Icon: UserCheck },
  on_the_way: { label: 'Mecánico en camino', classes: 'bg-indigo-100 text-indigo-800', Icon: Navigation },
  arrived: { label: 'Mecánico llegó', classes: 'bg-cyan-100 text-cyan-800', Icon: MapPin },
  in_service: { label: 'En servicio', classes: 'bg-orange-100 text-orange-800', Icon: Wrench },
  completed: { label: 'Completado', classes: 'bg-green-100 text-green-800', Icon: CheckCircle2 },
  cancelled: { label: 'Cancelado', classes: 'bg-red-100 text-red-800', Icon: XCircle },
}

interface StatusBadgeProps {
  status: RequestStatus
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const { label, classes, Icon } = statusConfig[status]
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${classes}`}>
      <Icon size={16} />
      {label}
    </span>
  )
}
