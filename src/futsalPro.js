// Análisis propio del fútbol sala con los datos de Quinteto (rotaciones,
// goles con fase/zona/minuto, acciones con zona, faltas) y utilidades de
// staff (microciclo, competencias, readaptación, prevención, liga). Todo
// orientativo y opcional. Lógica pura.

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const r1 = (v) => Math.round(v * 10) / 10
const lenParte = (m, h) => (Number(h) >= 3 ? (Number(m.overtimeLength) || 5) : (Number(m.halfLength) || 20)) * 60
export const transcurrido = (m, h, remaining) => (typeof remaining === 'number' ? lenParte(m, h) - remaining : null)

// ---------- Tiempo en pista: segmentos con el mismo grupo en pista ----------
export function segmentosPista(m) {
  const out = []
  const porParte = {}
  ;(m.rotations || []).forEach((r) => {
    const h = Number(r.half) || 1
    const a = lenParte(m, h) - Number(r.startRemaining)
    const b = lenParte(m, h) - Number(r.endRemaining ?? 0)
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return
    ;(porParte[h] = porParte[h] || []).push({ nombre: r.playerName, a, b })
  })
  Object.entries(porParte).forEach(([h, stints]) => {
    const cortes = [...new Set(stints.flatMap((s) => [s.a, s.b]))].sort((x, y) => x - y)
    for (let i = 0; i < cortes.length - 1; i++) {
      const a = cortes[i]
      const b = cortes[i + 1]
      const en = stints.filter((s) => s.a <= a && s.b >= b).map((s) => s.nombre)
      if (en.length) out.push({ half: Number(h), a, b, jugadores: [...new Set(en)].sort() })
    }
  })
  return out
}

const claveGrupo = (nombres) => nombres.map(norm).sort().join('|')

// ---------- 1. Quintetos ----------
export function quintetos(partidos = [], { minSegundos = 120, tam = 5 } = {}) {
  const map = new Map()
  partidos.forEach((m) => {
    segmentosPista(m).filter((s) => s.jugadores.length === tam).forEach((s) => {
      const k = claveGrupo(s.jugadores)
      const x = map.get(k) || { jugadores: s.jugadores, segundos: 0, gf: 0, gc: 0, partidos: new Set() }
      x.segundos += s.b - s.a
      x.partidos.add(m.id || m.date)
      map.set(k, x)
    })
    ;(m.goalEvents || []).forEach((e) => {
      const en = (e.onCourt || []).map((o) => o.name)
      if (en.length !== tam) return
      const k = claveGrupo(en)
      const x = map.get(k) || { jugadores: [...en].sort(), segundos: 0, gf: 0, gc: 0, partidos: new Set() }
      if (e.type === 'for') x.gf++
      else if (e.type === 'against') x.gc++
      map.set(k, x)
    })
  })
  return [...map.values()].filter((x) => x.segundos >= minSegundos).map((x) => {
    const min = x.segundos / 60
    return { jugadores: x.jugadores, minutos: Math.round(min), gf: x.gf, gc: x.gc, masMenos: x.gf - x.gc, por40: min ? r1(((x.gf - x.gc) * 40) / min) : null, gcPor40: min ? r1((x.gc * 40) / min) : null, gfPor40: min ? r1((x.gf * 40) / min) : null, partidos: x.partidos.size }
  }).sort((a, b) => b.minutos - a.minutos)
}

export function sugerenciasQuintetos(q, hoy = '') {
  const fiables = q.filter((x) => x.minutos >= 15)
  const out = []
  const mejor = [...fiables].sort((a, b) => b.por40 - a.por40)[0]
  if (mejor && mejor.masMenos > 0) out.push({ clave: `q-mejor-${claveGrupo(mejor.jugadores)}-${mejor.minutos}`, nivel: 'info', texto: `Mejor quinteto: ${mejor.jugadores.join(', ')} (+${mejor.masMenos} en ${mejor.minutos}').` })
  const peor = [...fiables].sort((a, b) => a.por40 - b.por40)[0]
  if (peor && peor.masMenos < -1 && peor !== mejor) out.push({ clave: `q-peor-${claveGrupo(peor.jugadores)}-${peor.minutos}`, nivel: 'media', texto: `${peor.jugadores.join(', ')}: ${peor.masMenos} en ${peor.minutos}' juntos.`, detalle: 'Quizá revisar ese emparejamiento.' })
  return out
}

// ---------- 2. Turnos en pista ----------
export const TRAMOS_TURNO = [{ id: 'corto', label: '≤ 2\'', max: 120 }, { id: 'medio', label: '2-4\'', max: 240 }, { id: 'largo', label: '> 4\'', max: Infinity }]

export function turnos(partidos = [], players = []) {
  return players.map((p) => {
    const n = norm(p.nombre)
    const st = []
    partidos.forEach((m) => (m.rotations || []).filter((r) => norm(r.playerName) === n).forEach((r) => {
      const h = Number(r.half) || 1
      const a = lenParte(m, h) - Number(r.startRemaining)
      const b = lenParte(m, h) - Number(r.endRemaining ?? 0)
      if (!(b > a)) return
      const gc = (m.goalEvents || []).filter((e) => e.type === 'against' && Number(e.half) === h && (() => { const t = transcurrido(m, h, e.remaining); return t != null && t >= a && t <= b })()).length
      const gf = (m.goalEvents || []).filter((e) => e.type === 'for' && Number(e.half) === h && (() => { const t = transcurrido(m, h, e.remaining); return t != null && t >= a && t <= b })()).length
      st.push({ seg: b - a, gc, gf })
    }))
    const porTramo = TRAMOS_TURNO.map((t, i) => {
      const min = i ? TRAMOS_TURNO[i - 1].max : 0
      const l = st.filter((s) => s.seg > min && s.seg <= t.max)
      const seg = l.reduce((a, s) => a + s.seg, 0)
      const gc = l.reduce((a, s) => a + s.gc, 0)
      const gf = l.reduce((a, s) => a + s.gf, 0)
      return { ...t, turnos: l.length, minutos: Math.round(seg / 60), gc, gf, gcPor40: seg ? r1((gc * 2400) / seg) : null }
    })
    const media = st.length ? st.reduce((a, s) => a + s.seg, 0) / st.length : null
    const conDatos = porTramo.filter((t) => t.minutos >= 10)
    const ideal = conDatos.length >= 2 ? [...conDatos].sort((a, b) => a.gcPor40 - b.gcPor40)[0] : null
    return { player: p, turnos: st.length, mediaSeg: media ? Math.round(media) : null, maxSeg: st.length ? Math.max(...st.map((s) => s.seg)) : null, porTramo, ideal }
  }).filter((x) => x.turnos > 0).sort((a, b) => (b.mediaSeg || 0) - (a.mediaSeg || 0))
}

export function sugerenciasTurnos(t) {
  return t.filter((x) => x.ideal && x.ideal.id !== 'largo' && x.porTramo[2].minutos >= 10 && x.porTramo[2].gcPor40 > (x.ideal.gcPor40 || 0) + 1).map((x) => ({
    clave: `turno-${x.player.id}-${x.turnos}`, nivel: 'info',
    texto: `${x.player.nombre}: en turnos de más de 4' encajáis ${x.porTramo[2].gcPor40} goles/40' frente a ${x.ideal.gcPor40} en turnos de ${x.ideal.label}.`,
    detalle: `Turno medio actual: ${Math.floor(x.mediaSeg / 60)}'${String(x.mediaSeg % 60).padStart(2, '0')}".`,
  }))
}

// Marcador antes de cada gol (para saber si íbamos ganando, empatando o perdiendo).
export function golesConContexto(m) {
  const ord = [...(m.goalEvents || [])].filter((e) => typeof e.remaining === 'number').sort((a, b) => (Number(a.half) - Number(b.half)) || (b.remaining - a.remaining))
  let f = 0
  let c = 0
  return ord.map((e) => {
    const estado = f > c ? 'ganando' : f < c ? 'perdiendo' : 'empate'
    const t = transcurrido(m, e.half, e.remaining)
    if (e.type === 'for') f++
    else if (e.type === 'against') c++
    return { ...e, estado, t, minuto: t != null ? Math.floor(t / 60) : null, final: Number(e.half) === 2 && e.remaining <= 300 }
  })
}

// ---------- 3. Superioridades (5x4, 4x5, 4x3, 3x4) ----------
export const FASES_SUP = ['5x4', '4x5', '4x3', '3x4']
export function superioridades(partidos = []) {
  const out = Object.fromEntries(FASES_SUP.map((f) => [f, { favor: 0, contra: 0, porEstado: { ganando: { f: 0, c: 0 }, empate: { f: 0, c: 0 }, perdiendo: { f: 0, c: 0 } }, finales: { f: 0, c: 0 } }]))
  let sinFase = 0
  partidos.forEach((m) => golesConContexto(m).forEach((e) => {
    if (!e.phase) { sinFase++; return }
    const x = out[e.phase]
    if (!x) return
    const lado = e.type === 'for' ? 'f' : 'c'
    x[e.type === 'for' ? 'favor' : 'contra']++
    x.porEstado[e.estado][lado]++
    if (e.final) x.finales[lado]++
  }))
  return { fases: out, sinFase }
}

// ---------- 4. Faltas ----------
export function faltas(partidos = [], players = []) {
  const porJugador = players.map((p) => {
    const n = norm(p.nombre)
    let fa = 0
    let seg = 0
    partidos.forEach((m) => {
      const x = (m.players || []).find((pl) => norm(pl.name) === n)
      if (x) { fa += x.fouls || 0; seg += x.seconds || 0 }
    })
    return { player: p, faltas: fa, por40: seg ? r1((fa * 2400) / seg) : null, minutos: Math.round(seg / 60) }
  }).filter((x) => x.faltas > 0).sort((a, b) => (b.por40 || 0) - (a.por40 || 0))
  const quintas = []
  partidos.forEach((m) => [1, 2].forEach((h) => {
    const f = (m.disciplineEvents || []).filter((e) => e.type === 'fouls' && Number(e.half) === h && typeof e.remaining === 'number').map((e) => transcurrido(m, h, e.remaining)).sort((a, b) => a - b)
    if (f.length >= 5) quintas.push({ half: h, minuto: Math.floor(f[4] / 60) })
  }))
  const media = (l) => (l.length ? r1(l.reduce((a, x) => a + x.minuto, 0) / l.length) : null)
  return { porJugador, quintas, minutoQuinta1: media(quintas.filter((q) => q.half === 1)), minutoQuinta2: media(quintas.filter((q) => q.half === 2)), partidosConDetalle: partidos.filter((m) => (m.disciplineEvents || []).length).length }
}

// ---------- Zonas ----------
const FILA_GRUESA = ['def', 'def', 'medio', 'medio', 'ataque', 'ataque']
export function zonaGruesa(k) {
  const m = /^f([1-6])-(izq|centro|der)$/.exec(k || '')
  return m ? `${FILA_GRUESA[Number(m[1]) - 1]}-${m[2]}` : k
}
export const ZONAS_GRUESAS = ['ataque-izq', 'ataque-centro', 'ataque-der', 'medio-izq', 'medio-centro', 'medio-der', 'def-izq', 'def-centro', 'def-der']
export const ETIQUETA_ZONA = { def: 'Defensa', medio: 'Medio', ataque: 'Ataque', izq: 'izquierda', centro: 'centro', der: 'derecha' }
export const nombreZona = (k) => (k || '').split('-').map((x) => ETIQUETA_ZONA[x] || x).join(' ')
export const ACCIONES_ZONA = [
  { id: 'finalizaciones', label: 'Ocasiones (tiros + goles)', claves: ['shotsOn', 'shotsOff', 'shotsPost', 'goal'] },
  { id: 'goal', label: 'Goles', claves: ['goal'] },
  { id: 'shotsOn', label: 'Tiros a puerta', claves: ['shotsOn'] },
  { id: 'recoveries', label: 'Recuperaciones', claves: ['recoveries'] },
  { id: 'turnovers', label: 'Pérdidas', claves: ['turnovers'] },
  { id: 'fouls', label: 'Faltas cometidas', claves: ['fouls'] },
]

// Todas las acciones con zona: acciones, faltas y goles propios.
export function eventosZona(partidos = []) {
  const out = []
  partidos.forEach((m) => {
    ;(m.zonedEvents || []).forEach((e) => e.zone && out.push({ partido: m, clave: e.key, zona: e.zone, half: Number(e.half) || 1, t: transcurrido(m, e.half, e.remaining), jugador: e.playerName }))
    ;(m.disciplineEvents || []).forEach((e) => e.zone && ['fouls', 'foulsReceived'].includes(e.type) && out.push({ partido: m, clave: e.type, zona: e.zone, half: Number(e.half) || 1, t: transcurrido(m, e.half, e.remaining), jugador: e.playerName }))
    ;(m.goalEvents || []).forEach((e) => e.type === 'for' && e.zone && out.push({ partido: m, clave: 'goal', zona: e.zone, half: Number(e.half) || 1, t: transcurrido(m, e.half, e.remaining), jugador: e.authorName, fase: e.phase }))
  })
  return out
}

export function mapaZonas(partidos, { accion = 'finalizaciones', jugador = '', partes = [] } = {}) {
  const claves = (ACCIONES_ZONA.find((a) => a.id === accion) || ACCIONES_ZONA[0]).claves
  const ev = eventosZona(partidos).filter((e) => claves.includes(e.clave) && (!jugador || norm(e.jugador) === norm(jugador)) && (!partes.length || partes.includes(e.half)))
  const cuenta = Object.fromEntries(ZONAS_GRUESAS.map((z) => [z, 0]))
  ev.forEach((e) => { const z = zonaGruesa(e.zona); if (z in cuenta) cuenta[z]++ })
  return { cuenta, total: ev.length, max: Math.max(1, ...Object.values(cuenta)) }
}

// ---------- 5. Patrones de gol y de ocasiones ----------
const tramo5 = (t) => (t == null ? null : Math.min(3, Math.floor(t / 300)))
export const TRAMOS5 = ["0-5'", "5-10'", "10-15'", "15-20'"]

export function patronesGol(partidos = []) {
  const res = { favor: base(), contra: base() }
  function base() { return { total: 0, fases: {}, tramos: { 1: [0, 0, 0, 0], 2: [0, 0, 0, 0] }, estados: { ganando: 0, empate: 0, perdiendo: 0 }, zonas: {}, enPista: {}, autores: {} } }
  partidos.forEach((m) => golesConContexto(m).forEach((e) => {
    const x = res[e.type === 'for' ? 'favor' : 'contra']
    if (!x) return
    x.total++
    const f = e.phase || 'Sin fase'
    x.fases[f] = (x.fases[f] || 0) + 1
    const tr = tramo5(e.t)
    if (tr != null && (Number(e.half) === 1 || Number(e.half) === 2)) x.tramos[e.half][tr]++
    x.estados[e.estado]++
    if (e.zone) { const z = zonaGruesa(e.zone); x.zonas[z] = (x.zonas[z] || 0) + 1 }
    ;(e.onCourt || []).forEach((o) => { x.enPista[o.name] = (x.enPista[o.name] || 0) + 1 })
    if (e.type === 'for' && e.authorName) x.autores[e.authorName] = (x.autores[e.authorName] || 0) + 1
  }))
  return res
}

export function patronesOcasiones(partidos = [], players = []) {
  const ev = eventosZona(partidos).filter((e) => ['shotsOn', 'shotsOff', 'shotsPost', 'goal'].includes(e.clave))
  const porZona = {}
  ev.forEach((e) => {
    const z = zonaGruesa(e.zona)
    porZona[z] = porZona[z] || { ocasiones: 0, aPuerta: 0, goles: 0 }
    porZona[z].ocasiones++
    if (e.clave === 'shotsOn' || e.clave === 'goal') porZona[z].aPuerta++
    if (e.clave === 'goal') porZona[z].goles++
  })
  Object.values(porZona).forEach((z) => { z.conversion = z.ocasiones ? Math.round((z.goles / z.ocasiones) * 100) : null })
  const tramos = { 1: [0, 0, 0, 0], 2: [0, 0, 0, 0] }
  ev.forEach((e) => { const tr = tramo5(e.t); if (tr != null && tramos[e.half]) tramos[e.half][tr]++ })
  // Totales por jugador (incluye partidos sin zona: contadores de Quinteto)
  const jugadores = players.map((p) => {
    const n = norm(p.nombre)
    let tiros = 0
    let aPuerta = 0
    let goles = 0
    let seg = 0
    partidos.forEach((m) => {
      const x = (m.players || []).find((pl) => norm(pl.name) === n)
      if (!x) return
      tiros += (x.shotsOn || 0) + (x.shotsOff || 0) + (x.shotsPost || 0)
      aPuerta += x.shotsOn || 0
      goles += x.goals || 0
      seg += x.seconds || 0
    })
    const ocasiones = tiros + goles
    return { player: p, ocasiones, aPuerta, goles, conversion: ocasiones ? Math.round((goles / ocasiones) * 100) : null, por40: seg ? r1((ocasiones * 2400) / seg) : null }
  }).filter((x) => x.ocasiones > 0).sort((a, b) => b.ocasiones - a.ocasiones)
  const contra = partidos.reduce((a, m) => ({ ocasiones: a.ocasiones + (m.occAgainst || 0), goles: a.goles + (Number(m.rivalScore) || 0) }), { ocasiones: 0, goles: 0 })
  const favorTotales = partidos.reduce((a, m) => a + (m.occFor || 0), 0)
  return { porZona, tramos, jugadores, conZona: ev.length, contra, favorTotales }
}

export function sugerenciasPatrones(g, o) {
  const out = []
  const tram = (x) => [...x.tramos[1].map((n, i) => ({ n, l: `1ª ${TRAMOS5[i]}` })), ...x.tramos[2].map((n, i) => ({ n, l: `2ª ${TRAMOS5[i]}` }))].sort((a, b) => b.n - a.n)[0]
  if (g.contra.total >= 6) {
    const t = tram(g.contra)
    if (t.n >= Math.max(3, g.contra.total * 0.3)) out.push({ clave: `pat-gc-tramo-${t.l}-${g.contra.total}`, nivel: 'media', texto: `El ${Math.round((t.n / g.contra.total) * 100)}% de los goles en contra llega en el tramo ${t.l}.` })
    const f = Object.entries(g.contra.fases).sort((a, b) => b[1] - a[1])[0]
    if (f && f[0] !== 'Sin fase' && f[1] >= Math.max(3, g.contra.total * 0.35)) out.push({ clave: `pat-gc-fase-${f[0]}-${g.contra.total}`, nivel: 'media', texto: `${f[1]} de ${g.contra.total} goles en contra son de ${f[0]}.` })
  }
  const zonas = Object.entries(o.porZona).filter(([, z]) => z.ocasiones >= 8)
  const mejor = [...zonas].sort((a, b) => b[1].conversion - a[1].conversion)[0]
  const peor = [...zonas].sort((a, b) => a[1].conversion - b[1].conversion)[0]
  if (mejor && peor && mejor !== peor && mejor[1].conversion - peor[1].conversion >= 10) out.push({ clave: `pat-oc-zona-${mejor[0]}-${o.conZona}`, nivel: 'info', texto: `Convertís el ${mejor[1].conversion}% de las ocasiones desde ${nombreZona(mejor[0])} y el ${peor[1].conversion}% desde ${nombreZona(peor[0])}.` })
  return out
}

// ---------- Vídeo: minuto de cada acción en el vídeo de Atalaya ----------
// inicios: { 1: segundo de vídeo en que empieza la 1ª parte, 2: ... }
export function tiemposVideo(m, inicios) {
  if (!inicios?.[1]) return []
  const t = (h, rem) => { const x = transcurrido(m, h, rem); return x == null || inicios[h] == null ? null : Math.round(inicios[h] + x) }
  return [
    ...(m.goalEvents || []).map((e) => ({ tipo: e.type === 'for' ? 'Gol a favor' : 'Gol en contra', detalle: [e.phase, e.authorName].filter(Boolean).join(' · '), half: Number(e.half), video: t(e.half, e.remaining) })),
    ...(m.zonedEvents || []).filter((e) => ['shotsOn', 'shotsPost', 'turnovers'].includes(e.key)).map((e) => ({ tipo: { shotsOn: 'Tiro a puerta', shotsPost: 'Tiro al palo', turnovers: 'Pérdida' }[e.key], detalle: [e.playerName, nombreZona(zonaGruesa(e.zone))].filter(Boolean).join(' · '), half: Number(e.half), video: t(e.half, e.remaining) })),
  ].filter((x) => x.video != null).sort((a, b) => a.video - b.video)
}

// ---------- Monotonía y strain (Foster) ----------
export function monotonia(diarias, hasta) {
  const d = []
  for (let i = 0; i < 7; i++) {
    const [y, mo, da] = hasta.split('-').map(Number)
    const f = new Date(Date.UTC(y, mo - 1, da - i)).toISOString().slice(0, 10)
    d.push(diarias[f]?.carga || 0)
  }
  const media = d.reduce((a, b) => a + b, 0) / 7
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - media) ** 2, 0) / 7)
  const mono = sd ? r1(media / sd) : null
  return { semana: Math.round(media * 7), monotonia: mono, strain: mono ? Math.round(media * 7 * mono) : null, alta: mono != null && mono > 2 }
}

// ---------- Microciclo tipo ----------
export const MICROCICLO_DEFECTO = {
  'MD+1': { objetivo: 'Recuperación / compensatorio', fase: 'recuperacion', rpe: 3, duracion: 60, contenidos: 'FIS' },
  'MD-4': { objetivo: 'Fuerza + situaciones reducidas', fase: 'estimulacion', rpe: 7, duracion: 90, contenidos: 'DP, TD' },
  'MD-3': { objetivo: 'Resistencia específica + juego', fase: 'estimulacion', rpe: 7, duracion: 90, contenidos: 'AP, TO' },
  'MD-2': { objetivo: 'Velocidad + ABP', fase: 'optimizacion', rpe: 5, duracion: 75, contenidos: 'ABP, 5x4' },
  'MD-1': { objetivo: 'Activación + estrategia', fase: 'competitiva', rpe: 3, duracion: 60, contenidos: 'ABP' },
}
export function diaMicrociclo(fecha, fechasPartido = []) {
  const ps = [...fechasPartido].sort()
  const d = (a, b) => { const [y1, m1, d1] = a.split('-').map(Number); const [y2, m2, d2] = b.split('-').map(Number); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) }
  const prev = [...ps].reverse().find((x) => x < fecha)
  const prox = ps.find((x) => x > fecha)
  if (ps.includes(fecha)) return 'MD'
  if (prev && d(prev, fecha) === 1) return 'MD+1'
  if (prox && d(fecha, prox) <= 4) return `MD-${d(fecha, prox)}`
  return null
}

// ---------- Competencias del puesto ----------
export const COMPETENCIAS = {
  Portero: ['Blocaje y desvíos', '1x1 y salidas', 'Juego con pies / pase', 'Saque y distribución', 'Lectura y colocación', 'Portero-jugador'],
  Cierre: ['Defensa 1x1', 'Coberturas y vigilancias', 'Salida de presión', 'Pase largo / cambio de orientación', 'Liderazgo y comunicación', 'Finalización exterior'],
  Ala: ['1x1 ofensivo', 'Desmarques y rupturas', 'Finalización', 'Defensa de banda', 'Transición', 'Toma de decisiones'],
  'Pívot': ['Juego de espaldas', 'Fijación y descarga', 'Giro y finalización', 'Segundo palo', 'Presión al cierre rival', 'Juego aéreo / ABP'],
}
export const puestoCompetencias = (pos) => (pos === 'Ala-Cierre' ? 'Cierre' : pos === 'Ala-Pívot' ? 'Pívot' : COMPETENCIAS[pos] ? pos : 'Ala')
export function mediaEvaluacion(ev) {
  const v = Object.values(ev?.notas || {}).filter((x) => typeof x === 'number')
  return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null
}

// ---------- Listos para subir ----------
export function listosParaSubir({ players = [], reparto = [], quintetosRes = [], evaluaciones = {}, hoy }) {
  const edad = (iso) => { if (!iso) return null; const [y, m, d] = iso.split('-').map(Number); const [Y, M, D] = hoy.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0) }
  return players.map((p) => {
    const r = reparto.find((x) => x.player.id === p.id)
    const ev = (evaluaciones[p.id] || []).slice(-1)[0]
    const nota = mediaEvaluacion(ev)
    const mm = quintetosRes.filter((q) => q.jugadores.some((n) => norm(n) === norm(p.nombre))).reduce((a, q) => a + q.masMenos, 0)
    const puntos = (r?.pct || 0) / 10 + (nota || 0) * 2 + Math.max(-3, Math.min(3, mm / 2))
    return { player: p, pct: r?.pct ?? 0, nota, masMenos: mm, edad: edad(p.fechaNacimiento), puntos: r1(puntos) }
  }).sort((a, b) => b.puntos - a.puntos)
}

// ---------- Liga y objetivos ----------
export function proyeccionLiga({ partidos = [], objetivo = 0, totalJornadas = 0 }) {
  const jug = partidos.filter((m) => m.teamGoals != null && m.rivalScore != null)
  const pts = jug.reduce((a, m) => a + (m.teamGoals > m.rivalScore ? 3 : m.teamGoals === m.rivalScore ? 1 : 0), 0)
  const ritmo = jug.length ? pts / jug.length : 0
  const restantes = Math.max(0, totalJornadas - jug.length)
  const proyectados = Math.round(pts + ritmo * restantes)
  const faltan = Math.max(0, objetivo - pts)
  return { jugados: jug.length, puntos: pts, ritmo: r1(ritmo), restantes, proyectados, faltan, necesarioPorPartido: restantes ? r1(faltan / restantes) : null, enCamino: objetivo ? proyectados >= objetivo : null }
}
// «1. Equipo A 30» o «Equipo A 30 pts» por línea → [{ pos, equipo, puntos }]
export function parsearClasificacion(texto = '') {
  return texto.split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const m = l.match(/^(\d+)[.)º-]?\s+(.+?)\s+(\d+)\s*(pts|puntos)?$/i) || l.match(/^(.+?)\s+(\d+)\s*(pts|puntos)?$/i)
    if (!m) return null
    return m.length >= 5 && /^\d+$/.test(m[1]) && m[3] ? { pos: Number(m[1]), equipo: m[2], puntos: Number(m[3]) } : { pos: i + 1, equipo: m[1], puntos: Number(m[2]) }
  }).filter(Boolean)
}

// ---------- Prevención y readaptación ----------
export const PREVENCION = {
  Aductor: ['Copenhagen plank 3×20"', 'Aducción con goma 3×12', 'Sentadilla lateral 3×10'],
  Isquiotibiales: ['Nórdico 3×6', 'Puente a una pierna 3×10', 'Peso muerto rumano 3×8'],
  Tobillo: ['Equilibrio monopodal 3×30"', 'Saltos con estabilización 3×8', 'Elevaciones de gemelo 3×15'],
  Rodilla: ['Sentadilla búlgara 3×8', 'Step-down 3×10', 'Aterrizajes controlados 3×6'],
  'Gemelo / sóleo': ['Elevaciones excéntricas 3×12', 'Sóleo sentado 3×15', 'Saltitos a la comba 3×30"'],
  Cuádriceps: ['Extensión excéntrica 3×10', 'Spanish squat 3×30"', 'Zancada 3×10'],
  Espalda: ['Bird dog 3×10', 'Plancha lateral 3×20"', 'Dead bug 3×10'],
  General: ['Core antirrotación 3×10', 'Movilidad de cadera 2×10', 'Activación de glúteo 3×15'],
}
export function rutinaPreventiva(zonas = []) {
  const claves = Object.keys(PREVENCION)
  const out = new Set()
  zonas.forEach((z) => { const k = claves.find((c) => norm(z).includes(norm(c.split(' ')[0]))) || 'General'; PREVENCION[k].forEach((e) => out.add(e)) })
  if (!out.size) PREVENCION.General.forEach((e) => out.add(e))
  return [...out]
}
export const FASES_READAPTACION = [
  { id: 1, label: 'Fase 1 · Alta médica', criterios: ['Sin dolor en reposo ni en la vida diaria', 'Movilidad completa', 'Fuerza ≥ 80% del lado sano'] },
  { id: 2, label: 'Fase 2 · Pista sin oposición', criterios: ['Carrera y cambios de dirección sin dolor', 'Golpeo sin molestias', 'RPE de la sesión ≤ 6 sin reacción al día siguiente'] },
  { id: 3, label: 'Fase 3 · Con oposición', criterios: ['Situaciones reducidas completas', 'Sprints al 100%', 'Confianza del jugador'] },
  { id: 4, label: 'Fase 4 · Con el grupo', criterios: ['Sesión completa sin limitaciones', 'Test de campo en valores previos', 'Visto bueno médico / fisio'] },
]
export function faseReadaptacion(r = {}) {
  let fase = 1
  for (const f of FASES_READAPTACION) {
    if (f.criterios.every((c) => r[`${f.id}:${c}`])) fase = Math.min(4, f.id + 1)
    else break
  }
  return fase
}

// ---------- Tendencias de liga (rivales) ----------
export function tendenciasRivales(rivales = [], partidos = []) {
  return rivales.map((r) => {
    const n = norm(r.name)
    const contra = partidos.filter((m) => norm(m.rivalName) === n)
    const fasesContra = {}
    contra.forEach((m) => (m.goalEvents || []).filter((e) => e.type === 'against' && e.phase).forEach((e) => { fasesContra[e.phase] = (fasesContra[e.phase] || 0) + 1 }))
    const sp = r.scoutingPro || {}
    return { rival: r, partidos: contra.length, sistema: sp.sistema || r.scouting?.sistemaJuego || '', salida: sp.salidaPresion || '', abp: sp.abpFavor || r.scouting?.abp || '', golesNos: Object.entries(fasesContra).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') }
  }).filter((x) => x.partidos || x.sistema || x.salida || x.abp)
}

// ---------- Eficacia por jugada de ABP ----------
// match.abpUso = { [jugadaId]: { lanzadas, remates, goles } } (contadores
// opcionales del post-partido) + goles de ABP asignados a una jugada.
export function eficaciaAbp(matches = [], jugadas = []) {
  const acc = {}
  matches.forEach((m) => {
    Object.entries(m.abpUso || {}).forEach(([id, u]) => {
      const x = (acc[id] = acc[id] || { lanzadas: 0, remates: 0, goles: 0, partidos: 0 })
      x.lanzadas += Number(u.lanzadas) || 0
      x.remates += Number(u.remates) || 0
      x.goles += Number(u.goles) || 0
      x.partidos++
    })
  })
  return Object.entries(acc).map(([id, x]) => ({ jugada: jugadas.find((j) => j.id === id) || { id, nombre: '¿?' }, ...x, pctRemate: x.lanzadas ? Math.round((x.remates / x.lanzadas) * 100) : null, pctGol: x.lanzadas ? Math.round((x.goles / x.lanzadas) * 100) : null })).sort((a, b) => b.lanzadas - a.lanzadas)
}
