import RequestListItem from '../../components/RequestListItem'
import { useApp } from '../../context/AppContext'

export default function History() {
  const { requests } = useApp()
  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Historial</h1>
      {requests.length === 0 ? (
        <p className="text-slate-500">Todavía no has pedido asistencia.</p>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => <RequestListItem key={request.id} request={request} />)}
        </div>
      )}
    </>
  )
}
