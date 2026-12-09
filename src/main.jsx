import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/oswald/500.css'
import '@fontsource/oswald/600.css'
import '@fontsource/oswald/700.css'
import './index.css'
import './ecosystem.css'
import './themes.css'
import App from './App.jsx'
import { prepararInstalacion } from './appInstalable.js'
import { purgarOtrosEquipos } from './marca.js'
purgarOtrosEquipos()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// App instalable y sin conexión (solo en la versión construida).
prepararInstalacion()
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}))
}

// Actualización de la app instalada: una ventana de escritorio puede estar
// abierta días sin recargarse. Al volver a ella (y cada 30 min) se compara el
// JS cargado con el de la web; si cambió, se recarga sola.
if (import.meta.env.PROD) {
  const actual = document.querySelector('script[type="module"][src*="assets/index-"]')?.getAttribute('src')?.split('/').pop()
  const buscarNueva = async () => {
    try {
      const html = await fetch(`${import.meta.env.BASE_URL}?v=${Date.now()}`, { cache: 'no-store' }).then((r) => r.text())
      const nuevo = html.match(/assets\/(index-[^"']+\.js)/)?.[1]
      if (actual && nuevo && nuevo !== actual) location.reload()
    } catch { /* sin conexión: se queda como está */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) buscarNueva() })
  setInterval(buscarNueva, 30 * 60 * 1000)
}
