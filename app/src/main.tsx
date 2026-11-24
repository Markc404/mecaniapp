import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: registrar el service worker (public/sw.js) para que la app se pueda instalar en el celular.
// Solo en la versión compilada (npm run build). En desarrollo (npm run dev) NO se registra,
// porque guardaría copias viejas y no veríamos nuestros cambios al programar.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('No se pudo registrar el service worker:', error)
    })
  })
}
