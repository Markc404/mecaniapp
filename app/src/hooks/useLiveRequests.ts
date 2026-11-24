// TIEMPO REAL: "avísame en cuanto cambie una solicitud".
// Supabase Realtime envía un aviso al navegador cada vez que se crea o modifica una fila de
// service_requests. El aviso solo llega a quien tiene permiso de VER esa fila (respeta RLS).
// Al recibirlo, la pantalla vuelve a leer los datos (onChange).
//
//   const live = useLiveRequests({ key: 'estado', filter: `id=eq.${id}`, enabled: true, onChange: reload })
//
// Respaldo: además se consulta cada 60 s, por si se cortó la conexión o por un caso que Realtime
// no avisa: cuando una fila DEJA de ser visible para ti (por ejemplo, otro mecánico tomó la
// solicitud), ya no tienes permiso de verla y por eso tampoco te llega el aviso.
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../services/supabaseClient'

const FALLBACK_MS = 60_000

interface Options {
  key: string // nombre corto para identificar el canal (solo para depurar)
  filter?: string // opcional, por ejemplo "id=eq.<id>" para escuchar una sola solicitud
  enabled: boolean // false = no escuchar (por ejemplo, una solicitud ya terminada)
  onChange: () => void
}

// Devuelve true mientras la conexión en vivo está activa (para mostrarlo en pantalla).
export function useLiveRequests({ key, filter, enabled, onChange }: Options): boolean {
  const [live, setLive] = useState(false)

  // Guardar siempre la última función, sin volver a suscribirse en cada render.
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  })

  // Suscripción a Realtime.
  useEffect(() => {
    if (!enabled) return
    const channel = supabase
      .channel(`solicitudes-${key}-${crypto.randomUUID()}`) // nombre único por pantalla abierta
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'service_requests', ...(filter ? { filter } : {}) },
        () => onChangeRef.current(),
      )
      .subscribe((status) => setLive(status === 'SUBSCRIBED'))
    return () => {
      setLive(false)
      supabase.removeChannel(channel) // al salir de la pantalla, cerrar la conexión
    }
  }, [key, filter, enabled])

  // Respaldo: consultar cada 60 s.
  useEffect(() => {
    if (!enabled) return
    const timer = setInterval(() => onChangeRef.current(), FALLBACK_MS)
    return () => clearInterval(timer)
  }, [enabled])

  return enabled && live
}
