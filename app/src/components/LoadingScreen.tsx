// Pantalla de espera mientras Supabase confirma si hay una sesión guardada y lee el perfil.
// Sin ella, al recargar la página la app creería por un instante que no hay sesión y
// mandaría al usuario al login aunque sí haya iniciado sesión.
export default function LoadingScreen() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4" role="status">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-action-500" />
      <p className="font-semibold text-slate-600">Cargando…</p>
    </main>
  )
}
