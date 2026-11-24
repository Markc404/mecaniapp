// Tarifas y comisión (ADMINISTRADOR). Se guardan en Supabase:
//   - precio de cada categoría -> service_categories.base_price (política: solo admin edita)
//   - comisión (%)             -> platform_settings.commission_percent (solo admin lee y edita)
// El precio nuevo se aplica a las solicitudes NUEVAS: el trigger prepare_new_request lo copia al
// crear cada solicitud, así que las ya creadas conservan su precio.
import { useState } from 'react'
import Button from '../../components/Button'
import { useApp } from '../../context/AppContext'
import { useAsyncData } from '../../hooks/useAsyncData'
import { fetchCommissionPercent, updateCategoryPrice, updateCommissionPercent } from '../../services/admin'
import type { ServiceCategory } from '../../types'

const inputClass = 'w-28 rounded-xl border border-slate-300 p-3 text-right text-lg font-bold'

export default function AdminRates() {
  const { serviceCategories, categoriesLoading, categoriesError, reloadCategories } = useApp()
  const commissionQuery = useAsyncData(fetchCommissionPercent, [])

  if (categoriesLoading || commissionQuery.loading) return <p className="text-slate-500">Cargando…</p>
  const error = categoriesError ?? commissionQuery.error
  if (error) return <p className="font-semibold text-danger-500">{error}</p>

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Tarifas y comisión</h1>
      <p className="text-sm text-slate-600">
        Los precios no están fijos en el código: se editan desde aquí y se guardan en la base. El cambio se
        aplica a las solicitudes nuevas, no a las ya creadas.
      </p>

      <section className="space-y-3">
        {serviceCategories.map((category) => (
          // key con el precio: si el precio guardado cambia, el formulario se reinicia con el valor nuevo
          <PriceRow key={`${category.id}-${category.basePrice}`} category={category} onSaved={reloadCategories} />
        ))}
      </section>

      <CommissionRow
        key={commissionQuery.data}
        saved={commissionQuery.data ?? 0}
        onSaved={commissionQuery.reload}
      />
    </>
  )
}

// Validación común: número entero dentro de un rango.
function parseWhole(text: string, min: number, max: number): number | null {
  const value = Number(text)
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max ? value : null
}

function PriceRow({ category, onSaved }: { category: ServiceCategory; onSaved: () => void }) {
  const [text, setText] = useState(String(category.basePrice))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const value = parseWhole(text, 1, 10_000)
  const changed = value !== null && value !== category.basePrice

  const save = async () => {
    if (value === null) return
    setBusy(true)
    setMessage(null)
    try {
      await updateCategoryPrice(category.id, value)
      onSaved() // volver a leer las categorías: el precio nuevo se ve en toda la app
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-brand-700">{category.name}</p>
          <p className="text-sm text-slate-500">{category.services.join(' · ')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-500">Bs</span>
          <input type="number" min={1} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
          <Button disabled={!changed || busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </div>
      {value === null && <p className="text-sm text-danger-500">Escribe un precio entero entre 1 y 10000.</p>}
      {message && <p className="text-sm font-semibold text-danger-500">{message}</p>}
    </div>
  )
}

function CommissionRow({ saved, onSaved }: { saved: number; onSaved: () => void }) {
  const [text, setText] = useState(String(saved))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const value = parseWhole(text, 0, 100)
  const changed = value !== null && value !== saved

  const save = async () => {
    if (value === null) return
    setBusy(true)
    setMessage(null)
    try {
      await updateCommissionPercent(value)
      onSaved()
    } catch (e) {
      setMessage((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
      <p className="font-bold text-brand-700">Comisión de la plataforma</p>
      <p className="text-sm text-slate-500">
        Porcentaje que MecaniApp cobraría sobre cada servicio completado. Por ahora solo se usa para el
        cálculo estimado del resumen: la app todavía no procesa pagos.
      </p>
      <div className="flex items-center gap-2">
        <input type="number" min={0} max={100} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        <span className="font-semibold text-slate-500">%</span>
        <Button disabled={!changed || busy} onClick={save}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </div>
      {value === null && <p className="text-sm text-danger-500">Escribe un porcentaje entero entre 0 y 100.</p>}
      {message && <p className="text-sm font-semibold text-danger-500">{message}</p>}
    </section>
  )
}
