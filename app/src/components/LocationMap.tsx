// Mapa de solo lectura: muestra dónde está el cliente y, si se pasa, dónde está el mecánico.
// Con los dos puntos, el mapa ajusta solo el zoom para que ambos se vean (fitBounds),
// sin importar la distancia ni el tamaño de la pantalla.
import { useEffect } from 'react'
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from './MapPicker'

interface LocationMapProps {
  client: LatLng
  mechanic?: LatLng
}

// Encuadra el mapa: si hay dos puntos, los muestra a ambos con margen; si hay uno, se centra en él.
function FitPoints({ client, mechanic }: LocationMapProps) {
  const map = useMap()
  // Se usan los números (no los objetos) para que el mapa solo se reencuadre si un punto se mueve,
  // y no cada vez que la pantalla se vuelve a dibujar (por ejemplo, al llegar un aviso en vivo).
  const { lat, lng } = client
  const mLat = mechanic?.lat
  const mLng = mechanic?.lng
  useEffect(() => {
    if (mLat !== undefined && mLng !== undefined) {
      map.fitBounds(
        [[lat, lng], [mLat, mLng]],
        { padding: [40, 40], maxZoom: 16 }, // margen para que las etiquetas no queden en el borde
      )
    } else {
      map.setView([lat, lng], 14)
    }
  }, [map, lat, lng, mLat, mLng])
  return null
}

export default function LocationMap({ client, mechanic }: LocationMapProps) {
  return (
    <div className="h-56 overflow-hidden rounded-3xl border border-slate-200">
      <MapContainer center={[client.lat, client.lng]} zoom={14} className="h-full w-full">
        <TileLayer
          attribution="&copy; colaboradores de OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitPoints client={client} mechanic={mechanic} />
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
