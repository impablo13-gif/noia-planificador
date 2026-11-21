// Motor del constructor de informes. Lógica pura: recibe los datos ya
// leídos (partidos de Quinteto/NPA, análisis de Atalaya, asistencia,
// bienestar, plantilla) y una configuración, y devuelve una tabla.
//
// Reglas de honestidad:
//  - Si se filtra por partes y un partido no trae desglose por parte (los
//    importados antes de guardarlo), ese partido se excluye y se avisa.
//  - Un análisis de Atalaya sin inicios de parte marcados no cuenta cuando se
//    filtra por partes.
//  - Los ratios se calculan sobre los totales (no se promedian promedios).

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

// tipo: 'contable' (se suma y admite «por 40'»), 'minutos', 'ratio', 'partidos', 'media'
export const METRICAS_QUINTETO = [
  { id: 'pj', label: 'Partidos jugados', tipo: 'partidos' },
  { id: 'minutos', label: 'Minutos', tipo: 'minutos' },
  { id: 'minPorPartido', label: 'Minutos por partido', tipo: 'ratio', fmt: 'num' },
  { id: 'goals', label: 'Goles', tipo: 'contable' },
  { id: 'assists', label: 'Asistencias', tipo: 'contable' },
  { id: 'golesAsist', label: 'Goles + asistencias', tipo: 'contable' },
  { id: 'shotsOn', label: 'Tiros a puerta', tipo: 'contable' },
  { id: 'shotsOff', label: 'Tiros fuera', tipo: 'contable' },
  { id: 'shotsPost', label: 'Tiros al palo', tipo: 'contable' },
  { id: 'tiros', label: 'Tiros totales', tipo: 'contable' },
  { id: 'pctPuerta', label: '% tiros a puerta', tipo: 'ratio', fmt: 'pct' },
  { id: 'conversion', label: '% conversión (goles/tiros)', tipo: 'ratio', fmt: 'pct' },
  { id: 'recoveries', label: 'Recuperaciones', tipo: 'contable' },
  { id: 'turnovers', label: 'Pérdidas', tipo: 'contable' },
  { id: 'balanceRec', label: 'Recuperaciones − pérdidas', tipo: 'contable' },
  { id: 'fouls', label: 'Faltas cometidas', tipo: 'contable' },
  { id: 'foulsReceived', label: 'Faltas recibidas', tipo: 'contable' },
  { id: 'yellow', label: 'Amarillas', tipo: 'contable' },
  { id: 'red', label: 'Rojas', tipo: 'contable' },
  { id: 'gfPista', label: 'Goles a favor en pista', tipo: 'contable' },
  { id: 'gcPista', label: 'Goles en contra en pista', tipo: 'contable' },
  { id: 'masMenos', label: '+/− en pista', tipo: 'contable' },
  { id: 'saves', label: 'Paradas (portero)', tipo: 'contable' },
  { id: 'gkOneVsOne', label: '1x1 ganados (portero)', tipo: 'contable' },
  { id: 'gkInterceptions', label: 'Intercepciones (portero)', tipo: 'contable' },
  { id: 'pctDistribucion', label: '% distribución buena (portero)', tipo: 'ratio', fmt: 'pct' },
]

export const METRICAS_OTRAS = [
  { id: 'asis:pct', label: 'Asistencia a entrenos (%)', tipo: 'media', fmt: 'pct', fuente: 'asistencia' },
  { id: 'bien:rpe', label: 'RPE medio', tipo: 'media', fmt: 'num', fuente: 'bienestar' },
  { id: 'bien:score', label: 'Bienestar medio (1-5)', tipo: 'media', fmt: 'num', fuente: 'bienestar' },
]

const BASE = ['seconds', 'goals', 'assists', 'shotsOn', 'shotsOff', 'shotsPost', 'recoveries', 'turnovers', 'fouls', 'foulsReceived', 'yellow', 'red', 'saves', 'gkOneVsOne', 'gkInterceptions', 'gkDistOk', 'gkDistBad', 'gfPista', 'gcPista']

const vacio = () => Object.fromEntries([...BASE, 'pj'].map((k) => [k, 0]))

function sumar(a, b) {
  BASE.forEach((k) => { a[k] += b[k] || 0 })
  a.pj += b.pj || 0
  return a
}

export function etiquetasAtalaya(analisis) {
  const s = new Set()
  analisis.forEach((a) => {
    ;(a.eventos || []).forEach((e) => s.add(e.l))
    Object.keys(a.totales || {}).forEach((l) => s.add(l))
  })
  return [...s].sort((x, y) => x.localeCompare(y))
}

export function catalogoMetricas(analisis = []) {
  return [
    ...METRICAS_QUINTETO.map((m) => ({ ...m, fuente: 'quinteto' })),
    ...etiquetasAtalaya(analisis).map((l) => ({ id: `at:${l}`, label: `${l} (vídeo)`, tipo: 'contable', fuente: 'atalaya' })),
    ...METRICAS_OTRAS,
  ]
}

export const PARTES = [{ id: 1, label: '1ª parte' }, { id: 2, label: '2ª parte' }, { id: 3, label: 'Prórroga' }]
const parteDe = (h) => (Number(h) >= 3 ? 3 : Number(h) || 1)

// ---------- Tramos de partido ----------
// Un tramo = un intervalo de minutos dentro de una parte ("1ª 0-5'"). La
// prórroga es un solo tramo. Solo hay datos con minuto para: minutos (por
// las rotaciones de Quinteto), goles/asistencias y goles en pista (por el
// minuto de cada gol) y las jugadas de Atalaya (por su minuto en la parte).
export const TAMANOS_TRAMO = [2, 4, 5, 10]
export const METRICAS_CON_TRAMO = new Set(['pj', 'minutos', 'minPorPartido', 'goals', 'assists', 'golesAsist', 'gfPista', 'gcPista', 'masMenos'])

export function listaTramos(tamano = 5, duracionParte = 20) {
  const size = Number(tamano) || 5
  const n = Math.ceil(duracionParte / size)
  const out = []
  ;[1, 2].forEach((h) => {
    for (let i = 0; i < n; i++) {
      const desde = i * size
      const hasta = Math.min((i + 1) * size, duracionParte)
      out.push({ id: `${h}:${i}`, parte: h, desde, hasta, label: `${h}ª ${desde}-${hasta}'` })
    }
  })
  out.push({ id: '3:0', parte: 3, desde: 0, hasta: null, label: 'Prórroga' })
  return out
}

// Filtro de tiempo: ¿el segundo `transcurrido` de la parte `half` cae en
// las partes/tramos elegidos? (sin tramos ni partes, todo vale)
export function filtroTiempo(partes = [], tramos = null) {
  const ids = tramos?.ids?.length ? new Set(tramos.ids) : null
  const size = Number(tramos?.tamano) || 5
  return (half, transcurrido) => {
    const pt = parteDe(half)
    if (partes.length && !partes.includes(pt)) return false
    if (!ids) return true
    if (pt === 3) return ids.has('3:0')
    if (transcurrido == null) return false
    return ids.has(`${pt}:${Math.floor(Math.max(0, transcurrido) / (size * 60))}`)
  }
}

const duracionParteSeg = (partido, half) => (Number(half) >= 3 ? (Number(partido.overtimeLength) || 5) : (Number(partido.halfLength) || 20)) * 60

// Segundos de un intervalo [a, b] (transcurridos en la parte) que caen en
// los tramos elegidos, troceando por el tamaño del tramo.
function segundosEnFiltro(half, a, b, filtro, size) {
  if (b <= a) return 0
  if (parteDe(half) === 3) return filtro(half, a) ? b - a : 0
  const paso = size * 60
  let total = 0
  for (let ini = Math.floor(a / paso) * paso; ini < b; ini += paso) {
    const x = Math.max(a, ini)
    const y = Math.min(b, ini + paso)
    if (y > x && filtro(half, x)) total += y - x
  }
  return total
}

// Estadísticas de un jugador limitadas a tramos de partido. null si no
// estuvo en el partido. `sinRotaciones` avisa de que no hay minutos.
export function statsJugadorTramos(partido, nombre, partes, tramos) {
  const n = norm(nombre)
  const enPartido = (partido.players || []).find((x) => norm(x.name) === n)
  if (!enPartido) return null
  const filtro = filtroTiempo(partes, tramos)
  const size = Number(tramos?.tamano) || 5
  const r = vacio()
  const rots = partido.rotations || []
  if (rots.length) {
    rots.filter((ro) => norm(ro.playerName) === n).forEach((ro) => {
      const len = duracionParteSeg(partido, ro.half)
      const a = len - Number(ro.startRemaining)
      const b = len - Number(ro.endRemaining ?? 0)
      if (Number.isFinite(a) && Number.isFinite(b)) r.seconds += segundosEnFiltro(ro.half, Math.max(0, a), Math.min(len, b), filtro, size)
    })
  } else r.sinRotaciones = true
  ;(partido.goalEvents || []).forEach((ev) => {
    if (typeof ev.remaining !== 'number') return
    if (!filtro(ev.half, duracionParteSeg(partido, ev.half) - ev.remaining)) return
    if (ev.type === 'for' && norm(ev.authorName) === n) r.goals++
    if (ev.type === 'for' && norm(ev.assistName) === n) r.assists++
    if (!(ev.onCourt || []).some((oc) => norm(oc.name) === n)) return
    if (ev.type === 'for') r.gfPista++
    else if (ev.type === 'against') r.gcPista++
  })
  r.pj = r.seconds > 0 || r.goals || r.gfPista || r.gcPista || (r.sinRotaciones && (enPartido.seconds || 0) > 0) ? 1 : 0
  return r
}

// Goles del equipo (cada gol una vez) con alguno de `nombres` en pista
// (o todos si no hay filtro de jugadores), dentro del filtro de tiempo.
function golesEquipo(partidos, nombres, filtro) {
  const set = nombres ? new Set(nombres.map(norm)) : null
  let gf = 0
  let gc = 0
  partidos.forEach((pa) => (pa.goalEvents || []).forEach((ev) => {
    const t = typeof ev.remaining === 'number' ? duracionParteSeg(pa, ev.half) - ev.remaining : null
    if (!filtro(ev.half, t)) return
    if (set && !(ev.onCourt || []).some((oc) => set.has(norm(oc.name)))) return
    if (ev.type === 'for') gf++
    else if (ev.type === 'against') gc++
  }))
  return { gf, gc }
}

// Estadísticas de un jugador (por nombre) en un partido, opcionalmente
// limitadas a ciertas partes. null = sin datos (no jugó o falta el desglose).
export function statsJugadorPartido(partido, nombre, partes = []) {
  const n = norm(nombre)
  const r = vacio()
  if (partes.length) {
    if (!(partido.halves || []).length) return null
    let alguna = false
    partido.halves.filter((h) => partes.includes(parteDe(h.half))).forEach((h) => {
      const p = (h.players || []).find((x) => norm(x.name) === n)
      if (p) {
        alguna = true
        sumar(r, p)
      }
    })
    if (!alguna) return null
  } else {
    const p = (partido.players || []).find((x) => norm(x.name) === n)
    if (!p) return null
    sumar(r, p)
  }
  ;(partido.goalEvents || []).forEach((ev) => {
    if (partes.length && !partes.includes(parteDe(ev.half))) return
    if (!(ev.onCourt || []).some((oc) => norm(oc.name) === n)) return
    if (ev.type === 'for') r.gfPista++
    else if (ev.type === 'against') r.gcPista++
  })
  r.pj = r.seconds > 0 || r.goals || r.saves || r.shotsOn ? 1 : 0
  return r
}

function contarAtalaya(analisis, playerId, etiqueta, partes, tramos = null) {
  let n = 0
  const conTramos = !!tramos?.ids?.length
  const filtro = filtroTiempo(partes, tramos)
  analisis.forEach((a) => {
    if ((partes.length || conTramos) && !a.conPartes) return
    if (conTramos && (a.eventos || []).every((e) => e.o === undefined)) return
    // Análisis importados antes de guardar las jugadas: solo hay totales.
    if (!a.eventos) {
      n += playerId ? (a.porJugador?.[playerId]?.[etiqueta] || 0) : (a.totales?.[etiqueta] || 0)
      return
    }
    ;(a.eventos || []).forEach((e) => {
      if (e.l !== etiqueta) return
      if ((partes.length || conTramos) && !filtro(e.h, e.o)) return
      if (playerId && !e.p.includes(playerId)) return
      n++
    })
  })
  return n
}

function valorDerivado(id, s) {
  const tiros = s.shotsOn + s.shotsOff + s.shotsPost
  switch (id) {
    case 'minutos': return Math.round(s.seconds / 60)
    case 'minPorPartido': return s.pj ? s.seconds / 60 / s.pj : null
    case 'golesAsist': return s.goals + s.assists
    case 'tiros': return tiros
    case 'pctPuerta': return tiros ? (s.shotsOn / tiros) * 100 : null
    case 'conversion': return tiros ? (s.goals / tiros) * 100 : null
    case 'balanceRec': return s.recoveries - s.turnovers
    case 'masMenos': return s.gfPista - s.gcPista
    case 'pctDistribucion': return s.gkDistOk + s.gkDistBad ? (s.gkDistOk / (s.gkDistOk + s.gkDistBad)) * 100 : null
    default: return s[id] ?? null
  }
}

function aplicarPor40(metrica, valor, seconds, por40) {
  if (!por40 || metrica.tipo !== 'contable' || valor == null) return valor
  return seconds > 0 ? (valor * 2400) / seconds : null
}

function rangoFechas(config, partidos) {
  if (config.desde || config.hasta) return { desde: config.desde || '0000-00-00', hasta: config.hasta || '9999-12-31' }
  const fechas = partidos.map((p) => p.date).sort()
  return { desde: fechas[0] || '0000-00-00', hasta: fechas[fechas.length - 1] || '9999-12-31' }
}

function asistenciaPct(asistencia, playerId, desde, hasta) {
  let pres = 0
  let base = 0
  Object.entries(asistencia || {}).forEach(([f, d]) => {
    if (f < desde || f > hasta) return
    const e = d?.estados?.[playerId]
    if (!e || ['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'].includes(e)) return
    base++
    if (e === 'presente' || e === 'lesion_presente') pres++
  })
  return base ? (pres / base) * 100 : null
}

function mediaBienestar(bienestar, playerId, desde, hasta, campo) {
  const vals = (bienestar || []).filter((b) => (!playerId || b.playerId === playerId) && b.fecha >= desde && b.fecha <= hasta).map((b) => b[campo]).filter((v) => typeof v === 'number')
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
}

export function seleccionarPartidos(partidos, config) {
  return partidos
    .filter((p) => !config.partidos?.length || config.partidos.includes(p.id))
    .filter((p) => !config.desde || p.date >= config.desde)
    .filter((p) => !config.hasta || p.date <= config.hasta)
    .filter((p) => !config.rival || p.rivalName === config.rival)
    .filter((p) => !config.competicion || (p.competition || '') === config.competicion)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}

export function seleccionarAnalisis(analisis, partidosSel, config) {
  if (config.analisis?.length) return analisis.filter((a) => config.analisis.includes(a.id))
  const ids = new Set(partidosSel.map((p) => p.id))
  return analisis.filter((a) => !a.partidoId || ids.has(a.partidoId))
}

export function construirTabla(datos, config) {
  const { partidos = [], analisis = [], players = [], asistencia = {}, bienestar = [] } = datos
  const partes = config.partes || []
  const tramos = config.tramos?.length ? { ids: config.tramos, tamano: config.tramoMin || 5 } : null
  const porTramo = (config.agrupar || 'jugador') === 'tramo'
  const cat = catalogoMetricas(analisis)
  const metricas = (config.metricas || []).map((id) => cat.find((m) => m.id === id)).filter(Boolean)
  const pSel = seleccionarPartidos(partidos, config)
  const aSel = seleccionarAnalisis(analisis, pSel, config)
  const jug = players.filter((p) => !config.jugadores?.length || config.jugadores.includes(p.id))
  const { desde, hasta } = rangoFechas(config, pSel)
  const notas = []
  const sinPartes = partes.length && !tramos && !porTramo ? pSel.filter((p) => !(p.halves || []).length) : []
  if (sinPartes.length) notas.push(`${sinPartes.length} partido(s) sin desglose por parte excluidos (importados antes de guardarse el desglose; vuelve a importarlos desde Quinteto): ${sinPartes.map((p) => `${p.date} ${p.rivalName}`).join(', ')}.`)
  if (partes.length && aSel.some((a) => !a.conPartes)) notas.push('Algún análisis de Atalaya no tiene marcados los inicios de parte: sus jugadas no cuentan al filtrar por partes.')
  const partidosValidos = pSel.filter((p) => !sinPartes.includes(p))
  if (tramos || porTramo) {
    const fuera = metricas.filter((m) => m.fuente === 'quinteto' && !METRICAS_CON_TRAMO.has(m.id))
    if (fuera.length) notas.push(`Por tramo solo hay minuto para minutos, goles, asistencias y goles en pista (+ jugadas de Atalaya). Sin dato por tramo: ${fuera.map((m) => m.label).join(', ')}.`)
    const sinRot = partidosValidos.filter((p) => !(p.rotations || []).length)
    if (sinRot.length) notas.push(`${sinRot.length} partido(s) sin rotaciones: sin minutos por tramo (vuelve a importarlos desde Quinteto): ${sinRot.map((p) => `${p.date} ${p.rivalName}`).join(', ')}.`)
    if (aSel.some((a) => !a.conPartes || (a.eventos || []).every((e) => e.o === undefined))) notas.push('Los análisis de Atalaya sin inicios de parte marcados (o importados antes de esta versión) no cuentan por tramo.')
  }
  // Estadísticas de un jugador en un partido según el filtro de tiempo activo.
  const statsDe = (pa, nombre, partesUsar, tramosUsar) => (tramosUsar ? statsJugadorTramos(pa, nombre, partesUsar, tramosUsar) : statsJugadorPartido(pa, nombre, partesUsar))

  const valoresJugador = (player, lista, partesUsar) => {
    const acc = vacio()
    lista.forEach((pa) => {
      const s = statsDe(pa, player.nombre, partesUsar, tramos)
      if (s) sumar(acc, s)
    })
    return acc
  }

  const celdas = (s, playerId, analisisUsar, partesUsar, tramosUsar = tramos) => {
    const out = {}
    metricas.forEach((m) => {
      let v
      if (tramosUsar && m.fuente === 'quinteto' && !METRICAS_CON_TRAMO.has(m.id)) v = null
      else if (tramosUsar && (m.id === 'minutos' || m.id === 'minPorPartido') && s.sinMinutos) v = null
      else if (m.fuente === 'atalaya') v = contarAtalaya(analisisUsar, playerId, m.id.slice(3), partesUsar, tramosUsar)
      else if (m.id === 'asis:pct') v = playerId ? asistenciaPct(asistencia, playerId, desde, hasta) : null
      else if (m.id === 'bien:rpe') v = mediaBienestar(bienestar, playerId, desde, hasta, 'rpe')
      else if (m.id === 'bien:score') v = mediaBienestar(bienestar, playerId, desde, hasta, 'score')
      else v = valorDerivado(m.id, s)
      out[m.id] = aplicarPor40(m, v, s.seconds, config.por40)
    })
    return out
  }

  // En filas de equipo, cada gol cuenta una vez (no una por jugador en pista).
  const nombresFiltro = config.jugadores?.length ? jug.map((p) => p.nombre) : null
  const golesFiltro = (lista, partesUsar, tramosUsar) => {
    const { gf, gc } = golesEquipo(lista, nombresFiltro, filtroTiempo(partesUsar, tramosUsar))
    return { gfPista: gf, gcPista: gc }
  }

  let filas = []
  let columnas = metricas.map((m) => ({ id: m.id, label: m.label, fmt: m.fmt || (m.tipo === 'contable' && config.por40 ? 'num' : 'int') }))
  const agrupar = config.agrupar || 'jugador'

  if (agrupar === 'jugador') {
    filas = jug.map((p) => {
      const s = valoresJugador(p, partidosValidos, partes)
      return { id: p.id, label: p.nombre, sub: p.posicion, minutos: Math.round(s.seconds / 60), valores: celdas(s, p.id, aSel, partes) }
    }).filter((f) => !config.minMinutos || f.minutos >= config.minMinutos)
  } else if (agrupar === 'partido') {
    filas = partidosValidos.map((pa) => {
      const s = vacio()
      jug.forEach((p) => {
        const x = statsDe(pa, p.nombre, partes, tramos)
        if (x) sumar(s, x)
      })
      Object.assign(s, golesFiltro([pa], partes, tramos))
      const aPa = aSel.filter((a) => a.partidoId === pa.id)
      return { id: pa.id, label: `${pa.date} · ${pa.rivalName}`, sub: `${pa.teamGoals}-${pa.rivalScore}`, valores: celdas(s, null, aPa, partes) }
    })
  } else if (agrupar === 'parte') {
    filas = PARTES.filter((pt) => !partes.length || partes.includes(pt.id)).map((pt) => {
      const s = vacio()
      partidosValidos.filter((pa) => (pa.halves || []).length).forEach((pa) => jug.forEach((p) => {
        const x = statsJugadorPartido(pa, p.nombre, [pt.id])
        if (x) sumar(s, x)
      }))
      Object.assign(s, golesFiltro(partidosValidos.filter((pa) => (pa.halves || []).length), [pt.id], null))
      return { id: `parte-${pt.id}`, label: pt.label, valores: celdas(s, null, aSel, [pt.id], null) }
    })
    if (!partidosValidos.some((pa) => (pa.halves || []).length) && !aSel.some((a) => a.conPartes)) filas = []
    if (partidosValidos.some((pa) => !(pa.halves || []).length)) notas.push('La agrupación por partes solo usa los partidos con desglose por parte.')
  } else if (agrupar === 'tramo') {
    const size = Number(config.tramoMin) || 5
    const dur = Math.max(20, ...partidosValidos.map((pa) => Number(pa.halfLength) || 20))
    const lista = listaTramos(size, dur)
      .filter((t) => !partes.length || partes.includes(t.parte))
      .filter((t) => !config.tramos?.length || config.tramos.includes(t.id))
    const hayProrroga = partidosValidos.some((pa) => (pa.goalEvents || []).some((e) => Number(e.half) >= 3) || (pa.rotations || []).some((r) => Number(r.half) >= 3))
    filas = lista.filter((t) => t.parte !== 3 || hayProrroga).map((t) => {
      const tr = { ids: [t.id], tamano: size }
      const s = vacio()
      partidosValidos.forEach((pa) => jug.forEach((p) => {
        const x = statsJugadorTramos(pa, p.nombre, [], tr)
        if (x) sumar(s, x)
      }))
      Object.assign(s, golesFiltro(partidosValidos, [], tr))
      if (!partidosValidos.some((pa) => (pa.rotations || []).length)) s.sinMinutos = true
      return { id: `tramo-${t.id}`, label: t.label, valores: celdas(s, null, aSel, [], tr) }
    })
  } else if (agrupar === 'matriz') {
    const m = cat.find((x) => x.id === config.metricaMatriz) || metricas[0] || cat[1]
    columnas = partidosValidos.map((pa) => ({ id: pa.id, label: `${pa.date.slice(5)} ${pa.rivalName}`, fmt: m.fmt || 'int' }))
    filas = jug.map((p) => {
      const valores = {}
      let total = 0
      partidosValidos.forEach((pa) => {
        const s = statsDe(pa, p.nombre, partes, tramos)
        if (!s) { valores[pa.id] = null; return }
        const v = m.fuente === 'atalaya' ? contarAtalaya(aSel.filter((a) => a.partidoId === pa.id), p.id, m.id.slice(3), partes, tramos) : tramos && m.fuente === 'quinteto' && !METRICAS_CON_TRAMO.has(m.id) ? null : valorDerivado(m.id, s)
        valores[pa.id] = aplicarPor40(m, v, s.seconds, config.por40)
        if (typeof valores[pa.id] === 'number') total += valores[pa.id]
      })
      return { id: p.id, label: p.nombre, sub: p.posicion, valores, total }
    }).sort((x, y) => y.total - x.total)
    notas.unshift(`Matriz: ${m.label}${config.por40 && m.tipo === 'contable' ? ' por 40 minutos' : ''}. Vacío = no jugó o sin datos.`)
  }

  if (config.orden?.id) {
    const { id, dir } = config.orden
    filas.sort((a, b) => {
      const va = id === '_label' ? a.label : a.valores[id]
      const vb = id === '_label' ? b.label : b.valores[id]
      if (va == null) return 1
      if (vb == null) return -1
      const c = typeof va === 'string' ? va.localeCompare(vb) : va - vb
      return dir === 'asc' ? c : -c
    })
  }

  return { columnas, filas, notas, partidos: partidosValidos.length, analisis: aSel.length, desde, hasta }
}

export function formatear(v, fmt) {
  if (v == null || Number.isNaN(v)) return '—'
  if (fmt === 'pct') return `${Math.round(v)}%`
  if (fmt === 'num') return (Math.round(v * 10) / 10).toLocaleString('es-ES')
  return String(Math.round(v))
}

// Tabla a CSV (separador «;» para Excel en español).
export function tablaACsv(tabla, titulo = '') {
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const cab = ['', ...tabla.columnas.map((c) => c.label)]
  const filas = tabla.filas.map((f) => [f.label, ...tabla.columnas.map((c) => formatear(f.valores[c.id], c.fmt))])
  return [titulo ? esc(titulo) : null, cab.map(esc).join(';'), ...filas.map((r) => r.map(esc).join(';'))].filter(Boolean).join('\r\n')
}
