// Verificación de mecánicos (ADMINISTRADOR). Lista real de Supabase.
// Aprobar o suspender usa la función admin_set_verified: la base revisa que quien la llama sea admin.
// Un mecánico sin verificar no ve solicitudes ni puede aceptarlas (lo impide RLS, no esta pantalla).
// Para decidir, el admin ve el perfil profesional que el mecánico llenó (experiencia, zona, presentación).
import { BadgeCheck, Clock } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/Button'
import { useApp } from '../../context/AppContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchAllMechanics, fetchAllRequests, fetchAllReviews, setMechanicVerified } from '../../services/admin'
import type { AdminMechanic } from '../../services/admin'
import { ratingSummary } from '../../utils/ratings'

export default function AdminMechanics() {
  const { serviceCategories } = useApp()
  const mechanicsQuery = useAsyncData(fetchAllMechanics, [])
  const requestsQuery = useAsyncData(fetchAllRequests, [])
  const reviewsQuery = useAsyncData(fetchAllReviews, [])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  if (mechanicsQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = mechanicsQuery.error ?? requestsQuery.error ?? reviewsQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  const mechanics = mechanicsQuery.data ?? []
  const requests = requestsQuery.data ?? []
  const reviews = reviewsQuery.data ?? []

  const toggleVerified = async (mechanic: AdminMechanic) => {
    const verify = !mechanic.isVerified
    if (!verify && !window.confirm(`¿Suspender a ${mechanic.fullName}? Dejará de recibir solicitudes.`)) return
    setBusyId(mechanic.id)
    setActionError(null)
    try {
      await setMechanicVerified(mechanic.id, verify)
      mechanicsQuery.reload() // volver a leer de la base para mostrar el estado real
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mecánicos</h1>
      <p className="text-sm text-slate-600">
        Un mecánico sin verificar no recibe solicitudes. Así se controla quién puede ofrecer servicios.
      </p>
      {actionError && <p className="text-sm font-semibold text-danger-500">{actionError}</p>}
      {mechanics.length === 0 && <p className="text-sm text-slate-500">Todavía no hay mecánicos registrados.</p>}

      <section className="space-y-3">
        {mechanics.map((mechanic) => {
          const jobs = requests.filter((r) => r.mechanicId === mechanic.id && r.status === 'completed').length
          const { average } = ratingSummary(reviews.filter((r) => r.mechanicId === mechanic.id))
          return (
            <article
              key={mechanic.id}
              className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-bold text-brand-700">{mechanic.fullName}</p>
                <p className="text-sm text-slate-500">
                  {mechanic.phone || 'Sin celular'} ·{' '}
                  {mechanic.specialties.map((s) => serviceCategories.find((c) => c.id === s)?.name).join(', ') || 'Sin especialidades'}
                </p>
                {mechanic.experienceYears !== null && mechanic.workZone ? (
                  <p className="text-sm text-slate-700">
                    {mechanic.experienceYears} año(s) de experiencia · Zona: {mechanic.workZone}
                    {mechanic.about && <span className="block text-slate-500">"{mechanic.about}"</span>}
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-amber-700">
                    Perfil profesional incompleto: todavía no indicó su experiencia ni su zona.
                  </p>
                )}
                {mechanic.isSuspended && (
                  <p className="text-sm font-semibold text-red-700">Cuenta suspendida (ver pestaña Usuarios)</p>
                )}
                <p className="text-sm text-slate-500">
                  {jobs} servicio(s) completado(s) · Calificación {average?.toFixed(1) ?? '—'}
                  {mechanic.isAvailable && ' · Disponible ahora'}
                </p>
                <p
                  className={`mt-1 flex items-center gap-1 text-sm font-semibold ${
                    mechanic.isVerified ? 'text-ok-500' : 'text-amber-600'
                  }`}
                >
                  {mechanic.isVerified ? <BadgeCheck size={16} /> : <Clock size={16} />}
                  {mechanic.isVerified ? 'Verificado' : 'Pendiente de verificación'}
                </p>
              </div>
              <Button
                variant={mechanic.isVerified ? 'danger' : 'primary'}
                disabled={busyId !== null}
                onClick={() => toggleVerified(mechanic)}
              >
                {busyId === mechanic.id ? 'Guardando…' : mechanic.isVerified ? 'Suspender' : 'Aprobar'}
              </Button>
            </article>
          )
        })}
      </section>
    </>
  )
}
