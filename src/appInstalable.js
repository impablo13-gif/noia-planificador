// Instalar Nexo como app (PWA): en Chrome/Edge (ordenador y Android) el
// navegador ofrece instalarla; en iPhone/iPad se hace desde Compartir →
// «Añadir a pantalla de inicio».
let aviso = null
const oyentes = new Set()

export function prepararInstalacion() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    aviso = e
    oyentes.forEach((f) => f(true))
  })
  window.addEventListener('appinstalled', () => { aviso = null; oyentes.forEach((f) => f(false)) })
}

export const puedeInstalar = () => !!aviso
export const esInstalada = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
export const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
export function alCambiarInstalable(f) { oyentes.add(f); return () => oyentes.delete(f) }

export async function instalar() {
  if (!aviso) return false
  aviso.prompt()
  const r = await aviso.userChoice
  aviso = null
  return r.outcome === 'accepted'
}
