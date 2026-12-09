// «Cuerpo técnico virtual» para el entrenador que lo hace todo: lo que haría
// cada miembro de un staff completo, calculado con los datos que ya hay.
// Todo son propuestas y avisos opcionales. Lógica pura.
import { minutosPorContenido, minutosSesion, CONTENIDOS_BASE, ultimaVezContenidos } from './sesionesEngine.js'

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const r1 = (v) => Math.round(v * 10) / 10
function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
function dias(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}
const etiqueta = (c) => CONTENIDOS_BASE.find((x) => x.id === c)?.label || c

// ---------- 4. Semáforo de carga (ratio aguda:crónica) ----------
// Carga diaria por jugador = RPE × minutos (sRPE, Foster). Minutos: los de
// la sesión de ese día o, si jugó, sus minutos de partido. Los días con otro
// equipo sin RPE se estiman (RPE 6 × 75') y se marcan como estimados.
export const UMBRALES_ACWR = { bajo: 0.8, alto: 1.3, muyAlto: 1.5 }

export function cargasDiarias({ playerId, nombre, bienestar = [], sesiones = [], partidos = [], movs = [], hasta, diasAtras = 28 }) {
  const desde = sumarDias(hasta, -(diasAtras - 1))
  const out = {}
  const rpeDe = Object.fromEntries(bienestar.filter((b) => b.playerId === playerId && b.rpe != null && b.fecha >= desde && b.fecha <= hasta).map((b) => [b.fecha, b.rpe]))
  const minSesion = {}
  sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta && s.estado !== 'planificada').forEach((s) => { minSesion[s.fecha] = (minSesion[s.fecha] || 0) + minutosSesion(s) })
  const minPartido = {}
  partidos.filter((m) => m.date >= desde && m.date <= hasta).forEach((m) => {
    const x = (m.players || []).find((p) => norm(p.name) === norm(nombre))
    if (x) minPartido[m.date] = Math.round((x.seconds || 0) / 60)
  })
  Object.entries(rpeDe).forEach(([f, rpe]) => {
    const min = minPartido[f] ?? minSesion[f] ?? 75
    out[f] = { carga: rpe * min, estimada: minPartido[f] == null && minSesion[f] == null }
  })
  movs.filter((m) => m.playerId === playerId && m.sentido === 'sale' && m.fecha >= desde && m.fecha <= hasta).forEach((m) => {
    if (out[m.fecha]) { out[m.fecha].otroEquipo = true; return }
    out[m.fecha] = { carga: 6 * (Number(m.minutos) || 75), estimada: true, otroEquipo: true }
  })
  return out
}

export function acwr(diarias, hasta) {
  let aguda = 0
  let cronica = 0
  let estimados = 0
  let otro = 0
  for (let i = 0; i < 28; i++) {
    const f = sumarDias(hasta, -i)
    const d = diarias[f]
    if (!d) continue
    cronica += d.carga
    if (i < 7) { aguda += d.carga; if (d.estimada) estimados++; if (d.otroEquipo) otro++ }
  }
  const cronicaSemanal = cronica / 4
  const ratio = cronicaSemanal > 0 ? aguda / cronicaSemanal : null
  const nivel = ratio == null ? 'sin_datos' : ratio >= UMBRALES_ACWR.muyAlto ? 'muy_alto' : ratio >= UMBRALES_ACWR.alto ? 'alto' : ratio < UMBRALES_ACWR.bajo ? 'bajo' : 'ok'
  return { aguda: Math.round(aguda), cronicaSemanal: Math.round(cronicaSemanal), ratio: ratio == null ? null : r1(ratio), nivel, estimados, otroEquipo: otro }
}

export function semaforoCarga({ players, bienestar, sesiones, partidos, movs, hoy }) {
  return players.map((p) => ({ player: p, ...acwr(cargasDiarias({ playerId: p.id, nombre: p.nombre, bienestar, sesiones, partidos, movs, hasta: hoy }), hoy) }))
}

export function sugerenciasCarga(filas, hoy) {
  return filas.filter((f) => f.nivel === 'muy_alto' || (f.nivel === 'alto' && f.otroEquipo)).map((f) => ({
    clave: `carga-${f.player.id}-${hoy}`,
    nivel: f.nivel === 'muy_alto' ? 'media' : 'info',
    texto: `${f.player.nombre}: carga de esta semana ${f.ratio}× su media del último mes${f.otroEquipo ? ` (incluye ${f.otroEquipo} día${f.otroEquipo === 1 ? '' : 's'} con otro equipo)` : ''}.`,
    detalle: 'Valora bajar volumen o intensidad un día.',
  }))
}

// ---------- 5. Vuelta progresiva tras lesión ----------
export function vueltaProgresiva(lesion, hoy) {
  const alta = lesion.fechaAltaReal || lesion.fechaAltaEstimada
  if (!alta || lesion.estado !== 'De alta') return null
  const pasados = dias(alta, hoy)
  if (pasados < 0 || pasados > 28) return null
  const semanas = [
    { semana: 1, texto: 'Tareas sin oposición o con oposición pasiva; 50-60% del volumen del grupo; sin partido.' },
    { semana: 2, texto: 'Situaciones reducidas con oposición; 75% del volumen; minutos cortos si hay partido (10-15\').' },
    { semana: 3, texto: 'Sesión completa con el grupo; partido con minutos controlados (hasta 20-25\').' },
    { semana: 4, texto: 'Carga normal; vigilar el semáforo de carga y las molestias.' },
  ]
  const actual = Math.min(4, Math.floor(pasados / 7) + 1)
  return { alta, pasados, actual, semanas }
}

// ---------- 6. Patrones de salud ----------
export function patronesSalud({ injuries = [], bienestar = [], players = [], hoy }) {
  const out = []
  players.forEach((p) => {
    const suyas = injuries.filter((i) => i.playerId === p.id && i.fechaLesion && dias(i.fechaLesion, hoy) <= 90)
    const porZona = {}
    suyas.forEach((i) => { porZona[i.zona] = (porZona[i.zona] || 0) + 1 })
    Object.entries(porZona).filter(([, n]) => n >= 2).forEach(([zona, n]) => out.push({ clave: `salud-zona-${p.id}-${zona}-${n}`, nivel: 'media', texto: `${p.nombre}: ${n} lesiones o molestias en ${zona || 'la misma zona'} en los últimos 3 meses.`, detalle: 'Puede merecer trabajo preventivo específico o una consulta.' }))
    const ult = bienestar.filter((b) => b.playerId === p.id && b.fecha <= hoy).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 3)
    if (ult.length === 3 && ult.every((b) => b.sueno != null && b.sueno <= 2)) out.push({ clave: `salud-sueno-${p.id}-${ult[0].fecha}`, nivel: 'info', texto: `${p.nombre}: tres respuestas seguidas durmiendo mal.`, detalle: 'Una conversación breve puede ayudar.' })
    if (ult.length === 3 && ult.every((b) => b.dolorMuscular != null && b.dolorMuscular <= 2)) out.push({ clave: `salud-dolor-${p.id}-${ult[0].fecha}`, nivel: 'media', texto: `${p.nombre}: tres respuestas seguidas con mucho dolor muscular.` })
  })
  return out
}

// ---------- 9. Jugadores «olvidados» ----------
export function radarOlvidados({ players = [], partidos = [], bienestar = [], hoy, semanas = 5 }) {
  const out = []
  const recientes = [...partidos].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4)
  const desde = sumarDias(hoy, -7 * semanas)
  players.forEach((p) => {
    if (recientes.length >= 3) {
      const min = recientes.map((m) => { const x = (m.players || []).find((pl) => norm(pl.name) === norm(p.nombre)); return x ? (x.seconds || 0) / 60 : 0 })
      if (min.every((x) => x < 5)) out.push({ clave: `olv-min-${p.id}-${recientes[0].date}`, nivel: 'info', texto: `${p.nombre} apenas ha jugado en los últimos ${recientes.length} partidos.`, detalle: 'Quizá toque explicarle su situación o darle un objetivo.' })
    }
    const ultimoContacto = [...(p.observaciones || []), ...(p.objetivos || [])].map((o) => (o.creado || '').slice(0, 10)).filter(Boolean).sort().pop()
    if (!ultimoContacto || ultimoContacto < desde) out.push({ clave: `olv-fb-${p.id}-${hoy.slice(0, 7)}`, nivel: 'info', texto: ultimoContacto ? `Hace más de ${semanas} semanas que no anotas nada sobre ${p.nombre}.` : `Aún no hay ninguna observación ni objetivo de ${p.nombre}.`, detalle: 'Un minuto de feedback individual suele marcar la diferencia.' })
    const b = bienestar.filter((x) => x.playerId === p.id && x.fecha >= sumarDias(hoy, -21)).sort((a, b2) => (a.fecha < b2.fecha ? -1 : 1))
    if (b.length >= 4) {
      const s = (x) => ['estres', 'sueno', 'energia', 'condicionGeneral'].map((k) => x[k]).filter((v) => v != null)
      const media = (l) => { const v = l.flatMap(s); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : null }
      const ini = media(b.slice(0, 2))
      const fin = media(b.slice(-2))
      if (ini != null && fin != null && ini - fin >= 1) out.push({ clave: `olv-bien-${p.id}-${b[b.length - 1].fecha}`, nivel: 'media', texto: `El bienestar de ${p.nombre} ha bajado en las últimas semanas (${r1(ini)} → ${r1(fin)}).` })
    }
  })
  return out
}

// ---------- 2. Sesión en un minuto ----------
// Propone una sesión con tareas de la biblioteca según la fase de carga, el
// foco de la semana, lo que lleva tiempo sin entrenarse y los disponibles.
const FASE_PRINCIPAL = { recuperacion: 1, optimizacion: 2, competitiva: 1, estimulacion: 3, pretemporada: 3 }

export function proponerSesion({ tareas = [], sesiones = [], fecha, faseCarga = 'estimulacion', foco = '', disponibles = 12, porteros = 2 }) {
  const usadas = new Set(sesiones.filter((s) => s.fecha && dias(s.fecha, fecha) <= 14 && dias(s.fecha, fecha) > 0).flatMap((s) => (s.bloques || []).map((b) => b.tareaId).filter(Boolean)))
  const olvidados = ultimaVezContenidos(sesiones.filter((s) => s.fecha && s.fecha < fecha), fecha).filter((c) => ['AP', 'DP', 'TO', 'TD', 'ABP', '5x4'].includes(c.id)).slice(0, 3).map((c) => c.id)
  const focoN = norm(foco)
  const cabe = (t) => !t.jugadores || t.jugadores <= disponibles + 2
  const sinPorteros = (t) => porteros > 0 || !/porter/i.test(`${t.nombre} ${t.descripcion}`)
  // Tareas de sesiones que valoraste «Muy bien» o «Bien»: se proponen antes.
  const funcionaron = {}
  sesiones.filter((s) => s.valoracion === 'Muy bien' || s.valoracion === 'Bien').forEach((s) => (s.bloques || []).forEach((b) => { if (b.tareaId) funcionaron[b.tareaId] = Math.max(funcionaron[b.tareaId] || 0, s.valoracion === 'Muy bien' ? 1.5 : 0.75) }))
  const puntua = (t) => (funcionaron[t.id] || 0) + (usadas.has(t.id) ? -3 : 0) + (olvidados.includes(t.contenido) ? 2 : 0) + (focoN && norm(`${t.nombre} ${t.objetivo} ${t.descripcion}`).split(/\W+/).some((w) => w.length > 3 && focoN.includes(w)) ? 4 : 0) + (t.fotoFileId ? 0.5 : 0)
  const elegir = (filtro, n) => tareas.filter((t) => filtro(t) && cabe(t) && sinPorteros(t)).map((t) => ({ t, p: puntua(t) + Math.random() * 0.4 })).sort((a, b) => b.p - a.p).slice(0, n).map((x) => x.t)
  const calent = elegir((t) => t.momento === 'Calentamiento', faseCarga === 'recuperacion' ? 1 : 2)
  const principal = elegir((t) => t.momento === 'Principal' && (faseCarga !== 'recuperacion' || ['TEC', 'FIS', 'ABP'].includes(t.contenido)), FASE_PRINCIPAL[faseCarga] || 3)
  const vuelta = elegir((t) => t.momento === 'Vuelta a la calma', 1)
  const motivo = [foco && `foco: ${foco}`, olvidados.length && `poco trabajado: ${olvidados.map(etiqueta).join(', ')}`].filter(Boolean).join(' · ')
  return { motivo, tareas: [...calent, ...principal, ...vuelta] }
}

// ---------- 3. Ajuste sobre la marcha ----------
export function adaptarTarea(t, { disponibles, porteros }) {
  const consejos = []
  const n = Number(t.jugadores) || null
  if (n && disponibles < n) consejos.push(`Faltan ${n - disponibles}: usa comodín ${n - disponibles === 1 ? 'neutral' : 'o reduce a igualdad numérica'} y acorta el espacio un 20-25%.`)
  if (n && disponibles >= n + 3) consejos.push(`Sobran ${disponibles - n}: monta dos grupos en paralelo o rotaciones cortas por tiempo (1' dentro / 1' fuera).`)
  if (n && disponibles > n && disponibles < n + 3) consejos.push(`${disponibles - n} de más: comodines exteriores (apoyos a un toque) o entrada por oleadas.`)
  if (porteros === 1 && /porter/i.test(`${t.nombre} ${(t.pautas || []).join(' ')}`)) consejos.push('Un solo portero: una portería con portero y en la otra miniporterías o finalización a zona.')
  if (porteros === 0) consejos.push('Sin porteros: miniporterías o gol solo dentro del área tras pase.')
  if (!consejos.length) consejos.push('Encaja con los disponibles.')
  return consejos
}

// ---------- 7. Clips para la charla ----------
export function clipsTema(analisis = [], etiqueta, { playerId = null, max = 5 } = {}) {
  const out = []
  analisis.forEach((a) => (a.eventos || []).forEach((e) => {
    if (e.l !== etiqueta || (playerId && !(e.p || []).includes(playerId))) return
    out.push({ analisis: a.nombre, t: e.t, h: e.h, o: e.o, p: e.p || [] })
  }))
  return out.sort((x, y) => (y.p.length - x.p.length) || (x.t - y.t)).slice(0, max)
}
export const mmss = (s) => (s == null ? '—' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`)

// ---------- 8. Ficha del rival automática ----------
export function fichaRival(rival, partidos = []) {
  const n = norm(rival?.name)
  const contra = partidos.filter((m) => norm(m.rivalName) === n).sort((a, b) => (a.date < b.date ? 1 : -1))
  const fases = {}
  const tramos = { primeros5: { f: 0, c: 0 }, ultimos5: { f: 0, c: 0 } }
  contra.forEach((m) => (m.goalEvents || []).forEach((e) => {
    const k = e.phase || 'Sin fase'
    fases[k] = fases[k] || { favor: 0, contra: 0 }
    if (e.type === 'for') fases[k].favor++
    else if (e.type === 'against') fases[k].contra++
    if (typeof e.remaining === 'number' && Number(e.half) <= 2) {
      const len = (Number(m.halfLength) || 20) * 60
      const lado = e.type === 'for' ? 'f' : 'c'
      if (len - e.remaining < 300) tramos.primeros5[lado]++
      if (e.remaining <= 300) tramos.ultimos5[lado]++
    }
  }))
  const balance = contra.reduce((a, m) => { const x = Number(m.teamGoals) || 0; const y = Number(m.rivalScore) || 0; return { g: a.g + (x > y), e: a.e + (x === y), p: a.p + (x < y), gf: a.gf + x, gc: a.gc + y } }, { g: 0, e: 0, p: 0, gf: 0, gc: 0 })
  return { partidos: contra, balance, fases, tramos }
}

// ---------- 10. Mensajes al grupo ----------
export const PLANTILLAS_MENSAJE = [
  { id: 'horario', label: 'Cambio de horario', campos: ['fecha', 'hora', 'lugar'], texto: (d) => `📢 Cambio de horario: el entreno del ${d.fecha || '…'} pasa a las ${d.hora || '…'}${d.lugar ? ` en ${d.lugar}` : ''}. Confirmad que lo habéis visto 👍` },
  { id: 'felicitacion', label: 'Felicitación tras partido', campos: ['rival', 'resultado', 'destacado'], texto: (d) => `👏 Enhorabuena equipo por el partido contra ${d.rival || '…'}${d.resultado ? ` (${d.resultado})` : ''}. ${d.destacado ? `${d.destacado}. ` : ''}Seguimos trabajando así. ¡A por la siguiente!` },
  { id: 'recordatorio', label: 'Recordatorio de entreno', campos: ['fecha', 'hora', 'material'], texto: (d) => `⏰ Recordad: entreno ${d.fecha || 'mañana'} a las ${d.hora || '…'}.${d.material ? ` Traed ${d.material}.` : ''} Puntualidad 💪` },
  { id: 'cuestionario', label: 'Rellenar bienestar / RPE', campos: ['enlace'], texto: (d) => `📝 Rellenad hoy el cuestionario de bienestar y el RPE del entreno, son 30 segundos${d.enlace ? `: ${d.enlace}` : ''}. ¡Gracias!` },
  { id: 'citacion', label: 'Citación de viaje', campos: ['fecha', 'hora', 'lugar', 'rival'], texto: (d) => `🚌 Citación para el partido contra ${d.rival || '…'}: ${d.fecha || '…'} a las ${d.hora || '…'} en ${d.lugar || '…'}. Equipación y chándal del club.` },
  { id: 'libre', label: 'Día libre', campos: ['fecha', 'motivo'], texto: (d) => `😌 ${d.fecha || 'Mañana'} no hay entreno${d.motivo ? ` (${d.motivo})` : ''}. Descansad y aprovechad para recuperar.` },
  { id: 'fam-citacion', label: 'Familias: citación y viaje', familias: true, campos: ['rival', 'fecha', 'hora', 'lugar', 'regreso'], texto: (d) => `Buenas, familias. Partido contra ${d.rival || '…'} el ${d.fecha || '…'}. Citación a las ${d.hora || '…'} en ${d.lugar || '…'}${d.regreso ? `; regreso previsto hacia las ${d.regreso}` : ''}. Cualquier imprevisto, escribidme. ¡Gracias!` },
  { id: 'fam-autorizacion', label: 'Familias: autorización', familias: true, campos: ['actividad', 'fecha', 'limite'], texto: (d) => `Buenas, familias. Para ${d.actividad || 'la actividad'} del ${d.fecha || '…'} necesitamos la autorización firmada${d.limite ? ` antes del ${d.limite}` : ''}. Os la paso por aquí; podéis devolverla foto o en mano. ¡Gracias!` },
  { id: 'fam-cambio', label: 'Familias: cambio de horario', familias: true, campos: ['fecha', 'hora', 'lugar'], texto: (d) => `Buenas, familias. Aviso de cambio: el entreno del ${d.fecha || '…'} será a las ${d.hora || '…'}${d.lugar ? ` en ${d.lugar}` : ''}. Gracias por vuestra ayuda.` },
]

// ---------- 11. Disponibilidad para otros equipos ----------
export function cesiones({ semaforo = [], partidos = [], players = [], hoy, proximoPartido = null }) {
  const ultimo = [...partidos].filter((m) => m.date <= hoy).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  return players.map((p) => {
    const s = semaforo.find((x) => x.player.id === p.id)
    const x = ultimo ? (ultimo.players || []).find((pl) => norm(pl.name) === norm(p.nombre)) : null
    const min = x ? Math.round((x.seconds || 0) / 60) : 0
    let puntos = 0
    const notas = []
    if (s?.nivel === 'muy_alto' || s?.nivel === 'alto') { puntos -= 3; notas.push(`carga alta (${s.ratio}×)`) }
    if (s?.nivel === 'bajo') { puntos += 2; notas.push('poca carga reciente') }
    if (min >= 30) { puntos -= 2; notas.push(`${min}' en el último partido`) } else if (min < 10) { puntos += 2; notas.push('pocos minutos en el último partido') }
    if (proximoPartido && dias(hoy, proximoPartido) <= 2) { puntos -= 1; notas.push('tenéis partido en ≤2 días') }
    return { player: p, puntos, notas, recomendable: puntos >= 1 ? 'si' : puntos <= -3 ? 'no' : 'quizas' }
  }).sort((a, b) => b.puntos - a.puntos)
}

// ---------- 1. ¿Qué hago hoy? ----------
export function resumenHoy({ hoy, entrenoHoy = null, sesionHoy = null, partidoProximo = null, dudas = [], vienenDeFuera = [], faltaRpe = 0, convocatoriaPendiente = false, cargaAlta = [], pendientesHoy = 0 }) {
  const l = []
  if (entrenoHoy) l.push({ id: 'entreno', texto: `Entreno ${entrenoHoy.time ? `a las ${entrenoHoy.time}` : 'hoy'}${sesionHoy ? `: ${sesionHoy.titulo || sesionHoy.objetivo || 'sesión preparada'}` : ' · sin sesión preparada'}`, ir: 'sesiones', nivel: sesionHoy ? 'ok' : 'aviso' })
  if (partidoProximo) {
    const d = dias(hoy, partidoProximo.date)
    l.push({ id: 'partido', texto: `${d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`} partido contra ${partidoProximo.rival}${convocatoriaPendiente && d <= 2 ? ' · falta la convocatoria' : ''}`, ir: 'jornada', nivel: convocatoriaPendiente && d <= 2 ? 'aviso' : 'ok' })
  }
  if (dudas.length) l.push({ id: 'dudas', texto: `${dudas.length === 1 ? 'Duda' : `${dudas.length} dudas`}: ${dudas.join(', ')}`, ir: 'lesiones', nivel: 'aviso' })
  if (vienenDeFuera.length) l.push({ id: 'fuera', texto: `Vienen de jugar/entrenar con otro equipo: ${vienenDeFuera.join(', ')}`, ir: 'movimientos', nivel: 'info' })
  if (cargaAlta.length) l.push({ id: 'carga', texto: `Carga alta esta semana: ${cargaAlta.join(', ')}`, ir: 'carga', nivel: 'aviso' })
  if (faltaRpe > 0) l.push({ id: 'rpe', texto: `Falta el RPE de ${faltaRpe} jugador${faltaRpe === 1 ? '' : 'es'} del último entreno`, ir: 'pista', nivel: 'info' })
  if (pendientesHoy > 0) l.push({ id: 'pend', texto: `${pendientesHoy} tarea${pendientesHoy === 1 ? '' : 's'} pendiente${pendientesHoy === 1 ? '' : 's'} para hoy`, ir: 'minexo', nivel: 'info' })
  return l
}

// ---------- 13. Diario del entrenador ----------
export const TEMAS_DIARIO = [
  ['Metodología', ['tarea', 'sesion', 'ejercicio', 'carga', 'metodolog', 'progresion']],
  ['Táctica', ['defensa', 'ataque', 'salida', 'presion', 'abp', 'transicion', '5x4', 'sistema', 'pivot']],
  ['Gestión del grupo', ['grupo', 'vestuario', 'jugador', 'charla', 'actitud', 'motivacion', 'conflicto', 'familia']],
  ['Partido', ['partido', 'rival', 'descanso', 'cambio', 'rotacion', 'resultado']],
  ['Yo como entrenador', ['aprendi', 'cambiaria', 'error', 'mejorar', 'paciencia', 'comunicacion']],
]
export function temasDiario(texto) {
  const t = norm(texto)
  const out = TEMAS_DIARIO.filter(([, pal]) => pal.some((p) => t.includes(p))).map(([n]) => n)
  return out.length ? out : ['General']
}
export function diarioPorTemas(entradas) {
  const m = {}
  entradas.forEach((e) => (e.temas?.length ? e.temas : temasDiario(`${e.dictado} ${e.pagina}`)).forEach((t) => { (m[t] = m[t] || []).push(e) }))
  return Object.entries(m).sort((a, b) => b[1].length - a[1].length)
}
export function promptDiario(e, { equipo = '' } = {}) {
  return `Eres el ayudante de un entrenador de fútbol sala${equipo ? ` (${equipo})` : ''}. Convierte este dictado rápido en una página de diario del entrenador, en primera persona, clara y ordenada, con estos apartados: «Qué pasó», «Qué aprendí», «Qué cambiaría / próximos pasos». No inventes hechos que no estén en el dictado; si algo no está claro, déjalo como pregunta para mí. Máximo 250 palabras.\n\nFecha: ${e.fecha}\nTipo: ${e.tipo}\nDictado:\n${e.dictado}`
}
export function promptResumenDiario(entradas) {
  return `Estas son entradas de mi diario como entrenador de fútbol sala. Resume por temas lo que más se repite, lo que he aprendido y 5 propósitos concretos para la próxima temporada. Cita las fechas.\n\n${entradas.map((e) => `[${e.fecha} · ${e.tipo}] ${e.pagina || e.dictado}`).join('\n\n')}`
}
export { minutosPorContenido }
