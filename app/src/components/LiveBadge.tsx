// Indicador honesto del modo de actualización: "En vivo" solo si la conexión de Realtime está
// activa de verdad; si no, avisa que se actualiza cada 60 s.
export default function LiveBadge({ live }: { live: boolean }) {
  return live ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ok-500">
      <span className="h-2 w-2 animate-pulse rounded-full bg-ok-500" /> En vivo
    </span>
  ) : (
    <span className="text-xs text-slate-500">Conectando… (se actualiza cada 60 s)</span>
  )
}
