// Mapa para elegir la ubicación de la asistencia: tocando el mapa o con el GPS real del navegador.
import { LocateFixed } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { SANTA_CRUZ_CENTER } from '../data/constants'
import Button from './Button'

export interface LatLng {
  lat: number
  lng: number
}

interface MapPickerProps {
  value: LatLng | null
  onChange: (point: LatLng) => void
  hint?: string // texto de ayuda cuando todavía no hay punto elegido
}

// Escucha los toques sobre el mapa y avisa al componente padre.
function ClickHandler({ onChange }: { onChange: (point: LatLng) => void }) {
  useMapEvents({
    click(event) {
      onChange({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

// Mueve la vista del mapa cuando cambia el punto elegido.
function Recenter({ value }: { value: LatLng | null }) {
  const map = useMap()
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], map.getZoom())
  }, [value, map])
  return null
}

export default function MapPicker({
  value, onChange, hint = 'Toca el mapa para marcar dónde está tu vehículo.',
}: MapPickerProps) {
  const [message, setMessage] = useState<string | null>(null)

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setMessage('Tu navegador no soporta GPS. Toca el mapa para elegir el punto.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setMessage(null)
        onChange({ lat: position.coords.latitude, lng: position.coords.longitude })
      },
      () => setMessage('No se pudo obtener tu ubicación. Toca el mapa para elegir el punto manualmente.'),
    )
  }

  const center = value ?? SANTA_CRUZ_CENTER

  return (
    <div className="space-y-3">
      <Button variant="secondary" fullWidth onClick={useMyLocation}>
        <span className="flex items-center justify-center gap-2">
          <LocateFixed size={22} /> Usar mi ubicación
        </span>
      </Button>
      {message && <p className="text-sm text-danger-500">{message}</p>}
      <div className="h-72 overflow-hidden rounded-3xl border border-slate-200">
        <MapContainer center={[center.lat, center.lng]} zoom={15} className="h-full w-full">
          <TileLayer
            attribution="&copy; colaboradores de OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onChange={onChange} />
          <Recenter value={value} />
          {value && (
            <CircleMarker
              center={[value.lat, value.lng]}
              radius={12}
              pathOptions={{ color: '#f97316', fillColor: '#f97316', fillOpacity: 0.6 }}
            />
          )}
        </MapContainer>
      </div>
      <p className="text-sm text-slate-500">
        {value
          ? `Punto elegido: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
          : hint}
      </p>
    </div>
  )
}
