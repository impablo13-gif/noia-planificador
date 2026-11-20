// Gestión de plantilla: profundidad por puestos, caducidades de documentos y
// planificación de la próxima temporada por edad. Lógica pura.

export const MINIMOS_PUESTO_POR_DEFECTO = { Portero: 2, Cierre: 2, Ala: 4, 'Pívot': 2 }

// Agrupa los puestos mixtos en su puesto principal para la profundidad.
function puestoBase(p) {
  if (p === 'Ala-Cierre') return 'Cierre'
  if (p === 'Ala-Pívot') return 'Pívot'
  return p
}

export function profundidad(players, disponibilidadPorId, minimos = MINIMOS_PUESTO_POR_DEFECTO) {
  return Object.keys(minimos).map((puesto) => {
    const delPuesto = players.filter((p) => puestoBase(p.posicion) === puesto)
    const disponibles = delPuesto.filter((p) => (disponibilidadPorId[p.id] || 'disponible') !== 'no_disponible')
    const minimo = Number(minimos[puesto]) || 0
    return { puesto, total: delPuesto.length, disponibles: disponibles.length, minimo, faltan: Math.max(0, minimo - disponibles.length), jugadores: delPuesto }
  })
}

export const DOCUMENTOS = [
  { key: 'licenciaCaduca', label: 'Licencia federativa' },
  { key: 'reconocimientoCaduca', label: 'Reconocimiento médico' },
]

function dias(desdeISO, hastaISO) {
  const [a, b, c] = desdeISO.split('-').map(Number)
  const [d, e, f] = hastaISO.split('-').map(Number)
  return Math.round((Date.UTC(d, e - 1, f) - Date.UTC(a, b - 1, c)) / 86400000)
}

// Documentos caducados o que caducan en los próximos `margen` días, y
// menores sin autorización marcada.
export function avisosDocumentos(players, hoyISO, margen = 30) {
  const out = []
  players.forEach((p) => {
    DOCUMENTOS.forEach((doc) => {
      const fecha = p[doc.key]
      if (!fecha) return
      const d = dias(hoyISO, fecha)
      if (d < 0) out.push({ playerId: p.id, nombre: p.nombre, documento: doc.label, fecha, dias: d, estado: 'caducado' })
      else if (d <= margen) out.push({ playerId: p.id, nombre: p.nombre, documento: doc.label, fecha, dias: d, estado: 'pronto' })
    })
    if (p.fechaNacimiento && edadEn(p.fechaNacimiento, hoyISO) < 18 && !p.autorizacionMenor) {
      out.push({ playerId: p.id, nombre: p.nombre, documento: 'Autorización de menor', fecha: null, dias: null, estado: 'falta' })
    }
  })
  return out.sort((a, b) => (a.dias ?? -9999) - (b.dias ?? -9999))
}

export function edadEn(nacimientoISO, enISO) {
  const [y, m, d] = nacimientoISO.split('-').map(Number)
  const [Y, M, D] = enISO.split('-').map(Number)
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0)
}

// Próxima temporada: año de nacimiento de cada jugador y si sigue en la
// categoría. `anioMinimo` = año de nacimiento más antiguo admitido en la
// categoría la temporada que viene (lo fija el entrenador según su
// reglamento); sin él solo se informa de la edad.
export function proximaTemporada(players, anioMinimo, inicioProximaISO) {
  return players
    .filter((p) => p.fechaNacimiento)
    .map((p) => {
      const anio = Number(p.fechaNacimiento.slice(0, 4))
      return { player: p, anio, edad: edadEn(p.fechaNacimiento, inicioProximaISO), sale: anioMinimo ? anio < Number(anioMinimo) : false }
    })
    .sort((a, b) => a.anio - b.anio)
}
