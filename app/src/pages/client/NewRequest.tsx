// Asistente de nueva solicitud en 5 pasos: categoría, vehículo, descripción, ubicación y resumen.
// Ahora es REAL: los vehículos, la foto (Supabase Storage) y la solicitud se guardan en Supabase.
// Está dividido en dos componentes:
//   NewRequest       -> espera a que lleguen de la base las categorías y los vehículos del cliente
//   NewRequestWizard -> el asistente en sí, que arranca ya con esos datos cargados
import { Camera } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../../components/Button'
import MapPicker, { type LatLng } from '../../components/MapPicker'
import ServiceCard from '../../components/ServiceCard'
import { useApp } from '../../context/AppContext'
import { useAuth } from '../../context/AuthContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { compressPhoto, uploadRequestPhoto } from '../../services/photos'
import { createRequest } from '../../services/requests'
import { addVehicle, fetchMyVehicles } from '../../services/vehicles'
import type { CategoryId, ServiceCategory, Vehicle } from '../../types'

const STEP_TITLES = ['Tipo de avería', 'Tu vehículo', 'Describe el problema', 'Ubicación', 'Resumen']
const LAST_STEP = STEP_TITLES.length - 1
const DESCRIPTION_MAX = 500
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
  // La foto ya reducida (lista para subir) y su vista previa local.
  const [photo, setPhoto] = useState<{ blob: Blob; preview: string } | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [preparingPhoto, setPreparingPhoto] = useState(false)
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

  // Al elegir la foto se reduce de inmediato: así la vista previa es exactamente lo que se enviará.
  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // permite volver a elegir el mismo archivo
    if (!file) return
    setPhotoError(null)
    setPreparingPhoto(true)
    try {
      const blob = await compressPhoto(file)
      if (photo) URL.revokeObjectURL(photo.preview) // liberar la vista previa anterior
      setPhoto({ blob, preview: URL.createObjectURL(blob) })
    } catch (error) {
      setPhotoError((error as Error).message)
    } finally {
      setPreparingPhoto(false)
    }
  }

  const removePhoto = () => {
    if (photo) URL.revokeObjectURL(photo.preview)
    setPhoto(null)
    setPhotoError(null)
  }

  // Lógica de cada paso: ¿se puede avanzar?
  const canContinue =
    (step === 0 && categoryId !== null) ||
    (step === 1 && vehicleId !== null && !showVehicleForm) ||
    (step === 2 && !preparingPhoto) ||
    (step === 3 && location !== null) ||
    step === 4

  const confirm = async () => {
    if (!categoryId || !vehicleId || !location || !profile) return
    setSaving(true)
    setSubmitError(null)
    try {
      // 1) Primero se sube la foto (si hay) y 2) luego se crea la solicitud con su ruta.
      //    Si la subida falla, NO se crea la solicitud: el cliente decide si reintenta o quita la foto.
      const photoPath = photo ? await uploadRequestPhoto(profile.id, photo.blob) : null
      const id = await createRequest(profile.id, {
        categoryId, vehicleId, description: description.trim(), lat: location.lat, lng: location.lng, photoPath,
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
          {/* Máximo 500 caracteres: la base también lo exige (restricción service_requests_descripcion_max_500). */}
          <textarea
            className={`${inputClass} h-32`}
            placeholder="Cuéntanos qué pasó (opcional)"
            maxLength={DESCRIPTION_MAX}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <p className="-mt-2 text-right text-xs text-slate-400">{description.length}/{DESCRIPTION_MAX}</p>
          {/* El selector de archivos del navegador es pequeño y poco claro: se oculta y se usa una
              <label> grande como botón (tocar la label abre el selector). En el celular, el sistema
              ofrece elegir entre la cámara o la galería. */}
          <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-700 bg-white p-4 text-lg font-semibold text-brand-700 hover:bg-brand-100">
            <Camera size={24} />
            {photo ? 'Cambiar foto' : 'Tomar o subir foto'}
            <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
          </label>
          <p className="text-xs text-slate-500">
            Foto opcional: ayuda al mecánico a saber qué llevar. Se reduce de tamaño antes de enviarse y
            solo la ven tú, el mecánico y el administrador.
          </p>
          {preparingPhoto && <p className="text-sm text-slate-500">Preparando foto…</p>}
          {photoError && <p className="text-sm font-semibold text-danger-500">{photoError}</p>}
          {photo && (
            <div className="space-y-2">
              <img src={photo.preview} alt="Foto adjunta" className="h-40 rounded-2xl object-cover" />
              <button className="text-sm font-semibold text-danger-500" onClick={removePhoto}>Quitar foto</button>
            </div>
          )}
        </div>
      )}

      {step === 3 && <MapPicker value={location} onChange={setLocation} />}

      {step === 4 && category && vehicle && location && (
        <div className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
          <p><strong>Servicio:</strong> {category.name}</p>
          <p><strong>Vehículo:</strong> {vehicle.brand} {vehicle.model} ({vehicle.plate})</p>
          <p><strong>Descripción:</strong> {description.trim() || 'Sin descripción'}</p>
          <p><strong>Foto:</strong> {photo ? 'Sí, se enviará con la solicitud' : 'Sin foto'}</p>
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
