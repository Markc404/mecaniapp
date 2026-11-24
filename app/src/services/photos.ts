// Fotos de la avería en Supabase Storage (bucket privado "request-photos").
//
//   compressPhoto      -> reduce la foto en el teléfono ANTES de subirla
//   uploadRequestPhoto -> la sube a la carpeta del cliente y devuelve su RUTA
//   fetchPhotoUrl      -> pide un enlace firmado (temporal) para mostrarla
//
// Seguridad (vive en la base, ver migración 000600_fotos):
//   - Solo se puede subir a la carpeta con tu propio id; nadie puede reemplazar ni borrar fotos.
//   - Solo ve la foto quien puede ver la solicitud (cliente, mecánicos que la atienden, admin).
//   - El bucket es privado: sin enlace firmado, la foto no se puede abrir.
import { supabase } from './supabaseClient'

const BUCKET = 'request-photos'
const MAX_SIDE_PX = 1280 // lado mayor de la foto final (suficiente para ver una llanta o batería)
const JPEG_QUALITY = 0.8 // 80 %: casi no se nota la diferencia y pesa mucho menos
const LINK_SECONDS = 60 * 60 // el enlace firmado caduca en 1 hora

// Una foto de celular pesa 3-8 MB. Se redibuja en un <canvas> más pequeño y se guarda como JPEG:
// queda en unos 150-400 KB. Menos datos móviles para el cliente y subida más rápida.
export async function compressPhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo elegido no es una imagen.')

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file) // respeta la orientación de la foto (EXIF)
  } catch {
    throw new Error('No se pudo leer la foto. Prueba con otra imagen (JPG o PNG).')
  }

  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height)) // nunca agrandar
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo preparar la foto.'))),
      'image/jpeg',
      JPEG_QUALITY,
    ),
  )
}

// Devuelve la ruta guardada, por ejemplo "6f1c…/9a2b….jpg". El nombre es aleatorio (UUID) para que
// dos fotos nunca choquen y para que no se pueda adivinar.
export async function uploadRequestPhoto(clientId: string, photo: Blob): Promise<string> {
  const path = `${clientId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, photo, { contentType: 'image/jpeg', upsert: false })
  if (error) {
    console.error('Error de Storage:', error.message)
    throw new Error('No se pudo enviar la foto. Revisa tu internet o envía la solicitud sin foto.')
  }
  return path
}

export async function fetchPhotoUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS)
  if (error || !data) {
    console.error('Error de Storage:', error?.message)
    throw new Error('No se pudo cargar la foto.')
  }
  return data.signedUrl
}
