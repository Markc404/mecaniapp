import { useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import RequestListItem from '../../components/RequestListItem'
import ServiceCard from '../../components/ServiceCard'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import { fetchMyRequests } from '../../services/requests'

export default function ClientHome() {
  const { serviceCategories, categoriesLoading, categoriesError } = useApp()
  const { profile } = useAuth()
  const navigate = useNavigate()
  // Solicitudes reales del cliente, leídas de Supabase (RLS: solo las suyas).
  const requests = useAsyncData(fetchMyRequests, [])
  // Tiempo real: si cambia alguna de mis solicitudes (RLS: solo me llegan las mías), se actualiza la lista.
  useLiveRequests({ key: 'inicio-cliente', enabled: true, onChange: requests.reload })

  return (
    <>
      <section>
        <h1 className="text-2xl font-extrabold text-brand-700">Hola, {profile?.fullName}</h1>
        <p className="text-slate-600">¿Tu vehículo necesita ayuda?</p>
      </section>

      <Button fullWidth className="py-6 text-xl" onClick={() => navigate('/cliente/nueva')}>
        Solicitar asistencia
      </Button>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Servicios disponibles</h2>
        {categoriesLoading && <p className="text-sm text-slate-500">Cargando servicios…</p>}
        {categoriesError && <p className="text-sm font-semibold text-danger-500">{categoriesError}</p>}
        {serviceCategories.map((category) => (
          <ServiceCard
            key={category.id}
            category={category}
            onSelect={(id) => navigate(`/cliente/nueva?cat=${id}`)}
          />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Solicitudes recientes</h2>
        {requests.loading && <p className="text-sm text-slate-500">Cargando…</p>}
        {requests.error && <p className="text-sm font-semibold text-danger-500">{requests.error}</p>}
        {requests.data?.length === 0 && <p className="text-sm text-slate-500">Aún no tienes solicitudes.</p>}
        {requests.data?.slice(0, 3).map((request) => <RequestListItem key={request.id} request={request} />)}
      </section>
    </>
  )
}
