// Asistente de nueva solicitud en 5 pasos: categoría, vehículo, descripción, ubicación y resumen.
// Ahora es REAL: los vehículos y la solicitud se guardan en Supabase.
// Está dividido en dos componentes:
//   NewRequest       -> espera a que lleguen de la base las categorías y los vehículos del cliente
//   NewRequestWizard -> el asistente en sí, que arranca ya con esos datos cargados
import { useState, type ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../../components/Button'
import MapPicker, { type LatLng } from '../../components/MapPicker'
import ServiceCard from '../../components/ServiceCard'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { createRequest } from '../../services/requests'
import { addVehicle, fetchMyVehicles } from '../../services/vehicles'
import type { CategoryId, ServiceCategory, Vehicle } from '../../types'

const STEP_TITLES = ['Tipo de avería', 'Tu vehículo', 'Describe el problema', 'Ubicación', 'Resumen']
const LAST_STEP = STEP_TITLES.length - 1
const emptyVehicleForm = { brand: '', model: '', year: '', color: '', plate: '' }
const inputClass = 'w-full rounded-2xl border border-slate-300 bg-white p-4 text-lg'

export default function NewRequest() {
  const { serviceCategories, categoriesLoading, categoriesError } = useApp()
  const vehicles = useAsyncData(fetchMyVehicles, [])

  if (categoriesLoading || vehicles.loading) return <p className="text-slate-500">Cargando…</p>
  const error = categoriesError ?? vehicles.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  return (
    <NewRequestWizard categories={serviceCategories} vehicles={vehicles.data ?? []} reloadVehicles={vehicles.reload} />
  )
}

interface WizardProps {
  categories: ServiceCategory[]
  vehicles: Vehicle[]
  reloadVehicles: () => void
}

function NewRequestWizard({ categories, vehicles, reloadVehicles }: WizardProps) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [params] = useSearchParams()

  // Si venimos desde una tarjeta del inicio (?cat=tire), saltamos el paso 1.
  const presetCategory = categories.find((c) => c.id === params.get('cat'))?.id ?? null

  const [step, setStep] = useState(presetCategory ? 1 : 0)
  const [categoryId, setCategoryId] = useState<CategoryId | null>(presetCategory)
  const [vehicleId, setVehicleId] = useState<string | null>(vehicles[0]?.id ?? null)
  const [showVehicleForm, setShowVehicleForm] = useState(vehicles.length === 0)
  const [vehicleForm, setVehicleForm] = useState(emptyVehicleForm)
  const [vehicleError, setVehicleError] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [location, setLocation] = useState<LatLng | null>(null)
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const category = categories.find((c) => c.id === categoryId)
  const vehicle = vehicles.find((v) => v.id === vehicleId)

  const saveVehicle = async () => {
    const year = Number(vehicleForm.year)
    const { brand, model, color, plate } = vehicleForm
    if (!brand.trim() || !model.trim() || !color.trim() || !plate.trim()) {
      setVehicleError('Completa marca, modelo, color y placa.')
      return
    }
    if (!Number.isInteger(year) || year < 1980 || year > new Date().getFullYear() + 1) {
      setVehicleError('Escribe un año válido (por ejemplo 2015).')
      return
    }
    if (!profile) return
    setSaving(true)
    try {
      // Se guarda en la tabla vehicles; la base vuelve a validar el año (entre 1980 y 2100).
      const saved = await addVehicle(profile.id, {
        brand: brand.trim(), model: model.trim(), year,
        color: color.trim(), plate: plate.trim().toUpperCase(),
      })
      reloadVehicles() // volver a leer la lista desde la base, ya con el vehículo nuevo
      setVehicleId(saved.id)
      setShowVehicleForm(false)
      setVehicleForm(emptyVehicleForm)
      setVehicleError(null)
    } catch (error) {
      setVehicleError((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // La foto solo se muestra aquí; se subirá a Supabase Storage en un módulo posterior.
    setPhotoUrl(file ? URL.createObjectURL(file) : null)
  }

  // Lógica de cada paso: ¿se puede avanzar?
  const canContinue =
    (step === 0 && categoryId !== null) ||
    (step === 1 && vehicleId !== null && !showVehicleForm) ||
    step === 2 ||
    (step === 3 && location !== null) ||
    step === 4

  const confirm = async () => {
    if (!categoryId || !vehicleId || !location || !profile) return
    setSaving(true)
    setSubmitError(null)
    try {
      const id = await createRequest(profile.id, {
        categoryId, vehicleId, description: description.trim(), lat: location.lat, lng: location.lng,
      })
      navigate(`/cliente/solicitud/${id}`)
    } catch (error) {
      setSubmitError((error as Error).message)
      setSaving(false)
    }
  }

  return (
    <>
      <section>
        <p className="text-sm font-semibold text-slate-500">Paso {step + 1} de {STEP_TITLES.length}</p>
        <h1 className="text-2xl font-extrabold text-brand-700">{STEP_TITLES[step]}</h1>
        <div className="mt-3 h-2 rounded-full bg-slate-200">
          <div
            className="h-2 rounded-full bg-action-500 transition-all"
            style={{ width: `${((step + 1) / STEP_TITLES.length) * 100}%` }}
          />
        </div>
      </section>

      {step === 0 && (
        <div className="space-y-3">
          {categories.map((c) => (
            <ServiceCard key={c.id} category={c} selected={categoryId === c.id} onSelect={setCategoryId} />
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-3">
          {!showVehicleForm &&
            vehicles.map((v) => (
              <button
                key={v.id}
                onClick={() => setVehicleId(v.id)}
                className={`w-full rounded-2xl border-2 bg-white p-4 text-left ${
                  vehicleId === v.id ? 'border-action-500' : 'border-transparent'
                }`}
              >
                <p className="font-bold text-brand-700">{v.brand} {v.model} {v.year}</p>
                <p className="text-sm text-slate-500">{v.color} · Placa {v.plate}</p>
              </button>
            ))}

          {showVehicleForm ? (
            <div className="space-y-3">
              <input className={inputClass} placeholder="Marca (Toyota)" value={vehicleForm.brand}
                onChange={(e) => setVehicleForm({ ...vehicleForm, brand: e.target.value })} />
              <input className={inputClass} placeholder="Modelo (Corolla)" value={vehicleForm.model}
                onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })} />
              <input className={inputClass} placeholder="Año (2015)" inputMode="numeric" maxLength={4} value={vehicleForm.year}
                onChange={(e) => setVehicleForm({ ...vehicleForm, year: e.target.value.replace(/\D/g, '') })} />
              <input className={inputClass} placeholder="Color" value={vehicleForm.color}
                onChange={(e) => setVehicleForm({ ...vehicleForm, color: e.target.value })} />
              <input className={inputClass} placeholder="Placa (1234ABC)" value={vehicleForm.plate}
                onChange={(e) => setVehicleForm({ ...vehicleForm, plate: e.target.value })} />
              {vehicleError && <p className="text-sm font-semibold text-danger-500">{vehicleError}</p>}
              <Button fullWidth disabled={saving} onClick={saveVehicle}>
                {saving ? 'Guardando…' : 'Guardar vehículo'}
              </Button>
              {vehicles.length > 0 && (
                <Button variant="secondary" fullWidth onClick={() => setShowVehicleForm(false)}>Volver</Button>
              )}
            </div>
          ) : (
            <Button variant="secondary" fullWidth onClick={() => setShowVehicleForm(true)}>
              Agregar otro vehículo
            </Button>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <textarea
            className={`${inputClass} h-32`}
            placeholder="Cuéntanos qué pasó (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input type="file" accept="image/*" onChange={handlePhoto} className="w-full text-sm" />
          <p className="text-xs text-amber-700">
            Aviso: por ahora la foto solo se ve en tu teléfono; todavía no se envía al mecánico.
          </p>
          {photoUrl && <img src={photoUrl} alt="Foto adjunta" className="h-40 rounded-2xl object-cover" />}
        </div>
      )}

      {step === 3 && <MapPicker value={location} onChange={setLocation} />}

      {step === 4 && category && vehicle && location && (
        <div className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          <p><strong>Servicio:</strong> {category.name}</p>
          <p><strong>Vehículo:</strong> {vehicle.brand} {vehicle.model} ({vehicle.plate})</p>
          <p><strong>Descripción:</strong> {description.trim() || 'Sin descripción'}</p>
          <p><strong>Ubicación:</strong> {location.lat.toFixed(5)}, {location.lng.toFixed(5)}</p>
          <p className="text-2xl font-extrabold text-action-600">
            Bs {category.basePrice} <span className="text-sm font-normal text-slate-400">tarifa sugerida</span>
          </p>
        </div>
      )}

      {submitError && <p className="text-sm font-semibold text-danger-500">{submitError}</p>}

      <div className="flex gap-3">
        {step > 0 && (
          <Button variant="secondary" disabled={saving} onClick={() => setStep(step - 1)}>Atrás</Button>
        )}
        {step < LAST_STEP ? (
          <Button fullWidth disabled={!canContinue} onClick={() => setStep(step + 1)}>Continuar</Button>
        ) : (
          <Button fullWidth disabled={saving} onClick={confirm}>
            {saving ? 'Enviando…' : 'Confirmar solicitud'}
          </Button>
        )}
      </div>
    </>
  )
}
