// ALERTA DENTRO DE LA APP: si el mecánico tiene MecaniApp abierta (en cualquier pantalla) y llega una
// solicitud nueva cerca, suena, vibra y aparece un aviso grande arriba con "Ver solicitud".
// Complementa al aviso push (que cubre la app cerrada o en segundo plano).
//
// Cómo detecta lo NUEVO: guarda los ids de solicitudes que ya vio; cuando Tiempo real avisa de un
// cambio, vuelve a pedir la lista y alerta solo por los ids que no conocía. Las que había al abrir
// la app no suenan (no es una novedad). La base ya filtró: solo llegan las que este mecánico puede
// atender (verificado, disponible, especialidad, dentro del radio).
import { BellRing, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useLiveRequests } from '../../hooks/useLiveRequests'
import { fetchMechanicStatus } from '../../services/mechanicDetails'
import { fetchMechanicJobs, fetchOpenRequests } from '../../services/requests'
import type { CategoryId } from '../../types'
import { playAlert } from '../../utils/alertSound'
import { calculateDistanceKm } from '../../utils/distance'
import { getRejectedIds } from '../../utils/rejectedRequests'

interface Alert {
  id: string
  categoryId: CategoryId
  km: number | null
}

const ACTIVE = ['assigned', 'on_the_way', 'arrived', 'in_service']

export default function NewRequestAlert() {
  const { profile } = useAuth()
  const { serviceCategories } = useApp()
  const navigate = useNavigate()
  const meId = profile?.id ?? ''
  const seen = useRef<Set<string> | null>(null) // null = todavía no se hizo la primera lectura
  const [alert, setAlert] = useState<Alert | null>(null)

  const check = useCallback(async () => {
    if (!meId) return
    try {
      const [open, jobs, status] = await Promise.all([
        fetchOpenRequests(), fetchMechanicJobs(meId), fetchMechanicStatus(meId),
      ])
      if (seen.current === null) {
        seen.current = new Set(open.map((r) => r.id)) // lo que ya existía al abrir: no suena
        return
      }
      const known = seen.current
      const rejected = getRejectedIds(meId)
      const fresh = open.filter((r) => !known.has(r.id) && !rejected.includes(r.id))
      open.forEach((r) => known.add(r.id))
      // Con un trabajo en curso no se alerta: la base tampoco le dejaría aceptar otro.
      if (fresh.length === 0 || jobs.some((j) => ACTIVE.includes(j.status))) return

      const request = fresh[0]
      const km = status?.lat != null && status.lng != null
        ? calculateDistanceKm(status.lat, status.lng, request.lat, request.lng)
        : null
      setAlert({ id: request.id, categoryId: request.categoryId, km })
      playAlert()
    } catch (error) {
      console.error('No se pudo revisar si hay solicitudes nuevas:', error)
    }
  }, [meId])

  // Primera lectura al abrir la app (para saber qué ya existía).
  useEffect(() => {
    void check()
  }, [check])

  // Tiempo real: cada cambio en una solicitud visible para este mecánico vuelve a revisar.
  useLiveRequests({ key: 'alerta-mecanico', enabled: meId !== '', onChange: () => void check() })

  if (!alert) return null
  const name = serviceCategories.find((c) => c.id === alert.categoryId)?.name ?? 'Auxilio'

  return (
    <div role="alert" className="fixed inset-x-0 top-3 z-[1000] mx-auto max-w-md px-3">
      <div className="space-y-3 rounded-3xl bg-action-500 p-4 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <p className="flex items-center gap-2 text-lg font-extrabold">
            <BellRing size={24} className="animate-bounce" /> ¡Nueva solicitud de auxilio!
          </p>
          <button aria-label="Cerrar aviso" onClick={() => setAlert(null)}><X size={22} /></button>
        </div>
        <p className="font-semibold">
          {name}{alert.km !== null && ` a ${alert.km.toFixed(1)} km de ti`}
        </p>
        <button
          className="w-full rounded-2xl bg-white py-3 text-lg font-bold text-action-600"
          onClick={() => {
            setAlert(null)
            navigate(`/mecanico/solicitud/${alert.id}`)
          }}
        >
          Ver solicitud
        </button>
      </div>
    </div>
  )
}
