// Análisis que cruzan secciones para sugerir, nunca para exigir: planificado
// frente a hecho, trabajo de la semana frente a lo que pasó en el partido,
// avisos de convocatoria, memoria de temporada y vínculos de los principios
// del modelo de juego. Lógica pura: recibe los datos ya leídos.
import { minutosPorContenido, minutosSesion, CONTENIDOS_BASE } from './sesionesEngine.js'
import { statsJugadorTramos, construirTabla } from './informesEngine.js'

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()

function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

function lunes(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7))
  return t.toISOString().slice(0, 10)
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export function diaSemana(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d}/${m}`
}

const etiquetaContenido = (id) => CONTENIDOS_BASE.find((c) => c.id === id)?.label || id
const r1 = (v) => Math.round(v * 10) / 10

// ---------- 1. Planificado frente a hecho ----------

// RPE medio esperable por fase de carga (orientativo).
export const RPE_ESPERADO = { recuperacion: [2, 4], estimulacion: [5, 7], optimizacion: [3, 5], competitiva: [2, 4], pretemporada: [5, 8] }

// Una sesión cuenta como hecha si está marcada como hecha, si se registró
// sin estado (sesión ya hecha) o si es pasada y ese día se pasó lista.
export function estadoReal(s, hoyISO, asistencia) {
  if (s.estado !== 'planificada') return 'hecha'
  if (s.fecha > hoyISO) return 'prevista'
  return Object.keys(asistencia?.[s.fecha]?.estados || {}).length ? 'probable' : 'sin_confirmar'
}

export function planVsReal({ sesiones = [], asistencia = {}, rpePorFecha = () => null, fechasPartido = [], hoyISO, semanas = 4 }) {
  const partidos = new Set(fechasPartido)
  const inicio = lunes(hoyISO)
  const out = []
  for (let i = 0; i < semanas; i++) {
    const desde = sumarDias(inicio, -7 * i)
    const hasta = sumarDias(desde, 6)
    const ss = sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    const plan = {}
    const hecho = {}
    const filas = ss.map((s) => {
      const estado = estadoReal(s, hoyISO, asistencia)
      const mins = minutosPorContenido(s)
      Object.entries(mins).forEach(([c, m]) => { plan[c] = (plan[c] || 0) + m })
      if (estado === 'hecha' || estado === 'probable') Object.entries(mins).forEach(([c, m]) => { hecho[c] = (hecho[c] || 0) + m })
      const rpe = estado === 'prevista' ? null : rpePorFecha(s.fecha)
      const esperado = RPE_ESPERADO[s.faseCarga] || null
      const desvio = rpe != null && esperado ? (rpe > esperado[1] + 0.5 ? 'alto' : rpe < esperado[0] - 0.5 ? 'bajo' : null) : null
      return { sesion: s, estado, minutos: minutosSesion(s), rpe, esperado, desvio }
    })
    const conSesion = new Set(ss.map((s) => s.fecha))
    const entrenosSinSesion = Object.keys(asistencia)
      .filter((f) => f >= desde && f <= hasta && f <= hoyISO && !partidos.has(f) && !conSesion.has(f))
      .filter((f) => Object.values(asistencia[f]?.estados || {}).some((e) => e === 'presente' || e === 'lesion_presente'))
      .sort()
    const minPlan = Object.values(plan).reduce((a, b) => a + b, 0)
    const minHecho = Object.values(hecho).reduce((a, b) => a + b, 0)
    out.push({ desde, hasta, filas, plan, hecho, minPlan: Math.round(minPlan), minHecho: Math.round(minHecho), entrenosSinSesion })
  }
  return out
}

// Sugerencias a partir del plan frente a lo hecho (descartables una a una).
export function sugerenciasPlanReal(semanasPR) {
  const out = []
  semanasPR.forEach((sem) => {
    sem.filas.forEach((f) => {
      if (f.estado === 'sin_confirmar') out.push({ clave: `pr-conf-${f.sesion.id}`, nivel: 'info', texto: `La sesión del ${diaSemana(f.sesion.fecha)} sigue como planificada.`, detalle: '¿Se hizo? Con un clic cuenta como hecha.', sesionId: f.sesion.id })
      if (f.desvio) out.push({ clave: `pr-rpe-${f.sesion.id}`, nivel: f.desvio === 'alto' ? 'media' : 'info', texto: `${diaSemana(f.sesion.fecha)}: RPE medio ${r1(f.rpe)}, ${f.desvio === 'alto' ? 'más alto' : 'más bajo'} de lo habitual para una sesión de ${f.sesion.faseCarga} (${f.esperado[0]}-${f.esperado[1]}).` })
    })
    Object.entries(sem.plan).forEach(([c, m]) => {
      const hecho = sem.hecho[c] || 0
      const pendiente = sem.filas.some((f) => f.estado === 'prevista' && minutosPorContenido(f.sesion)[c])
      if (!pendiente && m >= 10 && hecho < m * 0.5) out.push({ clave: `pr-cont-${sem.desde}-${c}`, nivel: 'info', texto: `Semana del ${diaSemana(sem.desde)}: ${etiquetaContenido(c)} planificado ${Math.round(m)}' y hecho ${Math.round(hecho)}'.` })
    })
    sem.entrenosSinSesion.forEach((f) => out.push({ clave: `pr-sin-${f}`, nivel: 'info', texto: `El ${diaSemana(f)} se pasó lista pero no hay sesión registrada.`, detalle: 'Si quieres que cuente en contenidos y carga, regístrala; si no, descarta.' }))
  })
  return out
}

// ---------- 2. Trabajo de la semana frente al partido ----------

export const RELACIONES = [
  { contenido: 'AP', lado: 'for', fases: ['Ataque Posicional', 'Incorporación'], label: 'goles a favor en ataque posicional' },
  { contenido: 'DP', lado: 'against', fases: ['Ataque Posicional', 'Incorporación'], label: 'goles en contra en ataque posicional del rival' },
  { contenido: 'TO', lado: 'for', fases: ['Recuperación', 'Transición'], label: 'goles a favor en transición' },
  { contenido: 'TD', lado: 'against', fases: ['Recuperación', 'Transición'], label: 'goles en contra en transición' },
  { contenido: 'ABP', lado: 'for', fases: ['ABP', '6M (Penalti)', '10M (Doble penalti)'], label: 'goles a favor a balón parado' },
  { contenido: 'ABP', lado: 'against', fases: ['ABP', '6M (Penalti)', '10M (Doble penalti)'], label: 'goles en contra a balón parado' },
  { contenido: '5x4', lado: 'for', fases: ['5x4', '4x3'], label: 'goles a favor en superioridad' },
]

// Para cada contenido: minutos trabajados en los 7 días previos a cada
// partido y goles de la fase relacionada. Compara los partidos con más
// trabajo (mitad alta) con los de menos. Es un indicio, no una prueba.
export function trabajoVsResultados(sesiones, partidos, { ventana = 7, minimo = 6 } = {}) {
  const hechas = sesiones.filter((s) => s.estado !== 'planificada')
  const conFase = partidos.filter((p) => (p.goalEvents || []).some((e) => e.phase))
  return RELACIONES.map((rel) => {
    const filas = conFase.map((p) => {
      const desde = sumarDias(p.date, -ventana)
      const min = hechas.filter((s) => s.fecha >= desde && s.fecha < p.date).reduce((a, s) => a + (minutosPorContenido(s)[rel.contenido] || 0), 0)
      const goles = (p.goalEvents || []).filter((e) => e.type === rel.lado && rel.fases.includes(e.phase)).length
      return { partido: p, min, goles }
    }).sort((a, b) => a.min - b.min)
    const n = filas.length
    const mitad = Math.floor(n / 2)
    const bajo = filas.slice(0, mitad)
    const alto = filas.slice(n - mitad)
    const media = (l, k) => (l.length ? l.reduce((a, x) => a + x[k], 0) / l.length : null)
    const fiable = n >= minimo && mitad >= 3 && media(alto, 'min') > media(bajo, 'min')
    const mAlto = media(alto, 'goles')
    const mBajo = media(bajo, 'goles')
    const mejor = fiable && mAlto !== mBajo ? (rel.lado === 'for' ? mAlto > mBajo : mAlto < mBajo) : null
    return { ...rel, n, fiable, alto: { n: alto.length, min: media(alto, 'min'), goles: mAlto }, bajo: { n: bajo.length, min: media(bajo, 'min'), goles: mBajo }, mejor, filas }
  })
}

export function sugerenciasRelaciones(rels) {
  return rels.filter((r) => r.fiable && r.mejor != null && Math.abs(r.alto.goles - r.bajo.goles) >= 0.3).map((r) => ({
    clave: `rel-${r.contenido}-${r.lado}-${r.n}`,
    nivel: r.mejor ? 'info' : 'media',
    texto: `Con más ${etiquetaContenido(r.contenido)} en la semana (≈${Math.round(r.alto.min)}') hubo ${r1(r.alto.goles)} ${r.label} por partido; con menos (≈${Math.round(r.bajo.min)}'), ${r1(r.bajo.goles)}.`,
    detalle: r.mejor ? 'Parece ir en la buena dirección (indicio, no prueba).' : 'No se nota mejora con más trabajo: quizá revisar cómo se entrena (indicio, no prueba).',
  }))
}

// ---------- 3. Avisos de convocatoria ----------

const puestoBase = (p) => (p === 'Ala-Cierre' ? 'Cierre' : p === 'Ala-Pívot' ? 'Pívot' : p)
const EQUIPO_LABEL = { primer: 'el primer equipo', filial: 'el filial', juvb: 'el Juvenil B' }

export function avisosConvocatoria({ fecha, convocados = [], players = [], movs = [], partidosNpa = [], dispPorId = {}, tarjetasPorId = {} }) {
  const out = []
  const conv = convocados.map((id) => players.find((p) => p.id === id)).filter(Boolean)
  const hace = (f) => {
    const [a, b, c] = f.split('-').map(Number)
    const [x, y, z] = fecha.split('-').map(Number)
    return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86400000)
  }
  conv.forEach((p) => {
    movs.filter((m) => m.playerId === p.id && m.sentido === 'sale' && m.fecha <= fecha && hace(m.fecha) <= 3).forEach((m) => {
      const d = hace(m.fecha)
      out.push({ clave: `cv-mov-${fecha}-${p.id}-${m.fecha}`, nivel: m.actividad === 'partido' ? 'media' : 'info', texto: `${p.nombre}: ${m.actividad === 'partido' ? 'jugó' : 'entrenó'} con ${EQUIPO_LABEL[m.equipo] || m.equipo || 'otro equipo'} ${d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`}${m.minutos ? ` (${m.minutos}')` : ''}.` })
    })
    partidosNpa.filter((m) => m.date < fecha && hace(m.date) <= 3).forEach((m) => {
      const x = (m.players || []).find((pl) => norm(pl.name) === norm(p.nombre))
      const min = x ? Math.round((x.seconds || 0) / 60) : 0
      if (min >= 30) out.push({ clave: `cv-min-${fecha}-${p.id}-${m.id}`, nivel: 'info', texto: `${p.nombre}: ${min}' hace ${hace(m.date)} días contra ${m.rivalName}.` })
    })
    const t = tarjetasPorId[p.id]
    if (t?.aUnaDeSancion) out.push({ clave: `cv-tar-${fecha}-${p.id}`, nivel: 'media', texto: `${p.nombre} está a una amarilla de sanción.` })
    const d = dispPorId[p.id]
    if (d && ['restricciones', 'readaptacion', 'seguimiento'].includes(d.estado)) out.push({ clave: `cv-disp-${fecha}-${p.id}-${d.estado}`, nivel: 'media', texto: `${p.nombre} va convocado ${d.estado === 'readaptacion' ? 'en readaptación' : d.estado === 'seguimiento' ? 'en seguimiento' : 'con restricciones'}${d.restriccion ? `: ${d.restriccion}` : ''}.` })
  })
  if (conv.length >= 8) {
    const n = (pu) => conv.filter((p) => puestoBase(p.posicion) === pu).length
    if (n('Portero') < 2) out.push({ clave: `cv-por-${fecha}-${n('Portero')}`, nivel: 'media', texto: `Solo ${n('Portero')} portero${n('Portero') === 1 ? '' : 's'} convocado${n('Portero') === 1 ? '' : 's'}.` })
    ;['Cierre', 'Pívot'].forEach((pu) => { if (n(pu) === 0) out.push({ clave: `cv-pu-${fecha}-${pu}`, nivel: 'info', texto: `No hay ningún ${pu.toLowerCase()} de origen en la convocatoria.` }) })
  }
  // Finales de parte: mejores +/− en los últimos 5' de cada parte.
  const tramos = { ids: ['1:3', '2:3'], tamano: 5 }
  const fin = conv.map((p) => {
    let seconds = 0
    let mm = 0
    partidosNpa.forEach((m) => {
      const s = statsJugadorTramos(m, p.nombre, [], tramos)
      if (s) { seconds += s.seconds; mm += s.gfPista - s.gcPista }
    })
    return { p, seconds, mm }
  }).filter((x) => x.seconds >= 600 && x.mm > 0).sort((a, b) => b.mm - a.mm).slice(0, 3)
  if (fin.length) out.push({ clave: `cv-fin-${fecha}-${fin.map((x) => x.p.id).join('-')}`, nivel: 'info', texto: `Para los finales de parte, mejor +/− en los últimos 5': ${fin.map((x) => `${x.p.nombre} (+${x.mm})`).join(', ')}.` })
  return out
}

// ---------- 7. Memoria de temporada ----------

export function memoriaTemporada({ partidos = [], sesiones = [], asistencia = {}, injuries = [], movs = [], players = [], desde, hasta }) {
  const pSel = partidos.filter((p) => (!desde || p.date >= desde) && (!hasta || p.date <= hasta)).sort((a, b) => (a.date < b.date ? -1 : 1))
  const rec = { pj: pSel.length, g: 0, e: 0, p: 0, gf: 0, gc: 0 }
  pSel.forEach((p) => {
    const a = Number(p.teamGoals) || 0
    const b = Number(p.rivalScore) || 0
    rec.gf += a
    rec.gc += b
    if (a > b) rec.g++
    else if (a === b) rec.e++
    else rec.p++
  })
  const fases = {}
  pSel.forEach((p) => (p.goalEvents || []).forEach((e) => {
    const k = e.phase || 'Sin fase'
    fases[k] = fases[k] || { favor: 0, contra: 0 }
    if (e.type === 'for') fases[k].favor++
    else if (e.type === 'against') fases[k].contra++
  }))
  const tabla = construirTabla({ partidos: pSel, analisis: [], players }, { metricas: ['pj', 'minutos', 'goals', 'assists', 'masMenos'], agrupar: 'jugador', desde, hasta })
  const top = (id, n = 3) => [...tabla.filas].filter((f) => (f.valores[id] ?? 0) > 0).sort((a, b) => b.valores[id] - a.valores[id]).slice(0, n).map((f) => ({ nombre: f.label, valor: f.valores[id] }))
  const tramos = construirTabla({ partidos: pSel, analisis: [], players }, { metricas: ['gfPista', 'gcPista'], agrupar: 'tramo', tramoMin: 10 })
  const sSel = sesiones.filter((s) => s.estado !== 'planificada' && (!desde || s.fecha >= desde) && (!hasta || s.fecha <= hasta))
  const contenidos = {}
  sSel.forEach((s) => Object.entries(minutosPorContenido(s)).forEach(([c, m]) => { contenidos[c] = (contenidos[c] || 0) + m }))
  let pres = 0
  let base = 0
  Object.entries(asistencia).forEach(([f, d]) => {
    if ((desde && f < desde) || (hasta && f > hasta)) return
    Object.values(d?.estados || {}).forEach((e) => {
      if (['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'].includes(e)) return
      base++
      if (e === 'presente' || e === 'lesion_presente') pres++
    })
  })
  const lesiones = injuries.filter((i) => (!desde || (i.fechaLesion || '') >= desde) && (!hasta || (i.fechaLesion || '') <= hasta))
  const mSel = movs.filter((m) => (!desde || m.fecha >= desde) && (!hasta || m.fecha <= hasta))
  const movPorEquipo = {}
  mSel.forEach((m) => { const k = m.sentido === 'entra' ? 'entran' : (m.equipo || 'otro'); movPorEquipo[k] = (movPorEquipo[k] || 0) + 1 })
  return {
    desde: desde || pSel[0]?.date || '', hasta: hasta || pSel[pSel.length - 1]?.date || '',
    rec, fases, partidos: pSel,
    lideres: { minutos: top('minutos'), goles: top('goals'), asistencias: top('assists'), masMenos: top('masMenos') },
    tramos: tramos.filas.map((f) => ({ label: f.label, gf: f.valores.gfPista ?? 0, gc: f.valores.gcPista ?? 0 })),
    sesiones: sSel.length,
    minutosEntreno: Math.round(sSel.reduce((a, s) => a + minutosSesion(s), 0)),
    contenidos: Object.entries(contenidos).map(([c, m]) => ({ id: c, label: etiquetaContenido(c), min: Math.round(m) })).sort((a, b) => b.min - a.min),
    asistenciaPct: base ? Math.round((pres / base) * 100) : null,
    lesiones: lesiones.length,
    movimientos: mSel.length, movPorEquipo,
  }
}

export function memoriaATexto(m, { equipo = '', titulo = 'Memoria' } = {}) {
  const l = []
  l.push(`${titulo}${equipo ? ` · ${equipo}` : ''} (${m.desde} a ${m.hasta})`)
  l.push(`Partidos: ${m.rec.pj} (${m.rec.g}G ${m.rec.e}E ${m.rec.p}P) · goles ${m.rec.gf}-${m.rec.gc}`)
  const fases = Object.entries(m.fases).map(([k, v]) => `${k} ${v.favor}-${v.contra}`).join(', ')
  if (fases) l.push(`Goles por fase (favor-contra): ${fases}`)
  if (m.tramos.length) l.push(`Goles por tramo de 10': ${m.tramos.map((t) => `${t.label} ${t.gf}-${t.gc}`).join(', ')}`)
  const lid = (k, nombre) => (m.lideres[k].length ? `${nombre}: ${m.lideres[k].map((x) => `${x.nombre} ${x.valor}`).join(', ')}` : null)
  ;[lid('minutos', 'Más minutos'), lid('goles', 'Goleadores'), lid('asistencias', 'Asistentes'), lid('masMenos', 'Mejor +/−')].filter(Boolean).forEach((x) => l.push(x))
  l.push(`Entrenamientos registrados: ${m.sesiones} (${m.minutosEntreno} min)${m.asistenciaPct != null ? ` · asistencia ${m.asistenciaPct}%` : ''}`)
  if (m.contenidos.length) l.push(`Contenidos (min): ${m.contenidos.map((c) => `${c.label} ${c.min}`).join(', ')}`)
  l.push(`Lesiones: ${m.lesiones} · movimientos con otros equipos: ${m.movimientos}`)
  return l.join('\n')
}

// ---------- 8. Principios del modelo de juego ----------

// Dónde aparece un principio sin tener que enlazarlo a mano: sesiones,
// tareas, jugadas y etiquetas de Atalaya cuyo texto contiene su nombre o
// alguna de sus palabras clave.
export function vinculosPrincipio(principio, { sesiones = [], tareas = [], jugadas = [], etiquetas = [], documentos = [] }) {
  const terminos = [principio.nombre, ...String(principio.palabras || '').split(',')].map(norm).filter((t) => t.length >= 3)
  if (!terminos.length) return { sesiones: [], tareas: [], jugadas: [], etiquetas: [], documentos: [] }
  const toca = (...txt) => {
    const t = norm(txt.flat().join(' '))
    return terminos.some((x) => t.includes(x))
  }
  return {
    sesiones: sesiones.filter((s) => toca(s.titulo, s.objetivo, s.etiquetas || [], (s.bloques || []).map((b) => `${b.nombre || ''} ${b.notas || ''}`))).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)),
    tareas: tareas.filter((t) => toca(t.nombre, t.objetivo, t.descripcion, t.etiquetas || [])),
    jugadas: jugadas.filter((j) => toca(j.nombre, j.notas, j.descripcion)),
    etiquetas: etiquetas.filter((e) => toca(e)),
    documentos: documentos.filter((d) => toca(d.nombre, d.etiquetas || [], d.notas)),
  }
}

// ---------- 5. Objetivos individuales sugeridos ----------

// Compara al jugador con la media del equipo (por 40') y propone objetivos
// solo cuando la diferencia es clara y hay minutos suficientes. Son ideas
// para el plan individual: se añaden con un clic o se descartan.
export function objetivosSugeridos({ jugador, equipo, asistenciaPct = null, existentes = [] }) {
  const out = []
  if (!jugador) return out
  const min = jugador.minutos || 0
  const ya = (txt) => existentes.some((o) => norm(o.texto).includes(norm(txt).slice(0, 18)))
  const add = (clave, texto, area, motivo) => { if (!ya(texto)) out.push({ clave: `obj-${jugador.id}-${clave}`, texto, area, detalle: motivo }) }
  if (min >= 60 && equipo.turnovers > 0 && jugador.turnovers > equipo.turnovers * 1.3) add('perd', 'Reducir pérdidas de balón en zonas de riesgo', 'Táctica', `${r1(jugador.turnovers)} pérdidas/40' frente a ${r1(equipo.turnovers)} del equipo.`)
  if (min >= 60 && equipo.recoveries > 0 && jugador.recoveries < equipo.recoveries * 0.6) add('rec', 'Más intensidad y anticipación sin balón', 'Táctica', `${r1(jugador.recoveries)} recuperaciones/40' frente a ${r1(equipo.recoveries)} del equipo.`)
  if ((jugador.tiros || 0) >= 8 && equipo.pctPuerta != null && jugador.pctPuerta != null && jugador.pctPuerta < equipo.pctPuerta - 15) add('tiro', 'Mejorar la precisión en el tiro', 'Técnica', `${Math.round(jugador.pctPuerta)}% a puerta frente a ${Math.round(equipo.pctPuerta)}% del equipo.`)
  if (min >= 100 && (jugador.masMenos ?? 0) <= -3) add('mm', 'Revisar comportamiento defensivo en pista (balance de goles)', 'Táctica', `+/− de ${jugador.masMenos} en ${min}'.`)
  if (asistenciaPct != null && asistenciaPct < 75) add('asis', 'Mejorar la asistencia a los entrenamientos', 'Psicológica / conducta', `Asistencia del ${Math.round(asistenciaPct)}%.`)
  return out
}
