import { Star } from 'lucide-react'

interface RatingStarsProps {
  value: number // 0 a 5
  onChange?: (value: number) => void // si no se pasa, solo se muestra (no se puede tocar)
  size?: number
}

export default function RatingStars({ value, onChange, size = 36 }: RatingStarsProps) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          type="button"
          key={star}
          disabled={!onChange}
          aria-label={`${star} estrellas`}
          onClick={() => onChange?.(star)}
        >
          <Star
            size={size}
            className={star <= value ? 'fill-action-500 text-action-500' : 'text-slate-300'}
          />
        </button>
      ))}
    </div>
  )
}
