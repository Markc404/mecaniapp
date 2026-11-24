import { useNavigate } from 'react-router-dom'
import Button from '../../components/Button'
import RequestListItem from '../../components/RequestListItem'
import ServiceCard from '../../components/ServiceCard'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'

export default function ClientHome() {
  const { requests, serviceCategories } = useApp()
  const { profile } = useAuth()
  const navigate = useNavigate()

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
        {requests.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no tienes solicitudes.</p>
        ) : (
          requests.slice(0, 3).map((request) => <RequestListItem key={request.id} request={request} />)
        )}
      </section>
    </>
  )
}
