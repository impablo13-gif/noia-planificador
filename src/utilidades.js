// Utilidades para el entrenador único (tercera tanda): semana en un clic,
// captura rápida, revisión semanal, reparto de minutos, conversación
// individual, rotaciones previstas frente a reales, ideas para el descanso,
// material y autoevaluación. Todo son ayudas: nada es obligatorio. Lógica pura.
import { faseSugerida, FASES_CARGA } from './sesionesEngine.js'
import { proponerSesion } from './staffVirtual.js'

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
function dias(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}
function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

// ---------- Foco de la semana ----------
// El más reciente entre el foco del último post-partido y el de la última
// revisión semanal.
export function focoActual(matches = [], diario = []) {
  const deb = [...matches].filter((m) => m.debrief?.foco?.trim()).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
  const rev = diario.filter((e) => e.tipo === 'Revisión semanal' && e.foco?.trim()).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0]
  if (rev && (!deb || rev.fecha >= deb.date)) return rev.foco.trim()
  return deb?.debrief.foco.trim() || ''
}

// ---------- 1. Semana en un clic ----------
export function semanaEnUnClic({ entrenos = [], fechasPartido = [], sesiones = [], tareas = [], foco = '', disponibles = 12, porteros = 2 }) {
  const ocupadas = new Set(sesiones.filter((s) => s.fecha).map((s) => s.fecha))
  const ps = [...fechasPartido].sort()
  let acumuladas = [...sesiones]
  return entrenos.filter((e) => !ocupadas.has(e.fecha)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((e) => {
    const prox = ps.find((d) => d >= e.fecha)
    const prev = [...ps].reverse().find((d) => d < e.fecha)
    const fase = faseSugerida(prox ? dias(e.fecha, prox) : null, prev ? dias(prev, e.fecha) : null)
    const prop = proponerSesion({ tareas, sesiones: acumuladas, fecha: e.fecha, faseCarga: fase, foco, disponibles, porteros })
    // lo propuesto para un día cuenta como «usado» para no repetirlo el siguiente
    acumuladas = [...acumuladas, { fecha: e.fecha, bloques: prop.tareas.map((t) => ({ tareaId: t.id })) }]
    return { fecha: e.fecha, hora: e.hora || '', fase, faseLabel: FASES_CARGA.find((f) => f.id === fase)?.label || fase, tareas: prop.tareas, motivo: prop.motivo }
  })
}

// ---------- 2. Captura rápida ----------
export const DESTINOS_CAPTURA = [
  { id: 'salud', label: 'Salud / molestia' },
  { id: 'sesion', label: 'Sesión de hoy' },
  { id: 'partido', label: 'Partido' },
  { id: 'jugador', label: 'Seguimiento de un jugador' },
  { id: 'diario', label: 'Diario' },
  { id: 'tarea', label: 'Tarea pendiente' },
  { id: 'calendario', label: 'Cambio de entreno' },
]

export function clasificarCaptura(texto, players = []) {
  const t = norm(texto)
  const jugador = players.find((p) => {
    const n = norm(p.nombre)
    const primero = n.split(' ')[0]
    return (n && t.includes(n)) || (primero.length >= 3 && new RegExp(`\\b${primero}\\b`).test(t))
  })
  let destino = 'diario'
  if (/resent|molest|dolor|lesion|golpe|esguince|tobillo|rodilla|aductor|isquio|gemelo|fisio|cojea/.test(t)) destino = 'salud'
  else if (/^(recordar|llamar|comprar|enviar|pedir|preparar|hablar con)|tengo que|hay que/.test(t)) destino = 'tarea'
  else if (/descanso|1a parte|2a parte|primera parte|segunda parte|rival|arbitr|partido|tiempo muerto/.test(t)) destino = 'partido'
  else if (/tarea|ejercicio|rondo|espacio|sesion|entreno/.test(t)) destino = 'sesion'
  else if (jugador) destino = 'jugador'
  return { destino, playerId: jugador?.id || null }
}

// ---------- 3. Revisión semanal ----------
export const PREGUNTAS_REVISION = [
  '¿Qué ha salido mejor esta semana?',
  '¿Qué cambiarías de cómo has planificado o dirigido?',
  '¿Cuál es el foco de la semana que viene?',
]

export function datosRevision({ hoy, partidos = [], sesiones = [], asistencia = {}, semaforo = [], players = [] }) {
  const desde = sumarDias(hoy, -6)
  const ps = partidos.filter((m) => m.date >= desde && m.date <= hoy)
  const ss = sesiones.filter((s) => s.fecha >= desde && s.fecha <= hoy)
  const hechas = ss.filter((s) => s.estado !== 'planificada' || Object.keys(asistencia[s.fecha]?.estados || {}).length)
  const minutos = players.map((p) => ({ nombre: p.nombre, min: ps.reduce((a, m) => { const x = (m.players || []).find((pl) => norm(pl.name) === norm(p.nombre)); return a + (x ? Math.round((x.seconds || 0) / 60) : 0) }, 0) })).sort((a, b) => b.min - a.min)
  let pres = 0
  let base = 0
  Object.entries(asistencia).forEach(([f, d]) => {
    if (f < desde || f > hoy) return
    Object.values(d?.estados || {}).forEach((e) => {
      if (['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'].includes(e)) return
      base++
      if (e === 'presente' || e === 'lesion_presente') pres++
    })
  })
  return {
    desde, hasta: hoy,
    partidos: ps.map((m) => ({ rival: m.rivalName, marcador: `${m.teamGoals}-${m.rivalScore}`, date: m.date })),
    sesionesPrevistas: ss.length, sesionesHechas: hechas.length,
    minutos: minutos.filter((x) => x.min > 0),
    sinMinutos: ps.length ? minutos.filter((x) => x.min === 0).map((x) => x.nombre) : [],
    asistenciaPct: base ? Math.round((pres / base) * 100) : null,
    cargaAlta: semaforo.filter((f) => f.nivel === 'muy_alto' || f.nivel === 'alto').map((f) => f.player.nombre),
  }
}

export function textoRevision(d, respuestas = []) {
  const l = [`Semana del ${d.desde} al ${d.hasta}`]
  if (d.partidos.length) l.push(`Partidos: ${d.partidos.map((p) => `${p.rival} ${p.marcador}`).join(', ')}`)
  l.push(`Sesiones: ${d.sesionesHechas} hechas de ${d.sesionesPrevistas} previstas${d.asistenciaPct != null ? ` · asistencia ${d.asistenciaPct}%` : ''}`)
  if (d.cargaAlta.length) l.push(`Carga alta: ${d.cargaAlta.join(', ')}`)
  if (d.sinMinutos.length) l.push(`Sin minutos: ${d.sinMinutos.join(', ')}`)
  PREGUNTAS_REVISION.forEach((q, i) => { if (respuestas[i]?.trim()) l.push(`${q} ${respuestas[i].trim()}`) })
  return l.join('\n')
}

// ---------- 4. Reparto de minutos ----------
// % de los minutos disponibles (partidos × duración) que ha jugado cada uno.
export function repartoTemporada({ players = [], partidos = [], minimoPct = 0 }) {
  const ordenados = [...partidos].sort((a, b) => (a.date < b.date ? -1 : 1))
  const disponibles = ordenados.reduce((a, m) => a + (Number(m.halfLength) || 20) * 2, 0)
  const filas = players.map((p) => {
    const porPartido = ordenados.map((m) => { const x = (m.players || []).find((pl) => norm(pl.name) === norm(p.nombre)); return x ? (x.seconds || 0) / 60 : 0 })
    const min = porPartido.reduce((a, b) => a + b, 0)
    let racha = 0
    for (let i = porPartido.length - 1; i >= 0 && porPartido[i] < 5; i--) racha++
    return { player: p, min: Math.round(min), pct: disponibles ? Math.round((min / disponibles) * 100) : 0, jugados: porPartido.filter((x) => x >= 1).length, rachaSinJugar: racha }
  }).sort((a, b) => b.min - a.min)
  const porDebajo = minimoPct > 0 ? filas.filter((f) => f.player.posicion !== 'Portero' && f.pct < minimoPct) : []
  return { filas, disponibles, porDebajo }
}

export function sugerenciasReparto(r, minimoPct, hoy) {
  const out = r.porDebajo.map((f) => ({ clave: `rep-${f.player.id}-${hoy.slice(0, 7)}`, nivel: 'info', texto: `${f.player.nombre} va por el ${f.pct}% de los minutos (tu mínimo: ${minimoPct}%).` }))
  r.filas.filter((f) => f.rachaSinJugar >= 3).forEach((f) => out.push({ clave: `rep-racha-${f.player.id}-${f.rachaSinJugar}`, nivel: 'info', texto: `${f.player.nombre} lleva ${f.rachaSinJugar} partidos con menos de 5'.` }))
  return out
}

// ---------- 5. Conversación individual ----------
export function guionConversacion({ nombre, minutos = 0, objetivos = [], bienestarBaja = false, asistenciaPct = null, cargaAlta = false }) {
  const q = ['¿Cómo te ves tú en este momento, dentro y fuera de la pista?']
  const abiertos = objetivos.filter((o) => o.estado !== 'conseguido')
  if (abiertos.length) q.push(`¿Cómo vas con «${abiertos[0].texto}»? ¿Qué te está costando?`)
  else q.push('¿Qué te gustaría mejorar en las próximas semanas? Lo apuntamos como objetivo.')
  if (bienestarBaja) q.push('He visto que estás más cansado o con peor descanso: ¿hay algo que te esté afectando?')
  else if (minutos < 40) q.push('Sé que estás teniendo pocos minutos: ¿qué necesitas de mí para ganarte más?')
  else if (cargaAlta) q.push('Vienes con mucha carga: ¿cómo está el cuerpo?')
  else if (asistenciaPct != null && asistenciaPct < 75) q.push('Te he echado de menos en algunos entrenos: ¿cómo lo estás compaginando?')
  else q.push('¿Qué puedo hacer yo para ayudarte más?')
  return { titulo: `Conversación con ${nombre}`, preguntas: q.slice(0, 3) }
}

// ---------- 7. Rotaciones previstas frente a reales ----------
export function compararMinutos(plan = {}, partidoReal = null, players = []) {
  if (!partidoReal) return null
  const filas = Object.entries(plan).filter(([, v]) => Number(v) > 0 || v === 0).map(([id, previsto]) => {
    const p = players.find((x) => x.id === id)
    const x = p ? (partidoReal.players || []).find((pl) => norm(pl.name) === norm(p.nombre)) : null
    const real = x ? Math.round((x.seconds || 0) / 60) : 0
    return { id, nombre: p?.nombre || '?', previsto: Number(previsto), real, diff: real - Number(previsto) }
  }).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
  const totalPrev = filas.reduce((a, f) => a + f.previsto, 0)
  const desviacion = filas.reduce((a, f) => a + Math.abs(f.diff), 0)
  return { filas, cumplimiento: totalPrev ? Math.max(0, Math.round(100 - (desviacion / totalPrev) * 100)) : null }
}

// ---------- 8. Ideas para el descanso ----------
export function ideasDescanso({ faltas = 0, tmUsado = false, notas = [], marcador = { f: 0, c: 0 } }) {
  const ideas = []
  const n1 = notas.filter((n) => n.parte === 1).map((n) => n.texto)
  if (n1.length) ideas.push(`Lo que anotaste: ${n1.slice(-3).join(' · ')}`)
  if (faltas >= 4) ideas.push(`Llevamos ${faltas} faltas: cuidado con la quinta, defender sin entrar al cuerpo y temporizar.`)
  if (marcador.f > marcador.c) ideas.push('Vamos por delante: mantener la idea, no regalar transiciones y gestionar el ritmo.')
  else if (marcador.f < marcador.c) ideas.push('Vamos por detrás: atacar con paciencia, más presencia en área y valorar el 5x4 si el tiempo aprieta.')
  else ideas.push('Empate: un detalle decide; insistir en lo que nos ha dado ventaja y corregir una sola cosa.')
  if (!tmUsado) ideas.push('Tiempo muerto disponible en la 2ª parte.')
  return ideas.slice(0, 4)
}

// ---------- 10. Material ----------
export function materialBajo(items = []) {
  return items.filter((i) => Number(i.minimo) > 0 && Number(i.cantidad) <= Number(i.minimo))
}
export function totalGastos(gastos = [], { desde = '', hasta = '' } = {}) {
  return gastos.filter((g) => (!desde || g.fecha >= desde) && (!hasta || g.fecha <= hasta)).reduce((a, g) => a + (Number(g.importe) || 0), 0)
}

// ---------- 12. Autoevaluación ----------
export const AREAS_AUTOEVAL = ['Planificación', 'Dirección de partido', 'Comunicación', 'Gestión del grupo', 'Formación personal']
export function promptAutoevaluacion({ datos, notas = {}, reflexion = '' }) {
  return `Soy entrenador de fútbol sala y hago mi autoevaluación trimestral. Datos del periodo:\n${datos}\n\nMi nota (1-5) por área: ${AREAS_AUTOEVAL.map((a) => `${a} ${notas[a] ?? '-'}`).join(', ')}.\nReflexión: ${reflexion || '—'}\n\nAyúdame a escribir una autoevaluación honesta y breve: 3 fortalezas, 3 áreas de mejora y un plan concreto para el próximo trimestre. No inventes datos.`
}

// ---------- Uso del Playbook ----------
// Cuántas veces se ha entrenado cada jugada (bloques de sesión que la
// enlazan o la nombran) y cuántas se ha llevado a un partido (plan de ABP).
export function usoPlaybook({ jugadas = [], sesiones = [], matches = [], hoy }) {
  return jugadas.map((j) => {
    const n = norm(j.nombre)
    const fechas = sesiones.filter((s) => s.fecha && (s.bloques || []).some((b) => b.accionId === j.id || (n.length > 3 && norm(`${b.nombre} ${(b.pautas || []).join(' ')}`).includes(n)))).map((s) => s.fecha).sort()
    const partidos = matches.filter((m) => (m.plan?.abp || []).includes(j.id)).length
    const ultima = fechas[fechas.length - 1] || null
    return { jugada: j, entrenada: fechas.length, partidos, ultima, dias: ultima && hoy ? dias(ultima, hoy) : null }
  }).sort((a, b) => b.entrenada - a.entrenada)
}

export function sugerenciasPlaybook(uso, hoy) {
  const out = []
  uso.filter((u) => u.partidos > 0 && (u.dias == null || u.dias > 21)).forEach((u) => out.push({ clave: `pb-${u.jugada.id}-${hoy.slice(0, 7)}`, nivel: 'info', texto: `«${u.jugada.nombre}» la has llevado a ${u.partidos} partido${u.partidos === 1 ? '' : 's'} pero ${u.ultima ? `no se entrena desde hace ${u.dias} días` : 'no aparece en ninguna sesión'}.` }))
  return out
}

// ---------- Plan por zonas (rival) ----------
export const ZONAS_PLAN = ['Salida de presión', 'Banda larga (B.L.)', 'Banda media (B.M.)', 'Banda corta (B.C.)', 'Esquina / córner', 'Portero-jugador / 5x4']
