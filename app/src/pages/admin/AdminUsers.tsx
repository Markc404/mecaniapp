// Usuarios de la plataforma (ADMINISTRADOR): clientes, mecánicos y administradores, desde Supabase.
// Suspender usa la función admin_set_suspended: la base comprueba que quien llama sea admin y no deja
// suspender a otro admin ni a uno mismo. Un usuario suspendido no puede pedir ni aceptar servicios
// (lo hace cumplir la base, no esta pantalla).
import { useState } from 'react'
import Button from '../../components/Button'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchAllRequests, fetchAllUsers, setUserSuspended, type AdminUser } from '../../services/admin'

const roleLabels: Record<AdminUser['role'], string> = {
  client: 'Cliente',
  mechanic: 'Mecánico',
  admin: 'Administrador',
}

type Filter = 'all' | AdminUser['role']

export default function AdminUsers() {
  const { profile } = useAuth()
  const usersQuery = useAsyncData(fetchAllUsers, [])
  const requestsQuery = useAsyncData(fetchAllRequests, [])
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  if (usersQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = usersQuery.error ?? requestsQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  const users = usersQuery.data ?? []
  const requests = requestsQuery.data ?? []
  const visible = filter === 'all' ? users : users.filter((u) => u.role === filter)
  const count = (role: AdminUser['role']) => users.filter((u) => u.role === role).length

  // Cuántas solicitudes pidió (cliente) o atendió (mecánico) cada usuario.
  const activity = (user: AdminUser) =>
    user.role === 'client'
      ? `${requests.filter((r) => r.clientId === user.id).length} solicitud(es) pedidas`
      : user.role === 'mechanic'
        ? `${requests.filter((r) => r.mechanicId === user.id).length} trabajo(s) aceptados`
        : 'Administra la plataforma'

  const toggleSuspended = async (user: AdminUser) => {
    const suspend = !user.isSuspended
    const question = suspend
      ? `¿Suspender a ${user.fullName}? No podrá pedir ni aceptar servicios hasta que lo reactives.`
      : `¿Reactivar a ${user.fullName}?`
    if (!window.confirm(question)) return
    setBusyId(user.id)
    setActionError(null)
    try {
      await setUserSuspended(user.id, suspend)
      usersQuery.reload()
    } catch (e) {
      setActionError((e as Error).message)
    } finally {
      setBusyId(null)
    }
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: `Todos (${users.length})` },
    { id: 'client', label: `Clientes (${count('client')})` },
    { id: 'mechanic', label: `Mecánicos (${count('mechanic')})` },
    { id: 'admin', label: `Admins (${count('admin')})` },
  ]

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Usuarios</h1>
      <p className="text-sm text-slate-600">
        Todas las cuentas registradas. Un usuario suspendido no puede pedir ni aceptar servicios.
        La verificación de mecánicos está en la pestaña Mecánicos.
      </p>

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              filter === f.id ? 'bg-brand-700 text-white' : 'bg-white text-slate-600 shadow-sm'
            }`}>
            {f.label}
          </button>
        ))}
      </div>

      {actionError && <p className="text-sm font-semibold text-danger-500">{actionError}</p>}

      <section className="space-y-3">
        {visible.map((user) => {
          const canSuspend = user.role !== 'admin' && user.id !== profile?.id
          return (
            <article key={user.id}
              className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-brand-700">
                  {user.fullName}{' '}
                  <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    {roleLabels[user.role]}
                  </span>
                  {user.isSuspended && (
                    <span className="ml-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                      Suspendido
                    </span>
                  )}
                </p>
                <p className="text-sm text-slate-500">
                  {user.phone || 'Sin celular'} · desde{' '}
                  {new Date(user.createdAt).toLocaleDateString('es-BO', { dateStyle: 'medium' })}
                </p>
                <p className="text-sm text-slate-500">{activity(user)}</p>
              </div>
              {canSuspend && (
                <Button variant={user.isSuspended ? 'primary' : 'danger'} disabled={busyId !== null}
                  onClick={() => toggleSuspended(user)}>
                  {busyId === user.id ? 'Guardando…' : user.isSuspended ? 'Reactivar' : 'Suspender'}
                </Button>
              )}
            </article>
          )
        })}
      </section>
    </>
  )
}
