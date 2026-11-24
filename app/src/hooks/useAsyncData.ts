// Hook reutilizable: "carga estos datos de Supabase y avísame cuando lleguen".
// Lo usan las pantallas que leen de la base (solicitudes, vehículos...).
//
//   const { data, error, loading, reload } = useAsyncData(() => fetchRequest(id), [id])
//
//   data     -> los datos (null mientras llegan la primera vez)
//   error    -> mensaje en español si algo falló
//   loading  -> true solo en la PRIMERA carga (para mostrar "Cargando…")
//   reload() -> volver a pedir los datos (después de guardar algo, o cada cierto tiempo)
import { useCallback, useEffect, useRef, useState } from 'react'

interface LoadState<T> {
  depsKey: string // para qué parámetros se cargó (por ejemplo, el id de la solicitud)
  data: T | null
  error: string | null
}

export function useAsyncData<T>(load: () => Promise<T>, deps: unknown[]) {
  const depsKey = JSON.stringify(deps)
  const [version, setVersion] = useState(0) // subirlo = volver a cargar
  const [state, setState] = useState<LoadState<T> | null>(null)

  // La función de carga cambia en cada render (es una función nueva); guardamos siempre la última
  // en una referencia para no volver a cargar en cada render, solo cuando cambian los parámetros.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let cancelled = false // si cambian los parámetros antes de que llegue la respuesta, se ignora
    loadRef.current()
      .then((data) => !cancelled && setState({ depsKey, data, error: null }))
      .catch((error: Error) => !cancelled && setState({ depsKey, data: null, error: error.message }))
    return () => {
      cancelled = true
    }
    // Se vuelve a cargar solo cuando cambian los parámetros (depsKey) o se pide reload() (version).
  }, [depsKey, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const current = state?.depsKey === depsKey ? state : null // nunca mostrar datos de otros parámetros

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: current === null,
    reload,
  }
}
