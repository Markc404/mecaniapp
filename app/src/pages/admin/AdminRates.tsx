import { useApp } from '../../context/AppContext'

export default function AdminRates() {
  const { serviceCategories, updateCategoryPrice, commissionPercent, setCommissionPercent } = useApp()

  return (
    <>
      <h1 className="text-2xl font-extrabold text-brand-700">Tarifas y comisión</h1>
      <p className="text-sm text-slate-600">
        Los precios no están fijos en el código: se editan desde aquí. El cambio se aplica a las
        solicitudes nuevas, no a las ya creadas.
      </p>

      <section className="space-y-3">
        {serviceCategories.map((category) => (
          <div key={category.id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <p className="font-bold text-brand-700">{category.name}</p>
              <p className="text-sm text-slate-500">{category.services.join(' · ')}</p>
            </div>
            <label className="flex items-center gap-2">
              <span className="font-semibold text-slate-500">Bs</span>
              <input
                type="number"
                min={0}
                value={category.basePrice}
                onChange={(e) => updateCategoryPrice(category.id, Math.max(0, Number(e.target.value)))}
                className="w-28 rounded-xl border border-slate-300 p-3 text-right text-lg font-bold"
              />
            </label>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="font-bold text-brand-700">Comisión de la plataforma</p>
        <p className="mb-3 text-sm text-slate-500">
          Porcentaje que MecaniApp cobra sobre cada servicio completado.
        </p>
        <label className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            max={100}
            value={commissionPercent}
            onChange={(e) => setCommissionPercent(Math.min(100, Math.max(0, Number(e.target.value))))}
            className="w-28 rounded-xl border border-slate-300 p-3 text-right text-lg font-bold"
          />
          <span className="font-semibold text-slate-500">%</span>
        </label>
      </section>
    </>
  )
}
