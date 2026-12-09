// Sugerencias: todo lo que Nexo propone es opcional. Cada sugerencia se puede
// descartar (no vuelve a salir) y cada módulo de sugerencias se puede apagar
// entero. Se guarda en este dispositivo; nada obliga a hacer nada.

const CLAVE = 'nexo:sugerencias'

export const MODULOS_SUGERENCIAS = [
  { id: 'planReal', label: 'Planificado frente a hecho' },
  { id: 'relaciones', label: 'Trabajo y resultados' },
  { id: 'convocatoria', label: 'Avisos de convocatoria' },
  { id: 'objetivos', label: 'Ideas de objetivos individuales' },
  { id: 'copias', label: 'Recordatorio de copia de seguridad' },
]

function leer() {
  try { return { descartadas: {}, apagados: [], ...JSON.parse(localStorage.getItem(CLAVE) || '{}') } } catch { return { descartadas: {}, apagados: [] } }
}

function escribir(v) {
  try { localStorage.setItem(CLAVE, JSON.stringify(v)) } catch { /* sin almacenamiento: no pasa nada */ }
}

export function moduloActivo(id) {
  return !leer().apagados.includes(id)
}

export function setModuloActivo(id, activo) {
  const v = leer()
  v.apagados = activo ? v.apagados.filter((x) => x !== id) : [...new Set([...v.apagados, id])]
  escribir(v)
}

export function estaDescartada(clave) {
  return !!leer().descartadas[clave]
}

export function descartar(clave) {
  const v = leer()
  v.descartadas[clave] = new Date().toISOString().slice(0, 10)
  // no acumular para siempre: se guardan las 400 más recientes
  const entradas = Object.entries(v.descartadas).sort((a, b) => (a[1] < b[1] ? 1 : -1)).slice(0, 400)
  v.descartadas = Object.fromEntries(entradas)
  escribir(v)
}

export function filtrarDescartadas(items) {
  const d = leer().descartadas
  return items.filter((x) => !d[x.clave])
}
