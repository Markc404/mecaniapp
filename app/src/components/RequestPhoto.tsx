// Muestra la foto de la avería guardada en Supabase Storage.
// Recibe la RUTA (no una URL): pide a Supabase un enlace firmado temporal y con él muestra la imagen.
// Si quien mira no tiene permiso para ver la solicitud, Supabase no entrega el enlace.
import { useAsyncData } from '../hooks/useAsyncData'
import { fetchPhotoUrl } from '../services/photos'

export default function RequestPhoto({ path }: { path: string }) {
  const { data: url, error, loading } = useAsyncData(() => fetchPhotoUrl(path), [path])

  if (loading) return <p className="text-sm text-slate-500">Cargando foto…</p>
  if (error || !url) return <p className="text-sm text-danger-500">{error ?? 'No se pudo cargar la foto.'}</p>

  return (
    // Tocar la foto la abre en grande en otra pestaña.
    <a href={url} target="_blank" rel="noreferrer">
      <img src={url} alt="Foto de la avería" className="h-48 w-full rounded-2xl object-cover" />
    </a>
  )
}
