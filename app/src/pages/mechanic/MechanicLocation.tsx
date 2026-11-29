// Ubicación del mecánico: punto fijo que él marca (con el GPS del navegador o tocando el mapa)
// y que se guarda en mechanic_details. Sirve para calcular la distancia a cada solicitud.
// NO es seguimiento continuo: si se mueve, debe volver a marcarla.
import { MapPin } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/Button'
import MapPicker, { type LatLng } from '../../components/MapPicker'
import { saveLocation } from '../../services/mechanicDetails'

interface MechanicLocationProps {
  mechanicId: string
  saved: LatLng | null
  radiusKm: number | null // radio vigente, leído de la base (null mientras carga)
  onSaved: () => void
}

export default function MechanicLocation({ mechanicId, saved, radiusKm, onSaved }: MechanicLocationProps) {
  const [editing, setEditing] = useState(saved === null) // sin ubicación: se abre el mapa directamente
  const [draft, setDraft] = useState<LatLng | null>(saved)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    if (!draft) return
    setBusy(true)
    setError(null)
    try {
      await saveLocation(mechanicId, draft.lat, draft.lng)
      setEditing(false)
      onSaved() // volver a leer de la base: distancias y lista se recalculan
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!editing) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <MapPin size={18} className="text-brand-700" />
          {saved ? `Tu ubicación: ${saved.lat.toFixed(4)}, ${saved.lng.toFixed(4)}` : 'Sin ubicación'}
        </p>
        <button className="text-sm font-semibold text-action-600" onClick={() => setEditing(true)}>
          Cambiar
        </button>
      </section>
    )
  }

  return (
    <section className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">¿Dónde estás?</h2>
      <p className="text-sm text-slate-500">
        Con este punto la base calcula qué solicitudes están a {radiusKm ?? '…'} km o menos. Márcalo de
        nuevo si te mueves.
      </p>
      <MapPicker value={draft} onChange={setDraft} hint="Toca el mapa para marcar dónde estás." />
      {error && <p className="text-sm font-semibold text-danger-500">{error}</p>}
      <div className="flex gap-3">
        {saved && (
          <Button variant="secondary" disabled={busy} onClick={() => { setDraft(saved); setEditing(false) }}>
            Cancelar
          </Button>
        )}
        <Button fullWidth disabled={!draft || busy} onClick={save}>
          {busy ? 'Guardando…' : 'Guardar ubicación'}
        </Button>
      </div>
    </section>
  )
}
