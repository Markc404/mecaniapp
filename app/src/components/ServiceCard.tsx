import { BatteryCharging, CircleDot } from 'lucide-react'
import type { ComponentType } from 'react'
import type { CategoryId, ServiceCategory } from '../types'

const categoryIcons: Record<CategoryId, ComponentType<{ size?: number }>> = {
  tire: CircleDot,
  battery: BatteryCharging,
}

interface ServiceCardProps {
  category: ServiceCategory
  selected?: boolean
  onSelect: (id: CategoryId) => void
}

export default function ServiceCard({ category, selected = false, onSelect }: ServiceCardProps) {
  const Icon = categoryIcons[category.id]
  return (
    <button
      onClick={() => onSelect(category.id)}
      className={[
        'flex w-full flex-col gap-2 rounded-3xl border-2 bg-white p-5 text-left shadow-sm transition',
        'hover:shadow-md active:scale-95',
        selected ? 'border-action-500' : 'border-transparent',
      ].join(' ')}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
        <Icon size={28} />
      </span>
      <span className="text-xl font-bold text-brand-700">{category.name}</span>
      <span className="text-sm text-slate-600">{category.description}</span>
      <span className="text-sm font-semibold text-action-600">
        Desde Bs {category.basePrice} <span className="font-normal text-slate-400">(demo)</span>
      </span>
    </button>
  )
}
