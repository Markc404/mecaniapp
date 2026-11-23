// Mapa de solo lectura: muestra dónde está el cliente y, si se pasa, dónde está el mecánico.
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from './MapPicker'

interface LocationMapProps {
  client: LatLng
  mechanic?: LatLng
}

export default function LocationMap({ client, mechanic }: LocationMapProps) {
  return (
    <div className="h-56 overflow-hidden rounded-3xl border border-slate-200">
      <MapContainer center={[client.lat, client.lng]} zoom={14} className="h-full w-full">
        <TileLayer
          attribution="&copy; colaboradores de OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker center={[client.lat, client.lng]} radius={12}
          pathOptions={{ color: '#f97316', fillColor: '#f97316', fillOpacity: 0.7 }}>
          <Tooltip permanent>Cliente</Tooltip>
        </CircleMarker>
        {mechanic && (
          <CircleMarker center={[mechanic.lat, mechanic.lng]} radius={10}
            pathOptions={{ color: '#0f3b4c', fillColor: '#0f3b4c', fillOpacity: 0.7 }}>
            <Tooltip permanent>Tú</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  )
}
