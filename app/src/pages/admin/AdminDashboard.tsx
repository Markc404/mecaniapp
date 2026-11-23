import StatusBadge from '../../components/StatusBadge'
import { useApp } from '../../context/AppContext'

export default function AdminDashboard() {
  const { requests, mechanicsList, serviceCategories, commissionPercent } = useApp()

  const completed = requests.filter((r) => r.status === 'completed')
  const cancelled = requests.filter((r) => r.status === 'cancelled')
  const active = requests.filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
  const billed = completed.reduce((total, r) => total + r.estimatedPrice, 0)
  const commission = Math.round((billed * commissionPercent) / 100)
  const pendingMechanics = mechanicsList.filter((m) => !m.isVerified).length

  const stats = [
    { label: 'Solicitudes totales', value: requests.length },
    { label: 'Activas', value: active.length },
    { label: 'Completadas', value: completed.length },
    { label: 'Canceladas', value: cancelled.length },
    { label: 'Facturado (Bs)', value: billed },
    { label: `Comisión ${commissionPercent}% (Bs)`, value: commission },
  ]

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Resumen de la plataforma</h1>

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

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Solicitudes</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">
            Todavía no hay solicitudes. Crea una entrando como Cliente.
          </p>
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
                    <td className="p-3">
                      {mechanicsList.find((m) => m.id === request.mechanicId)?.fullName ?? 'Sin asignar'}
                    </td>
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
