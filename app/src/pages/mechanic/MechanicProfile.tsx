// Perfil del MECÁNICO, desde Supabase:
//   - verificación (solo la cambia el admin),
//   - PERFIL PROFESIONAL editable: experiencia, zona y presentación (lo revisa el admin para verificar),
//   - ESPECIALIDADES editables: Llanta y/o Batería (la base solo le muestra solicitudes de las suyas),
//   - promedio (calculado en la base con get_mechanic_rating) y comentarios de sus clientes.
import { BadgeCheck, Clock } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/Button'
import RatingStars from '../../components/RatingStars'
import ReviewList from '../../components/ReviewList'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import {
  fetchMechanicStatus, saveProfessionalProfile, saveSpecialties, type MechanicStatus,
} from '../../services/mechanicDetails'
import { fetchAssignedMechanic } from '../../services/mechanics'
import { fetchMechanicReviews } from '../../services/requests'
import type { CategoryId, ServiceCategory } from '../../types'

const inputClass = 'w-full rounded-2xl border border-slate-300 bg-white p-3'
const ABOUT_MAX = 300

export default function MechanicProfile() {
  const { profile } = useAuth()
  const { serviceCategories } = useApp()
  const meId = profile?.id ?? ''

  const statusQuery = useAsyncData(() => fetchMechanicStatus(meId), [meId])
  const ratingQuery = useAsyncData(() => fetchAssignedMechanic(meId), [meId])
  const reviewsQuery = useAsyncData(() => fetchMechanicReviews(meId), [meId])

  if (statusQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = statusQuery.error ?? ratingQuery.error ?? reviewsQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>
  const status = statusQuery.data
  if (!status) return <p className="font-semibold text-danger-500">No encontramos tus datos de mecánico.</p>
  const average = ratingQuery.data?.ratingAverage ?? null

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Mi perfil</h1>
      <section className="space-y-2 rounded-3xl bg-white p-5 shadow-sm">
        <p className="text-lg font-bold">{profile?.fullName}</p>
        <p className={`flex items-center gap-2 font-semibold ${status.isVerified ? 'text-ok-500' : 'text-amber-600'}`}>
          {status.isVerified ? <BadgeCheck size={20} /> : <Clock size={20} />}
          {status.isVerified ? 'Verificado' : 'Verificación pendiente'}
        </p>
        <p className="text-sm text-slate-500">
          El administrador revisa tu perfil profesional para verificarte. Si retira tu verificación,
          dejas de recibir solicitudes.
        </p>
      </section>

      {/* Los formularios arrancan con lo guardado en la base; al guardar, se vuelve a leer la base. */}
      <ProfessionalForm mechanicId={meId} status={status} onSaved={statusQuery.reload} />
      <SpecialtiesForm mechanicId={meId} current={status.specialties} categories={serviceCategories}
        onSaved={statusQuery.reload} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Mis calificaciones</h2>
        {average !== null && (
          <div className="flex items-center gap-3">
            <p className="text-3xl font-extrabold text-brand-700">{average.toFixed(1)}</p>
            <div>
              <RatingStars value={Math.round(average)} size={20} />
              <p className="text-xs text-slate-500">{ratingQuery.data?.ratingCount} calificación(es)</p>
            </div>
          </div>
        )}
        {reviewsQuery.loading ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : (
          <ReviewList reviews={reviewsQuery.data ?? []} />
        )}
      </section>
    </>
  )
}

interface ProfessionalFormProps {
  mechanicId: string
  status: MechanicStatus
  onSaved: () => void
}

function ProfessionalForm({ mechanicId, status, onSaved }: ProfessionalFormProps) {
  const [years, setYears] = useState(status.experienceYears?.toString() ?? '')
  const [zone, setZone] = useState(status.workZone ?? '')
  const [about, setAbout] = useState(status.about ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const save = async () => {
    const yearsNumber = Number(years)
    if (years.trim() === '' || !Number.isInteger(yearsNumber) || yearsNumber < 0 || yearsNumber > 60) {
      setMessage({ ok: false, text: 'Escribe tus años de experiencia (un número de 0 a 60).' })
      return
    }
    if (zone.trim().length < 2) {
      setMessage({ ok: false, text: 'Escribe la zona o barrio donde trabajas.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await saveProfessionalProfile(mechanicId, {
        experienceYears: yearsNumber, workZone: zone.trim(), about: about.trim() || null,
      })
      setMessage({ ok: true, text: 'Perfil profesional guardado.' })
      onSaved()
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Perfil profesional</h2>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-600">Años de experiencia</span>
        <input className={inputClass} inputMode="numeric" maxLength={2} placeholder="Ej. 5" value={years}
          onChange={(e) => setYears(e.target.value.replace(/\D/g, ''))} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-600">Zona o barrio donde trabajas</span>
        <input className={inputClass} maxLength={80} placeholder="Ej. Plan 3000, 4to anillo" value={zone}
          onChange={(e) => setZone(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-slate-600">Presentación (opcional)</span>
        <textarea className={`${inputClass} h-24`} maxLength={ABOUT_MAX}
          placeholder="Ej. Tengo moto y herramientas propias; atiendo de 7:00 a 22:00." value={about}
          onChange={(e) => setAbout(e.target.value)} />
        <span className="block text-right text-xs text-slate-400">{about.length}/{ABOUT_MAX}</span>
      </label>
      {message && (
        <p className={`text-sm font-semibold ${message.ok ? 'text-ok-500' : 'text-danger-500'}`}>{message.text}</p>
      )}
      <Button fullWidth disabled={busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar perfil profesional'}</Button>
    </section>
  )
}

interface SpecialtiesFormProps {
  mechanicId: string
  current: CategoryId[]
  categories: ServiceCategory[]
  onSaved: () => void
}

function SpecialtiesForm({ mechanicId, current, categories, onSaved }: SpecialtiesFormProps) {
  const [selected, setSelected] = useState<CategoryId[]>(current)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const changed = selected.length !== current.length || selected.some((c) => !current.includes(c))

  const toggle = (id: CategoryId) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]))

  const save = async () => {
    if (selected.length === 0) {
      setMessage({ ok: false, text: 'Elige al menos una especialidad: sin ninguna no recibirías solicitudes.' })
      return
    }
    setBusy(true)
    setMessage(null)
    try {
      await saveSpecialties(mechanicId, current, selected)
      setMessage({ ok: true, text: 'Especialidades guardadas.' })
      onSaved()
    } catch (e) {
      setMessage({ ok: false, text: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">Mis especialidades</h2>
      <p className="text-sm text-slate-500">Solo recibes solicitudes de los servicios que marques.</p>
      {categories.map((category) => (
        <label key={category.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3">
          <input type="checkbox" className="h-5 w-5 accent-orange-500"
            checked={selected.includes(category.id)} onChange={() => toggle(category.id)} />
          <span>
            <span className="font-semibold text-brand-700">{category.name}</span>
            <span className="block text-xs text-slate-500">{category.services.join(' · ')}</span>
          </span>
        </label>
      ))}
      {message && (
        <p className={`text-sm font-semibold ${message.ok ? 'text-ok-500' : 'text-danger-500'}`}>{message.text}</p>
      )}
      <Button fullWidth disabled={!changed || busy} onClick={save}>
        {busy ? 'Guardando…' : 'Guardar especialidades'}
      </Button>
    </section>
  )
}
