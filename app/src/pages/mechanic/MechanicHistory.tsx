// Historial del MECÁNICO: todos los trabajos que aceptó (en curso, completados y los que el cliente
// canceló), de Supabase. RLS: un mecánico solo ve las solicitudes donde él es el mecánico asignado.
import RequestListItem from '../../components/RequestListItem'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchMechanicJobs } from '../../services/requests'

export default function MechanicHistory() {
  const { profile } = useAuth()
  const meId = profile?.id ?? ''
  const { data: jobs, error, loading } = useAsyncData(() => fetchMechanicJobs(meId), [meId])

  const completed = (jobs ?? []).filter((r) => r.status === 'completed')
  const income = completed.reduce((total, r) => total + r.estimatedPrice, 0)

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mis trabajos</h1>
      {loading && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="font-semibold text-danger-500">{error}</p>}
      {jobs && (
        <p className="text-sm text-slate-600">
          {completed.length} completado(s) · Bs {income} en tarifas sugeridas (estimado: la app no procesa pagos)
        </p>
      )}
      {jobs?.length === 0 && <p className="text-slate-500">Todavía no aceptaste ningún trabajo.</p>}
      <div className="space-y-3">
        {jobs?.map((job) => (
          <RequestListItem key={job.id} request={job} to={`/mecanico/solicitud/${job.id}`} showPrice />
        ))}
      </div>
    </>
  )
}
