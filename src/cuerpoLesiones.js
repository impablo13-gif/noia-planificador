// Mapa del cuerpo para Lesiones: zonas, y cómo se cruzan las lesiones con cada
// región pintada. Lógica pura. `lado` es opcional: una lesión sin lado cuenta
// en los dos lados, y las zonas centrales (pecho, espalda…) no tienen lado.

export const ZONAS_CUERPO = [
  'Cabeza', 'Cuello', 'Hombro', 'Pecho', 'Brazo', 'Codo', 'Antebrazo', 'Mano', 'Abdomen', 'Espalda', 'Lumbar',
  'Cadera', 'Ingle', 'Glúteo', 'Muslo', 'Isquios', 'Rodilla', 'Espinilla', 'Gemelo', 'Tobillo', 'Pie',
]
// «Otra» sigue existiendo para lo que no cabe en el mapa.
export const ZONAS_LESION = [...ZONAS_CUERPO, 'Otra']
export const LADOS = ['Derecho', 'Izquierdo']

const orden = { ninguna: 0, alta: 1, recuperacion: 2, activa: 3 }
const claveEstado = (e) => (e === 'Activa' ? 'activa' : e === 'En recuperación' ? 'recuperacion' : 'alta')

// Lesiones que afectan a una región (zona + lado de la región; lado null = central).
export function lesionesDeRegion(injuries, zona, lado = null) {
  return injuries.filter((i) => i.zona === zona && (!lado || !i.lado || i.lado === lado))
}

// Estado de una región: el peor de sus lesiones (activa > recuperación > alta)
// y los contadores para el tooltip. `soloActuales` ignora las altas.
export function estadoRegion(injuries, zona, lado = null, { soloActuales = false } = {}) {
  const todas = lesionesDeRegion(injuries, zona, lado)
  const lista = soloActuales ? todas.filter((i) => i.estado !== 'De alta') : todas
  const activas = lista.filter((i) => i.estado === 'Activa').length
  const recuperacion = lista.filter((i) => i.estado === 'En recuperación').length
  const altas = lista.filter((i) => i.estado === 'De alta').length
  const peor = lista.reduce((m, i) => (orden[claveEstado(i.estado)] > orden[m] ? claveEstado(i.estado) : m), 'ninguna')
  return { estado: peor, activas, recuperacion, altas, total: lista.length, lista }
}

// Zonas más repetidas (todas las lesiones): para ver dónde se lesiona el grupo.
export function zonasFrecuentes(injuries, max = 5) {
  const m = {}
  injuries.forEach((i) => { if (i.zona) m[i.zona] = (m[i.zona] || 0) + 1 })
  return Object.entries(m).map(([zona, n]) => ({ zona, n })).sort((a, b) => b.n - a.n || a.zona.localeCompare(b.zona)).slice(0, max)
}
