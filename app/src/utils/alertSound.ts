// Sonido y vibración de alerta DENTRO de la app (cuando el mecánico la tiene abierta).
// Con la app cerrada o en segundo plano, el aviso lo da el sistema (push, public/sw.js).
//
// Los navegadores no dejan sonar nada hasta que el usuario toca la pantalla al menos una vez
// (política de "autoplay"). Por eso unlockAlertSound() se llama en el primer toque y en el
// interruptor "Disponible": "despierta" el audio para poder sonar después sin otro toque.
let audio: AudioContext | null = null

export function unlockAlertSound(): void {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch {
    // Navegador sin Web Audio: queda solo la vibración y el aviso en pantalla.
  }
}

// Tres pitidos alternados (880 Hz / 660 Hz), como una alarma corta, y tres vibraciones.
export function playAlert(): void {
  navigator.vibrate?.([300, 150, 300, 150, 300]) // solo Android; en iPhone se ignora
  if (!audio || audio.state !== 'running') return
  const start = audio.currentTime
  for (let i = 0; i < 3; i++) {
    const t = start + i * 0.35
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.type = 'square'
    tone.frequency.value = i % 2 === 0 ? 880 : 660
    volume.gain.setValueAtTime(0.0001, t)
    volume.gain.exponentialRampToValueAtTime(0.35, t + 0.02) // subida rápida
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.3) // bajada: sin "clic" al cortar
    tone.connect(volume).connect(audio.destination)
    tone.start(t)
    tone.stop(t + 0.32)
  }
}
