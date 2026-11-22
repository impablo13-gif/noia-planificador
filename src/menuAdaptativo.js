// Menú adaptativo («modo esencial»): muestra lo esencial y lo que has usado
// en el último mes; el resto queda a un clic («Más»). Nunca borra nada y se
// puede pasar a «completo» cuando quieras. Lógica pura + registro de uso
// local (este dispositivo).

const CLAVE_USO = 'nexo:uso'
export const DIAS_RECIENTE = 30

export const ESENCIALES = new Set(['minexo', 'calendario', 'plantilla', 'asistencia', 'bienestar', 'lesiones', 'estadisticas', 'analisis', 'rivales', 'tareas', 'playbook', 'herramientas'])
// Pestañas secundarias esenciales (además de la principal de cada sección).
export const SUB_ESENCIALES = new Set(['jornada', 'pista', 'diario', 'sesiones', 'contenidos', 'informes', 'juego', 'movimientos', 'carga', 'rival-ficha', 'documentos', 'importar-docs'])

export function leerUso() {
  try { return JSON.parse(localStorage.getItem(CLAVE_USO) || '{}') } catch { return {} }
}

export function registrarUso(id, ahora = new Date()) {
  if (!id) return
  const uso = leerUso()
  const x = uso[id] || { n: 0 }
  uso[id] = { n: x.n + 1, ultimo: ahora.toISOString().slice(0, 10) }
  try { localStorage.setItem(CLAVE_USO, JSON.stringify(uso)) } catch { /* sin almacenamiento */ }
}

function dias(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

export const usadoReciente = (uso, id, hoy) => !!(uso[id]?.ultimo && dias(uso[id].ultimo, hoy) <= DIAS_RECIENTE)

// Secciones del menú lateral: { visibles: grupos, mas: [items] }.
export function menuEsencial(grupos, { uso = {}, hoy, actual = '', padreActual = '', fijadas = [] }) {
  const mas = []
  const visibles = grupos.map((g) => {
    const items = g.items.filter((i) => {
      const ok = ESENCIALES.has(i.id) || usadoReciente(uso, i.id, hoy) || i.id === actual || i.id === padreActual || fijadas.includes(i.id)
      if (!ok) mas.push(i)
      return ok
    })
    return { ...g, items }
  }).filter((g) => g.items.length)
  return { visibles, mas }
}

// Pestañas de una sección: la principal siempre; el resto si es esencial,
// usada en el último mes, la actual o fijada.
export function pestanasEsenciales(subs, { uso = {}, hoy, actual = '', fijadas = [] }) {
  const visibles = []
  const mas = []
  subs.forEach((s, i) => {
    if (i === 0 || SUB_ESENCIALES.has(s.id) || usadoReciente(uso, s.id, hoy) || s.id === actual || fijadas.includes(s.id)) visibles.push(s)
    else mas.push(s)
  })
  return { visibles, mas }
}
