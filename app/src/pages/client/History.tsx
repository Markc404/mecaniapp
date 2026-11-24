import RequestListItem from '../../components/RequestListItem'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchMyRequests } from '../../services/requests'

export default function History() {
  // Todas las solicitudes del cliente, desde Supabase (las más recientes primero).
  const { data: requests, error, loading } = useAsyncData(fetchMyRequests, [])

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Historial</h1>
      {loading && <p className="text-slate-500">Cargando…</p>}
      {error && <p className="font-semibold text-danger-500">{error}</p>}
      {requests?.length === 0 && <p className="text-slate-500">Todavía no has pedido asistencia.</p>}
      <div className="space-y-3">
        {requests?.map((request) => <RequestListItem key={request.id} request={request} />)}
      </div>
    </>
  )
}
