// Preferencias de interfaz de ESTE dispositivo (tema, densidad, tamaño, forma,
// menú y paneles). No son datos del club: no entran en la copia de seguridad
// y cada persona/pantalla tiene las suyas.

const KEY = 'nexo:ui'

export const DEFAULT_UI = {
  tema: 'auto', // auto | claro | oscuro
  densidad: 'comoda', // comoda | compacta
  escala: 100, // % del tamaño del contenido
  esquinas: 'normal', // suave | normal | recta
  menu: { ocultas: [], orden: [], favoritos: [], fijadas: [] },
  modoMenu: 'esencial', // esencial (adaptativo) | completo
  paneles: {}, // perspectiva -> [{ id, visible }]
}

export function getUiPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { ...DEFAULT_UI, ...raw, menu: { ...DEFAULT_UI.menu, ...(raw.menu || {}) }, paneles: { ...(raw.paneles || {}) } }
  } catch {
    return DEFAULT_UI
  }
}

export function setUiPrefs(patch) {
  const next = { ...getUiPrefs(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Sin almacenamiento las preferencias duran la sesión.
  }
  window.dispatchEvent(new CustomEvent('nexo:ui', { detail: next }))
  return next
}

export function temaEfectivo(prefs, sistemaOscuro) {
  if (prefs.tema === 'oscuro') return 'oscuro'
  if (prefs.tema === 'claro') return 'claro'
  return sistemaOscuro ? 'oscuro' : 'claro'
}

export function aplicarUi(prefs) {
  const root = document.documentElement
  const oscuro = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  root.dataset.theme = temaEfectivo(prefs, oscuro)
  root.dataset.density = prefs.densidad
  root.dataset.corners = prefs.esquinas
  root.style.setProperty('--ui-zoom', String((Number(prefs.escala) || 100) / 100))
}

// Orden y visibilidad del menú: respeta el orden guardado y añade al final
// lo que no estuviera (secciones nuevas tras una actualización).
export function aplicarMenu(grupos, menu) {
  const ocultas = new Set(menu.ocultas || [])
  return grupos.map((g) => {
    const orden = menu.orden || []
    const items = [...g.items].sort((a, b) => {
      const ia = orden.indexOf(a.id)
      const ib = orden.indexOf(b.id)
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib)
    })
    return { ...g, items: items.filter((i) => !ocultas.has(i.id)) }
  }).filter((g) => g.items.length > 0)
}

// Bloques del panel Hoy para una perspectiva: orden y visibilidad guardados,
// con los bloques nuevos añadidos al final.
export function bloquesPanel(catalogo, guardados) {
  const lista = Array.isArray(guardados) ? guardados.filter((g) => catalogo.some((c) => c.id === g.id)) : []
  catalogo.forEach((c) => {
    if (!lista.some((g) => g.id === c.id)) lista.push({ id: c.id, visible: c.porDefecto !== false })
  })
  return lista
}
