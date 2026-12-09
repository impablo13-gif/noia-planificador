// Pizarra: sistemas y ABP listos para cargar, ayudas visuales (líneas de
// pase, sombras, distancias, descompensaciones) e importación de jugadas
// reales desde el tracking de Atalaya V2. Todo opcional: la pizarra funciona
// igual sin usar nada de esto. Lógica pura (sin React).
import { PISTA, nuevaAccion, pid, posicionesFase } from './pizarraEngine.js'

// ---------- Sistemas y jugadas listos ----------
// Posiciones en metros (pista 40 x 20). El equipo A ataca hacia la derecha.
// Cada plantilla trae fases; las flechas se generan solas a partir de lo que
// se mueve entre una fase y la siguiente.
const P = (x, y) => ({ x, y })

const BASE_B_121 = { b0: P(38.5, 10), b1: P(33, 10), b2: P(28, 5.5), b3: P(28, 14.5), b4: P(23, 10) }

const OFENSIVAS = {
  '3-1': {
    nombre: 'Ataque 3-1',
    grupo: 'Ataque',
    descripcion: 'Cierre, dos alas abiertas y pívot fijado. Rotación del cierre por la banda y pase al pívot.',
    fases: [
      { nombre: 'Posición', pos: { a0: P(1.5, 10), a1: P(15, 10), a2: P(23, 3), a3: P(23, 17), a4: P(34, 10), ball: P(15.6, 10.6), ...BASE_B_121 } },
      { nombre: 'Pase a la banda', pos: { ball: P(23, 3.8), a1: P(19, 6) } },
      { nombre: 'Paralela y pívot', pos: { a2: P(30, 2.5), a1: P(22, 4), a3: P(18, 12), ball: P(33.4, 9.6), b2: P(29, 4) } },
    ],
  },
  '4-0': {
    nombre: 'Ataque 4-0',
    grupo: 'Ataque',
    descripcion: 'Cuatro en línea de pase, sin pívot: amplitud y rupturas a la espalda.',
    fases: [
      { nombre: 'Posición', pos: { a0: P(1.5, 10), a1: P(19, 6.5), a2: P(19, 13.5), a3: P(28, 2.5), a4: P(28, 17.5), ball: P(19.6, 7.1), ...BASE_B_121 } },
      { nombre: 'Pase y ruptura', pos: { ball: P(19.4, 13), a3: P(34, 6), a1: P(24, 8) } },
    ],
  },
  '2-2': {
    nombre: 'Ataque 2-2',
    grupo: 'Ataque',
    descripcion: 'Dos atrás y dos arriba: paralelas y diagonales.',
    fases: [
      { nombre: 'Posición', pos: { a0: P(1.5, 10), a1: P(17, 6), a2: P(17, 14), a3: P(30, 5), a4: P(30, 15), ball: P(17.6, 6.6), ...BASE_B_121 } },
      { nombre: 'Diagonal', pos: { ball: P(29.4, 14.4), a1: P(25, 9), a4: P(33, 13) } },
    ],
  },
  '5x4': {
    nombre: 'Portero-jugador 5x4',
    grupo: 'Superioridad',
    descripcion: '3-2 con el portero como quinto jugador de campo.',
    fases: [
      { nombre: 'Posición', pos: { a0: P(20, 10), a1: P(25, 3), a2: P(25, 17), a3: P(33, 6), a4: P(33, 14), ball: P(20.6, 10.6), b0: P(38.5, 10), b1: P(31, 10), b2: P(29, 5), b3: P(29, 15), b4: P(35, 10) } },
      { nombre: 'Circulación', pos: { ball: P(25.4, 3.6), b2: P(27, 4) } },
      { nombre: 'Segundo palo', pos: { ball: P(32.6, 14.2), a4: P(36, 13), b3: P(33, 13) } },
    ],
  },
  SE: {
    nombre: 'SE ofensivo',
    grupo: 'ABP',
    descripcion: 'Predisposición a un saque de esquina a favor: sacador, bloqueo y llegadas.',
    fases: [
      { nombre: 'Predisposición', pos: { a0: P(1.5, 10), a2: P(39.7, 19.6), a1: P(30, 12), a3: P(34, 8), a4: P(36.5, 13.5), ball: P(39.3, 19.3), b0: P(38.5, 10), b1: P(36, 12), b2: P(35, 8.5), b3: P(33, 15), b4: P(30, 10) } },
      { nombre: 'Bloqueo y desmarque', pos: { a4: P(35.5, 11.5), a3: P(33, 12), b2: P(34.5, 10) } },
      { nombre: 'Pase y remate', pos: { ball: P(33.2, 12.2) } },
    ],
  },
  SBC: {
    nombre: 'SBC ofensivo',
    grupo: 'ABP',
    descripcion: 'Predisposición al saque de banda corta (cerca del área rival): sacador, pantalla y apoyo.',
    fases: [
      { nombre: 'Predisposición', pos: { a0: P(1.5, 10), a2: P(33, 20.3), a1: P(25, 13), a3: P(29.5, 10), a4: P(35.5, 14), ball: P(32.6, 19.8), b0: P(38.5, 10), b1: P(34.5, 16), b2: P(30.5, 15.5), b3: P(31, 10.5), b4: P(26, 12) } },
      { nombre: 'Pantalla', pos: { a4: P(31.5, 15.5), a3: P(33, 13) } },
      { nombre: 'Pase y tiro', pos: { ball: P(32.7, 13.3) } },
    ],
  },
}

const DEFENSIVAS = {
  individual: {
    nombre: 'Defensa individual',
    grupo: 'Defensa',
    descripcion: 'Cada uno con su par, en línea de pase y entre par y portería.',
    fases: [{ nombre: 'Emparejados', pos: { a0: P(1.5, 10), b0: P(38.5, 10), b1: P(22, 10), b2: P(14, 4), b3: P(14, 16), b4: P(6, 10), ball: P(21.4, 10.6), a1: P(20, 10), a2: P(12.5, 5), a3: P(12.5, 15), a4: P(5, 10) } }],
  },
  'zona-121': {
    nombre: 'Defensa en zona 1-2-1',
    grupo: 'Defensa',
    descripcion: 'Rombo en campo propio: basculaciones al lado del balón.',
    fases: [
      { nombre: 'Rombo', pos: { a0: P(1.5, 10), a4: P(17, 10), a2: P(11, 5.5), a3: P(11, 14.5), a1: P(6, 10), b0: P(38.5, 10), b1: P(22, 10), b2: P(16, 2.5), b3: P(16, 17.5), b4: P(5, 12), ball: P(21.4, 10.6) } },
      { nombre: 'Basculación', pos: { ball: P(16.4, 3), a4: P(15, 6), a2: P(13, 4), a3: P(10, 11), a1: P(6, 8) } },
    ],
  },
  'presion-112': {
    nombre: 'Presión 1-1-2',
    grupo: 'Defensa',
    descripcion: 'Presión alta: un primer presionante, uno de cobertura y dos cerrando las bandas.',
    fases: [
      { nombre: 'Saque del portero rival', pos: { a0: P(1.5, 10), b0: P(38, 10), b1: P(34, 3.5), b2: P(34, 16.5), b3: P(28, 10), b4: P(21, 10), ball: P(37.4, 10.4), a4: P(34, 10), a1: P(28.5, 10), a2: P(24, 5), a3: P(24, 15) } },
      { nombre: 'Salto a la banda', pos: { ball: P(34, 15.8), a4: P(34.5, 14.5), a3: P(30, 15.5), a1: P(29, 11), a2: P(25, 8) } },
    ],
  },
  'presion-121': {
    nombre: 'Presión 1-2-1',
    grupo: 'Defensa',
    descripcion: 'Presión alta en rombo: cierra pases interiores y obliga al balón largo.',
    fases: [
      { nombre: 'Saque del portero rival', pos: { a0: P(1.5, 10), b0: P(38, 10), b1: P(34, 3.5), b2: P(34, 16.5), b3: P(28, 10), b4: P(21, 10), ball: P(37.4, 10.4), a4: P(34, 10), a2: P(30, 5), a3: P(30, 15), a1: P(23.5, 10) } },
      { nombre: 'Balón al cierre', pos: { ball: P(28.6, 10.4), a1: P(26.5, 10), a4: P(31, 10) } },
    ],
  },
}

// Mismo movimiento pero al revés: los papeles de A y B cambian y la pista se
// refleja (útil para ver la ABP en contra a partir de la de a favor).
export function espejar(pos) {
  const out = {}
  Object.entries(pos).forEach(([id, p]) => {
    const m = id.match(/^([ab])(\d+)$/)
    const nuevo = m ? `${m[1] === 'a' ? 'b' : 'a'}${m[2]}` : id
    out[nuevo] = { ...p, x: Math.round((PISTA.largo - p.x) * 100) / 100 }
  })
  return out
}

const deEnContra = (def, nombre, descripcion) => ({ nombre, grupo: 'ABP', descripcion, fases: def.fases.map((f) => ({ ...f, pos: espejar(f.pos) })) })

export const PLANTILLAS_PIZARRA = {
  ...OFENSIVAS,
  ...DEFENSIVAS,
  'SE-defensivo': deEnContra(OFENSIVAS.SE, 'SE defensivo', 'Predisposición defensiva ante un saque de esquina en contra: marcas, zona y vigilancia.'),
  'SBC-defensivo': deEnContra(OFENSIVAS.SBC, 'SBC defensivo', 'Predisposición defensiva ante un saque de banda corta en contra.'),
}

export const GRUPOS_PLANTILLA = ['Ataque', 'Superioridad', 'Defensa', 'ABP']

// Flechas automáticas: lo que se mueve entre una fase y la siguiente.
function flechasEntre(accion, i) {
  const a = posicionesFase(accion, i)
  const b = posicionesFase(accion, i + 1)
  const out = []
  accion.piezas.forEach((p) => {
    const p1 = a[p.id]
    const p2 = b[p.id]
    if (!p1 || !p2 || Math.hypot(p2.x - p1.x, p2.y - p1.y) < 0.6) return
    out.push({ id: pid('l'), tipo: p.tipo === 'balon' ? 'pase' : 'desplazamiento', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y })
  })
  return out
}

export function accionDesdePlantilla(id) {
  const plantilla = PLANTILLAS_PIZARRA[id]
  if (!plantilla) return null
  const accion = nuevaAccion()
  accion.nombre = plantilla.nombre
  accion.categoria = plantilla.grupo === 'ABP' ? 'ABP' : plantilla.grupo === 'Defensa' ? 'Defensa' : 'Ataque organizado'
  accion.descripcion = plantilla.descripcion
  accion.etiquetas = [plantilla.grupo, id]
  accion.fases = plantilla.fases.map((f, i) => ({
    id: pid('f'),
    nombre: f.nombre,
    duracion: 1.5,
    posiciones: i === 0 ? { ...accion.fases[0].posiciones, ...f.pos } : { ...f.pos },
    flechas: [],
    notas: [],
  }))
  for (let i = 0; i < accion.fases.length - 1; i++) accion.fases[i].flechas = flechasEntre(accion, i)
  return accion
}

// ---------- Ayudas visuales ----------
const distSegmento = (p, a, b) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

// Quién tiene el balón (el jugador más cercano, si está a menos de 2 m).
export function poseedor(accion, pos) {
  const balon = accion.piezas.find((p) => p.tipo === 'balon')
  const b = balon && pos[balon.id]
  if (!b) return null
  let mejor = null
  let dmin = 2
  accion.piezas.forEach((p) => {
    if (p.tipo === 'balon' || p.tipo === 'cono' || !pos[p.id]) return
    const d = Math.hypot(pos[p.id].x - b.x, pos[p.id].y - b.y)
    if (d < dmin) { dmin = d; mejor = p }
  })
  return mejor
}

// Líneas de pase del poseedor a sus compañeros: abiertas o cerradas (un rival
// a menos de `margen` metros de la trayectoria).
export function lineasDePase(accion, pos, margen = 0.9) {
  const yo = poseedor(accion, pos)
  if (!yo) return []
  const origen = pos[yo.id]
  const rivales = accion.piezas.filter((p) => p.equipo && p.equipo !== yo.equipo && pos[p.id])
  return accion.piezas
    .filter((p) => p.equipo === yo.equipo && p.id !== yo.id && pos[p.id] && p.tipo !== 'portero')
    .map((p) => {
      const destino = pos[p.id]
      const cerrada = rivales.some((r) => distSegmento(pos[r.id], origen, destino) < margen)
      return { de: yo.id, a: p.id, x1: origen.x, y1: origen.y, x2: destino.x, y2: destino.y, abierta: !cerrada }
    })
}

// Sombra de cada defensor respecto al balón: zona detrás de él que el balón
// no puede atravesar con un pase raso.
export function sombras(accion, pos, largo = 6) {
  const yo = poseedor(accion, pos)
  const balon = accion.piezas.find((p) => p.tipo === 'balon')
  const b = balon && pos[balon.id]
  if (!yo || !b) return []
  return accion.piezas
    .filter((p) => p.equipo && p.equipo !== yo.equipo && p.tipo !== 'portero' && pos[p.id])
    .map((p) => {
      const d = pos[p.id]
      const ang = Math.atan2(d.y - b.y, d.x - b.x)
      const dist = Math.hypot(d.x - b.x, d.y - b.y) || 1
      const abre = Math.atan2(0.6, dist)
      const r = dist + largo
      return {
        id: p.id,
        puntos: [
          [d.x + Math.cos(ang + Math.PI / 2) * 0.6, d.y + Math.sin(ang + Math.PI / 2) * 0.6],
          [b.x + Math.cos(ang + abre) * r, b.y + Math.sin(ang + abre) * r],
          [b.x + Math.cos(ang - abre) * r, b.y + Math.sin(ang - abre) * r],
          [d.x + Math.cos(ang - Math.PI / 2) * 0.6, d.y + Math.sin(ang - Math.PI / 2) * 0.6],
        ],
      }
    })
}

// Bloque defensivo: profundidad (entre la línea más adelantada y la más
// retrasada), anchura y avisos de compañeros demasiado separados.
export function bloqueDefensivo(accion, pos, { huecoMax = 8 } = {}) {
  const yo = poseedor(accion, pos)
  if (!yo) return null
  const def = accion.piezas.filter((p) => p.equipo && p.equipo !== yo.equipo && p.tipo !== 'portero' && pos[p.id]).map((p) => ({ id: p.id, ...pos[p.id] }))
  if (def.length < 2) return null
  const xs = def.map((d) => d.x)
  const ys = def.map((d) => d.y)
  const avisos = []
  def.forEach((d, i) => {
    const vecino = def.filter((_, j) => j !== i).reduce((m, o) => Math.min(m, Math.hypot(o.x - d.x, o.y - d.y)), Infinity)
    if (vecino > huecoMax) avisos.push({ id: d.id, x: d.x, y: d.y, metros: Math.round(vecino * 10) / 10 })
  })
  return {
    profundidad: Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10,
    anchura: Math.round((Math.max(...ys) - Math.min(...ys)) * 10) / 10,
    xMin: Math.min(...xs),
    xMax: Math.max(...xs),
    avisos,
  }
}

// ---------- Jugadas reales desde Atalaya V2 ----------
// analysis.frames = [{ t, p: [[tid, x, y, ...], ...] }] (metros, pista 40 x 20)
// identity.tracks = { [tid]: { player_id, team, status } } (opcional)
const esPropio = (team) => /^(a|propio|nuestro|local|home|us)$/i.test(String(team || '').trim())

export function accionDesdeTracking(analysis, identity, { desde = 0, hasta = Infinity, cada = 1, nombre = 'Jugada real' } = {}) {
  const frames = (analysis?.frames || []).filter((f) => f.t >= desde && f.t <= hasta)
  if (!frames.length) return null
  // Los 5 de cada equipo que más aparecen en el tramo.
  const cuenta = {}
  frames.forEach((f) => f.p.forEach(([tid, x, y]) => { if (x != null && y != null) cuenta[tid] = (cuenta[tid] || 0) + 1 }))
  const info = (tid) => identity?.tracks?.[tid] || {}
  const validos = Object.keys(cuenta).filter((tid) => info(tid).status !== 'rechazado').sort((a, b) => cuenta[b] - cuenta[a])
  const equipoDe = (tid) => (identity?.tracks?.[tid] ? (esPropio(info(tid).team) ? 'A' : 'B') : null)
  let A = validos.filter((t) => equipoDe(t) === 'A').slice(0, 5)
  let B = validos.filter((t) => equipoDe(t) === 'B').slice(0, 5)
  if (!A.length && !B.length) {
    // Sin identidades: los 10 más vistos, repartidos por orden.
    A = validos.slice(0, 5)
    B = validos.slice(5, 10)
  }
  const accion = nuevaAccion()
  accion.nombre = nombre
  accion.categoria = 'Partido'
  accion.etiquetas = ['Atalaya']
  accion.descripcion = `Importada del tracking de Atalaya (${desde}–${Number.isFinite(hasta) ? hasta : frames[frames.length - 1].t} s).`
  const etiqueta = (tid, i) => String(info(tid).player_id || i + 1).replace(/^.*?(\d+)$/, '$1').slice(0, 3)
  accion.piezas = [
    ...A.map((tid, i) => ({ id: `a${i}`, tipo: 'jugador', equipo: 'A', etiqueta: etiqueta(tid, i), tid })),
    ...B.map((tid, i) => ({ id: `b${i}`, tipo: 'jugador', equipo: 'B', etiqueta: etiqueta(tid, i), tid })),
  ]
  const mapa = Object.fromEntries(accion.piezas.map((p) => [p.tid, p.id]))
  const fases = []
  let siguiente = frames[0].t
  frames.forEach((f) => {
    if (f.t + 1e-9 < siguiente) return
    siguiente = f.t + cada
    const posiciones = {}
    f.p.forEach(([tid, x, y]) => {
      if (mapa[tid] && x != null && y != null) posiciones[mapa[tid]] = { x: Math.max(0, Math.min(PISTA.largo, x)), y: Math.max(0, Math.min(PISTA.ancho, y)) }
    })
    fases.push({ id: pid('f'), nombre: `${Math.round(f.t * 10) / 10} s`, duracion: cada, posiciones, flechas: [], notas: [] })
  })
  accion.fases = fases
  return accion
}
