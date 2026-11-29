// Resumen de la plataforma para el ADMINISTRADOR, con datos reales de Supabase:
// todas las solicitudes, los mecánicos pendientes de verificación y la comisión guardada.
// "Facturado" y "Comisión" son ESTIMADOS: el MVP no cobra pagos, solo suma las tarifas sugeridas
// de los servicios completados.
// Tiempo real: el admin ve TODAS las solicitudes (RLS), así que le llega el aviso de cada cambio.
import LiveBadge from '../../components/LiveBadge'
import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import { fetchAllMechanics, fetchAllRequests, fetchPlatformSettings } from '../../services/admin'

export default function AdminDashboard() {
  const { serviceCategories } = useApp()
  const requestsQuery = useAsyncData(fetchAllRequests, [])
  const mechanicsQuery = useAsyncData(fetchAllMechanics, [])
  const commissionQuery = useAsyncData(fetchPlatformSettings, [])
  const live = useLiveRequests({ key: 'resumen-admin', enabled: true, onChange: requestsQuery.reload })

  if (requestsQuery.loading || mechanicsQuery.loading || commissionQuery.loading) {
    return <p className="text-slate-500">Cargando…</p>
  }
  const error = requestsQuery.error ?? mechanicsQuery.error ?? commissionQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  const requests = requestsQuery.data ?? []
  const mechanics = mechanicsQuery.data ?? []
  const commissionPercent = commissionQuery.data?.commissionPercent ?? 0

  const completed = requests.filter((r) => r.status === 'completed')
  const cancelled = requests.filter((r) => r.status === 'cancelled')
  const active = requests.filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
  const billed = completed.reduce((total, r) => total + r.estimatedPrice, 0)
  const commission = Math.round((billed * commissionPercent) / 100)
  const pendingMechanics = mechanics.filter((m) => !m.isVerified).length
  const mechanicName = (id: string | null) => mechanics.find((m) => m.id === id)?.fullName ?? 'Sin asignar'

  const stats = [
    { label: 'Solicitudes totales', value: requests.length },
    { label: 'Activas', value: active.length },
    { label: 'Completadas', value: completed.length },
    { label: 'Canceladas', value: cancelled.length },
    { label: 'Facturado est. (Bs)', value: billed },
    { label: `Comisión est. ${commissionPercent}% (Bs)`, value: commission },
  ]

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-brand-700">Resumen de la plataforma</h1>
        <LiveBadge live={live} />
      </div>

      {pendingMechanics > 0 && (
        <p className="rounded-2xl bg-amber-50 p-4 font-semibold text-amber-800">
          Hay {pendingMechanics} mecánico(s) esperando verificación.
        </p>
      )}

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-3xl font-extrabold text-brand-700">{stat.value}</p>
            <p className="text-sm text-slate-500">{stat.label}</p>
          </div>
        ))}
      </section>
      <p className="text-xs text-slate-500">
        "Est." = estimado: suma de las tarifas sugeridas de los servicios completados. La app todavía no
        procesa pagos.
      </p>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Solicitudes</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">Todavía no hay solicitudes.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="p-3">Fecha</th>
                  <th className="p-3">Servicio</th>
                  <th className="p-3">Mecánico</th>
                  <th className="p-3">Precio</th>
                  <th className="p-3">Estado</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id} className="border-b border-slate-100 last:border-0">
                    <td className="p-3 whitespace-nowrap">
                      {new Date(request.createdAt).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="p-3">{serviceCategories.find((c) => c.id === request.categoryId)?.name}</td>
                    <td className="p-3">{mechanicName(request.mechanicId)}</td>
                    <td className="p-3">Bs {request.estimatedPrice}</td>
                    <td className="p-3"><StatusBadge status={request.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
