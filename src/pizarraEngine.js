// Motor de la pizarra táctica: modelo de una acción por fases e
// interpolación para reproducirla. Lógica pura (sin React ni DOM) para que
// la 2D, la 3D y las pruebas usen exactamente las mismas posiciones.
//
// Coordenadas en METROS sobre una pista reglamentaria de 40 x 20: x a lo
// largo (0 = nuestra portería), y a lo ancho (0 = banda superior).
//
// Cada fase guarda solo las posiciones que CAMBIAN; una pieza sin posición
// en una fase hereda la de la fase anterior. Así mover a un jugador en la
// fase 2 arrastra ese cambio a las fases siguientes que no lo redefinen, que
// es como piensa el entrenador ("a partir de aquí el ala está aquí").

export const PISTA = { largo: 40, ancho: 20 }

export const TIPOS_FLECHA = [
  { id: 'desplazamiento', label: 'Desplazamiento' },
  { id: 'pase', label: 'Pase' },
  { id: 'conduccion', label: 'Conducción' },
  { id: 'tiro', label: 'Tiro' },
  { id: 'bloqueo', label: 'Bloqueo / pantalla' },
  { id: 'linea', label: 'Línea / referencia' },
]

let seq = 0
export function pid(prefix = 'p') {
  seq += 1
  return `${prefix}${Date.now().toString(36)}${seq.toString(36)}`
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v))
}

export function nuevaAccion() {
  const piezas = [
    { id: 'a0', tipo: 'portero', equipo: 'A', etiqueta: 'P' },
    { id: 'a1', tipo: 'jugador', equipo: 'A', etiqueta: '1' },
    { id: 'a2', tipo: 'jugador', equipo: 'A', etiqueta: '2' },
    { id: 'a3', tipo: 'jugador', equipo: 'A', etiqueta: '3' },
    { id: 'a4', tipo: 'jugador', equipo: 'A', etiqueta: '4' },
    { id: 'b0', tipo: 'portero', equipo: 'B', etiqueta: 'P' },
    { id: 'b1', tipo: 'jugador', equipo: 'B', etiqueta: '1' },
    { id: 'b2', tipo: 'jugador', equipo: 'B', etiqueta: '2' },
    { id: 'b3', tipo: 'jugador', equipo: 'B', etiqueta: '3' },
    { id: 'b4', tipo: 'jugador', equipo: 'B', etiqueta: '4' },
    { id: 'ball', tipo: 'balon', equipo: null, etiqueta: '' },
  ]
  // 3-1 atacando hacia la derecha contra un 1-2-1 rival.
  const posiciones = {
    a0: { x: 1.5, y: 10 }, a1: { x: 17, y: 10 }, a2: { x: 24, y: 3.5 }, a3: { x: 24, y: 16.5 }, a4: { x: 31, y: 12 },
    b0: { x: 38.5, y: 10 }, b1: { x: 33.5, y: 10.5 }, b2: { x: 28, y: 6 }, b3: { x: 28, y: 14 }, b4: { x: 22, y: 10 },
    ball: { x: 17.8, y: 10.6 },
  }
  return {
    nombre: '',
    categoria: 'Ataque organizado',
    etiquetas: [],
    descripcion: '',
    colores: { A: '#2f5bd8', B: '#e0522f' },
    piezas,
    fases: [{ id: pid('f'), nombre: 'Posición inicial', duracion: 1.5, posiciones, flechas: [], notas: [] }],
    vinculos: { tareaId: '', matchId: '' },
  }
}

// Posición de una pieza en una fase (heredando hacia atrás).
export function posicionEn(accion, faseIndex, piezaId) {
  for (let i = Math.min(faseIndex, accion.fases.length - 1); i >= 0; i--) {
    const p = accion.fases[i].posiciones?.[piezaId]
    if (p) return p
  }
  return { x: PISTA.largo / 2, y: PISTA.ancho / 2 }
}

export function posicionesFase(accion, faseIndex) {
  const out = {}
  accion.piezas.forEach((p) => {
    out[p.id] = posicionEn(accion, faseIndex, p.id)
  })
  return out
}

// Suaviza el arranque y la frenada (como se mueve un jugador de verdad).
export function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
}

// Posiciones en un instante continuo t (0 = fase 0, 1.5 = mitad del paso de
// la fase 1 a la 2...). El balón describe una pequeña parábola cuando
// recorre más de 8 m entre dos fases (pase largo o tiro): `z` en metros,
// que solo usa la vista 3D.
export function posicionesEnTiempo(accion, t) {
  const n = accion.fases.length
  const tt = clamp(t, 0, n - 1)
  const i = Math.floor(tt)
  const f = tt - i
  const a = posicionesFase(accion, i)
  if (f === 0 || i >= n - 1) {
    const out = {}
    Object.entries(a).forEach(([k, v]) => { out[k] = { x: v.x, y: v.y, z: 0 } })
    return out
  }
  const b = posicionesFase(accion, i + 1)
  const e = easeInOut(f)
  const out = {}
  accion.piezas.forEach((p) => {
    const pa = a[p.id]
    const pb = b[p.id]
    const x = pa.x + (pb.x - pa.x) * e
    const y = pa.y + (pb.y - pa.y) * e
    let z = 0
    if (p.tipo === 'balon') {
      const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y)
      if (dist > 8) z = Math.min(2.2, dist * 0.08) * Math.sin(Math.PI * e)
    }
    out[p.id] = { x, y, z }
  })
  return out
}

// Duración (s) del paso de la fase i a la i+1: la marca la fase de destino.
export function duracionPaso(accion, i) {
  return Math.max(0.3, Number(accion.fases[i + 1]?.duracion) || 1.5)
}

export function duracionTotal(accion) {
  let s = 0
  for (let i = 0; i < accion.fases.length - 1; i++) s += duracionPaso(accion, i)
  return s
}

// Avanza el tiempo continuo según los segundos reales transcurridos.
export function avanzar(accion, t, segundos, velocidad = 1) {
  let restante = segundos * velocidad
  let cur = t
  const last = accion.fases.length - 1
  while (restante > 0 && cur < last) {
    const i = Math.floor(cur)
    const dur = duracionPaso(accion, i)
    const quedaEnPaso = (i + 1 - cur) * dur
    if (restante < quedaEnPaso) {
      cur += restante / dur
      restante = 0
    } else {
      cur = i + 1
      restante -= quedaEnPaso
    }
  }
  return Math.min(cur, last)
}

// Crea la fase siguiente aplicando las flechas de la fase actual: cada
// pieza que tenga una flecha de desplazamiento/conducción saliendo de ella
// (a menos de 1,5 m) acaba en la punta de la flecha, y el balón va a la
// punta del pase, tiro o conducción. Es el atajo para construir la jugada:
// dibujar los movimientos y pulsar "siguiente fase".
export function faseDesdeFlechas(accion, faseIndex) {
  const pos = posicionesFase(accion, faseIndex)
  const fase = accion.fases[faseIndex]
  const nuevas = {}
  const RADIO = 1.5
  const cerca = (p, f) => Math.hypot(p.x - f.x1, p.y - f.y1) <= RADIO
  ;(fase.flechas || []).forEach((f) => {
    if (f.tipo === 'desplazamiento' || f.tipo === 'conduccion' || f.tipo === 'bloqueo') {
      accion.piezas
        .filter((p) => p.tipo !== 'balon' && cerca(pos[p.id], f))
        .forEach((p) => { nuevas[p.id] = { x: f.x2, y: f.y2 } })
    }
    if (f.tipo === 'pase' || f.tipo === 'tiro' || f.tipo === 'conduccion') {
      const ball = accion.piezas.find((p) => p.tipo === 'balon')
      if (ball && cerca(pos[ball.id], f)) nuevas[ball.id] = { x: f.x2, y: f.y2 }
    }
  })
  return { id: pid('f'), nombre: `Fase ${faseIndex + 2}`, duracion: 1.5, posiciones: nuevas, flechas: [], notas: [] }
}

export function validarAccion(data) {
  return !!(data && Array.isArray(data.piezas) && Array.isArray(data.fases) && data.fases.length > 0)
}

// Orientación corporal (radianes; 0 = mirando a la derecha). Si la ficha
// tiene `orientacion` (grados) manda esa; si no, mira al balón, y quien lo
// lleva (o si no hay balón) mira a la portería rival: A ataca a la derecha.
export function orientacionPieza(accion, p, pos) {
  if (Number.isFinite(p.orientacion)) return (p.orientacion * Math.PI) / 180
  const ataque = p.equipo === 'B' ? Math.PI : 0
  const yo = pos[p.id]
  const balon = accion.piezas.find((x) => x.tipo === 'balon')
  const b = balon && pos[balon.id]
  if (!yo || !b || Math.hypot(b.x - yo.x, b.y - yo.y) < 1.2) return ataque
  return Math.atan2(b.y - yo.y, b.x - yo.x)
}

// Cómo se dibujan los jugadores: ficha redonda, ficha orientada (con brazos)
// o muñequito de pie. Se guarda en la acción (`estiloFichas`).
export const ESTILOS_FICHA = [
  { id: 'normal', label: 'Normales' },
  { id: 'orientada', label: 'Orientadas' },
  { id: 'muneco', label: 'Muñequitos' },
]
export const estiloFichas = (accion) => (ESTILOS_FICHA.some((e) => e.id === accion?.estiloFichas) ? accion.estiloFichas : 'orientada')

const f3 = (n) => Math.round(n * 1000) / 1000
const circulo = (R) => `M ${f3(R)} 0 A ${f3(R)} ${f3(R)} 0 1 0 ${f3(-R)} 0 A ${f3(R)} ${f3(R)} 0 1 0 ${f3(R)} 0 Z`

// Silueta vista desde arriba, mirando a +x (luego se gira con la
// orientación): cuerpo redondo y dos brazos que salen del hombro en diagonal
// hacia delante y hacia fuera. Rutas SVG para que la pizarra (SVG), la 3D y
// el vídeo (canvas, Path2D) dibujen lo mismo. Con estilo 'normal', sin brazos.
export function siluetaFicha(R, estilo = 'orientada') {
  const brazo = (lado) => {
    const phi = (lado * 40 * Math.PI) / 180
    const cx = R * 0.05 + Math.cos(phi) * R * 0.55
    const cy = lado * R * 0.72 + Math.sin(phi) * R * 0.55
    const rx = R * 0.68
    const ry = R * 0.36
    const dx = Math.cos(phi) * rx
    const dy = Math.sin(phi) * rx
    const rot = f3((phi * 180) / Math.PI)
    return `M ${f3(cx - dx)} ${f3(cy - dy)} A ${f3(rx)} ${f3(ry)} ${rot} 1 0 ${f3(cx + dx)} ${f3(cy + dy)} A ${f3(rx)} ${f3(ry)} ${rot} 1 0 ${f3(cx - dx)} ${f3(cy - dy)} Z`
  }
  return { cuerpo: circulo(R), brazos: estilo === 'normal' ? [] : [brazo(-1), brazo(1)] }
}

// Muñequito de pie (vista de frente, sin girar), centrado en la posición:
// cabeza y camiseta. Su orientación se ve en la huella del suelo.
export function figuraMuneco(R) {
  const w = R * 0.78
  const top = -R * 0.62
  const bot = R * 1.0
  const q = R * 0.38
  return {
    cabeza: { cx: 0, cy: f3(-R * 1.12), r: f3(R * 0.42) },
    cuerpo: `M ${f3(-w)} ${f3(top + q)} Q ${f3(-w)} ${f3(top)} ${f3(-w + q)} ${f3(top)} H ${f3(w - q)} Q ${f3(w)} ${f3(top)} ${f3(w)} ${f3(top + q)} V ${f3(bot - q)} Q ${f3(w)} ${f3(bot)} ${f3(w - q)} ${f3(bot)} H ${f3(-w + q)} Q ${f3(-w)} ${f3(bot)} ${f3(-w)} ${f3(bot - q)} Z`,
    numeroY: f3(R * 0.42),
  }
}

// Color de cada ficha: el suyo propio si se le ha puesto uno; si no, el de su
// equipo, y los porteros con su propio color (por defecto verde y morado).
export const COLOR_PORTERO = { A: '#16a34a', B: '#7c3aed' }
export function colorPieza(accion, p) {
  if (p.color) return p.color
  if (p.tipo === 'portero') return accion.colores?.[`P${p.equipo}`] || COLOR_PORTERO[p.equipo] || '#888'
  return accion.colores?.[p.equipo] || '#888'
}

// Fondos de pista a elegir (se guarda en la acción, `fondo`): tonos de parquet
// y azul. Sobre fondos oscuros las líneas y flechas pasan a claras.
export const FONDOS_PISTA = [
  { id: 'parquet', label: 'Parquet claro', suelo: '#ecd7b0', alterno: '#e7cfa4', junta: '#d6b98a', entorno: '#d9bd8e', oscuro: false },
  { id: 'parquet-miel', label: 'Parquet miel', suelo: '#dcb27a', alterno: '#d5a96f', junta: '#bf925a', entorno: '#b98950', oscuro: false },
  { id: 'parquet-oscuro', label: 'Parquet oscuro', suelo: '#a8703f', alterno: '#9f683a', junta: '#87562e', entorno: '#6e4526', oscuro: true },
  { id: 'azul', label: 'Azul', suelo: '#3b7bd6', alterno: '#3674cf', junta: null, entorno: '#1f4f99', oscuro: true },
]
export const fondoPista = (accion) => FONDOS_PISTA.find((f) => f.id === accion?.fondo) || FONDOS_PISTA[0]
export function coloresTrazo(fondo) {
  return fondo.oscuro
    ? { lineas: 'rgba(255,255,255,0.92)', texto: 'rgba(255,255,255,0.8)', flechas: { desplazamiento: '#ffffff', pase: '#ffe066', conduccion: '#ffffff', tiro: '#ff6b6b', bloqueo: '#9ef0c6', linea: 'rgba(255,255,255,0.7)' } }
    : { lineas: 'rgba(35,50,74,0.85)', texto: 'rgba(60,44,20,0.75)', flechas: { desplazamiento: '#1f2937', pase: '#b45309', conduccion: '#1f2937', tiro: '#dc2626', bloqueo: '#047857', linea: 'rgba(31,41,55,0.6)' } }
}
