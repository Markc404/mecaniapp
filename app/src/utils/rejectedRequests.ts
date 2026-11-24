// Solicitudes que el mecánico tocó "Rechazar". Rechazar NO cambia nada en la base: la solicitud
// sigue buscando mecánico para los demás. Solo se oculta de la lista de ESTE mecánico, en ESTE
// teléfono (se guarda en el almacenamiento local del navegador, localStorage).
const keyFor = (mechanicId: string) => `mecaniapp:rechazadas:${mechanicId}`

export function getRejectedIds(mechanicId: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(mechanicId)) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return [] // dato dañado: se empieza de cero
  }
}

export function addRejectedId(mechanicId: string, requestId: string): void {
  const ids = getRejectedIds(mechanicId)
  if (!ids.includes(requestId)) localStorage.setItem(keyFor(mechanicId), JSON.stringify([...ids, requestId]))
}
