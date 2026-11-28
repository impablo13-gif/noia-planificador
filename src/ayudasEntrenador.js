// Ayudas para el entrenador que lo lleva todo: del problema a la sesión,
// actas de la liga, respuestas de los jugadores, dictado, textos listos,
// evolución por trimestres y tiempo de uso. Todo opcional y lógica pura.
import { proponerSesion } from './staffVirtual.js'

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// ---------- Del problema a la sesión ----------
// Problemas habituales → palabras para buscar tareas, contenido y jugada de
// la pizarra que lo ilustra.
export const PROBLEMAS = [
  { id: 'salida-presion', claves: ['salir', 'salida', 'presion', 'presionan', '1-2-1', '1-1-2', 'iniciacion'], titulo: 'Salida ante presión', buscar: 'salida presion iniciacion superioridad apoyos', contenido: 'AP', pizarra: 'presion-121' },
  { id: '5x4-defensa', claves: ['defender 5x4', 'defender el 5x4', 'defensa del 5x4', '5x4 del rival', '5x4 rival', 'portero jugador rival', 'nos hacen 5x4', 'inferioridad'], titulo: 'Defensa del 5x4', buscar: 'inferioridad 4x5 defensa portero jugador', contenido: '5x4', pizarra: '5x4' },
  { id: '5x4-ataque', claves: ['nuestro 5x4', 'atacar 5x4', 'portero-jugador', 'portero jugador', 'superioridad'], titulo: 'Ataque en 5x4', buscar: 'superioridad 5x4 portero jugador circulacion', contenido: '5x4', pizarra: '5x4' },
  { id: 'abp-se', claves: ['corner', 'saque de esquina', 'esquina', ' se '], titulo: 'Saque de esquina', buscar: 'abp estrategia esquina corner bloqueo', contenido: 'ABP', pizarra: 'SE' },
  { id: 'abp-sbc', claves: ['saque de banda', 'banda corta', 'sbc', 'banda'], titulo: 'Saque de banda corta', buscar: 'abp estrategia banda saque pantalla', contenido: 'ABP', pizarra: 'SBC' },
  { id: 'transicion-def', claves: ['transicion defensiva', 'contraataque', 'nos contraatacan', 'perdida', 'replegar', 'repliegue'], titulo: 'Transición defensiva', buscar: 'transicion defensiva repliegue perdida balance', contenido: 'TD', pizarra: 'zona-121' },
  { id: 'transicion-of', claves: ['transicion ofensiva', 'contragolpe', 'robo', 'salir rapido'], titulo: 'Transición ofensiva', buscar: 'transicion ofensiva contraataque 2x1 3x2', contenido: 'TO', pizarra: '2-2' },
  { id: 'finalizacion', claves: ['finalizar', 'finalizacion', 'tiro', 'gol', 'definicion', 'no marcamos', 'puerta'], titulo: 'Finalización', buscar: 'finalizacion tiro remate segundo palo', contenido: 'AP', pizarra: '3-1' },
  { id: 'defensa-organizada', claves: ['defensa', 'defender', 'zona', 'individual', 'nos marcan', 'ayudas', 'coberturas'], titulo: 'Defensa organizada', buscar: 'defensa coberturas ayudas basculacion permutas', contenido: 'DP', pizarra: 'zona-121' },
  { id: 'ataque-organizado', claves: ['atacar', 'ataque', 'circulacion', 'pivot', 'pívot', 'paralela', 'diagonal', 'desmarque'], titulo: 'Ataque organizado', buscar: 'ataque posicional circulacion paralela diagonal pivot', contenido: 'AP', pizarra: '3-1' },
]

export function detectarProblema(texto) {
  const t = ` ${norm(texto)} `
  let mejor = null
  let puntos = 0
  PROBLEMAS.forEach((p) => {
    const n = p.claves.filter((c) => t.includes(norm(c))).reduce((s, c) => s + norm(c).length, 0)
    if (n > puntos) { puntos = n; mejor = p }
  })
  return mejor
}

// Propuesta: tareas de tu banco (las del problema primero) y la jugada de la
// pizarra. Usa la misma propuesta de sesión que «Semana en un clic».
export function planDesdeProblema({ texto, tareas = [], sesiones = [], fecha, disponibles = 12, porteros = 2 }) {
  const problema = detectarProblema(texto)
  const foco = [texto, problema?.buscar].filter(Boolean).join(' ')
  const palabras = norm(foco).split(/\W+/).filter((w) => w.length > 3)
  const relacionadas = tareas
    .map((t) => ({ t, n: palabras.filter((w) => norm(`${t.nombre} ${t.objetivo || ''} ${t.descripcion || ''} ${t.contenido || ''}`).includes(w)).length + (problema && t.contenido === problema.contenido ? 1 : 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map((x) => x.t)
  const sesion = proponerSesion({ tareas, sesiones, fecha, foco, disponibles, porteros })
  return { problema, tareas: relacionadas, sesion }
}

// ---------- Competencias: evolución por trimestre ----------
const trimestre = (fecha) => {
  const [y, m] = fecha.split('-').map(Number)
  // Temporada de julio a junio: T1 jul-sep, T2 oct-dic, T3 ene-mar, T4 abr-jun.
  const t = m >= 7 && m <= 9 ? 1 : m >= 10 ? 2 : m <= 3 ? 3 : 4
  const temp = m >= 7 ? y : y - 1
  return `${temp}-${String((temp + 1) % 100).padStart(2, '0')} T${t}`
}

export function evolucionTrimestral(evaluaciones = []) {
  const grupos = {}
  evaluaciones.forEach((e) => {
    const k = trimestre(e.fecha)
    grupos[k] ||= {}
    Object.entries(e.notas || {}).forEach(([c, v]) => { (grupos[k][c] ||= []).push(Number(v)) })
  })
  return Object.keys(grupos).sort().map((k) => ({
    trimestre: k,
    notas: Object.fromEntries(Object.entries(grupos[k]).map(([c, vs]) => [c, Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10])),
  }))
}

// ---------- Actas de la liga ----------
// Pega resultados («Local 3 - 2 Visitante»), goles con minuto («12' Nombre
// (Equipo)» o «Gol de X (Equipo) min 12») y tarjetas («amarilla … (Equipo)»).
export function leerActas(texto) {
  const partidos = []
  const goles = []
  const tarjetas = []
  let jornada = null
  String(texto || '').split(/\r?\n/).forEach((bruta) => {
    const l = bruta.trim()
    if (!l) return
    const j = l.match(/jornada\s*(\d{1,2})/i)
    if (j) jornada = Number(j[1])
    const r = l.match(/^(?:j\.?\s*\d+\s*[-·:]?\s*)?(.+?\S)\s+(\d{1,2})\s*[-–:]\s*(\d{1,2})\s+(\S.+?)$/)
    if (r && !/\(/.test(l)) {
      partidos.push({ jornada, local: r[1].trim(), gl: Number(r[2]), gv: Number(r[3]), visitante: r[4].trim() })
      return
    }
    const eq = (l.match(/\(([^)]+)\)/) || [])[1]
    const min = l.match(/(\d{1,2})\s*['’′]|min(?:uto)?\.?\s*(\d{1,2})/i)
    if (eq && /amarilla|roja|tarjeta|expuls/i.test(l)) tarjetas.push({ tipo: /roja|expuls/i.test(l) ? 'roja' : 'amarilla', equipo: eq.trim() })
    else if (eq && min) goles.push({ minuto: Number(min[1] || min[2]), equipo: eq.trim() })
  })
  return { partidos, goles, tarjetas }
}

const mismoEquipo = (a, b) => norm(a) === norm(b)

export function tablaLiga(partidos = []) {
  const filas = {}
  const fila = (n) => (filas[norm(n)] ||= { equipo: n, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0, racha: [] })
  ;[...partidos].sort((a, b) => (a.jornada || 0) - (b.jornada || 0)).forEach((m) => {
    const L = fila(m.local)
    const V = fila(m.visitante)
    L.pj++; V.pj++
    L.gf += m.gl; L.gc += m.gv; V.gf += m.gv; V.gc += m.gl
    const res = m.gl > m.gv ? ['G', 'P'] : m.gl < m.gv ? ['P', 'G'] : ['E', 'E']
    ;[[L, res[0]], [V, res[1]]].forEach(([f, x]) => {
      f.racha.push(x)
      if (x === 'G') { f.g++; f.pts += 3 } else if (x === 'E') { f.e++; f.pts += 1 } else f.p++
    })
  })
  return Object.values(filas)
    .map((f) => ({ ...f, dif: f.gf - f.gc, racha: f.racha.slice(-5) }))
    .sort((a, b) => b.pts - a.pts || b.dif - a.dif || b.gf - a.gf)
}

export function golesPorTramo(goles = [], equipo, tramo = 5) {
  const n = Math.ceil(40 / tramo)
  const out = Array.from({ length: n }, (_, i) => ({ desde: i * tramo, hasta: (i + 1) * tramo, goles: 0 }))
  goles.filter((g) => !equipo || mismoEquipo(g.equipo, equipo)).forEach((g) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((g.minuto - (g.minuto >= 40 ? 1 : 0)) / tramo)))
    out[i].goles++
  })
  return out
}

// ---------- Portal del jugador y respuestas por WhatsApp ----------
// El jugador abre su ficha (un archivo HTML que le mandas), rellena cómo
// está y pulsa «Enviar»: se abre WhatsApp con un código. Tú pegas los
// mensajes en Nexo y se guardan solos. Sin servidor ni cuentas.
export function codigoRespuesta({ playerId, fecha, rpe, sueno, fatiga, dolor, viene }) {
  const campos = Object.entries({ rpe, sueno, fatiga, dolor, viene }).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${v}`)
  return ['NEXO', playerId, fecha, ...campos].join('|')
}

export function leerRespuestasJugadores(texto) {
  const out = []
  const re = /NEXO\|([A-Za-z0-9_-]+)\|(\d{4}-\d{2}-\d{2})((?:\|[a-z]+=[A-Za-z0-9]+)*)/g
  let m
  while ((m = re.exec(String(texto || '')))) {
    const datos = Object.fromEntries(m[3].split('|').filter(Boolean).map((kv) => kv.split('=')))
    const num = (k, max) => (datos[k] != null && Number.isFinite(Number(datos[k])) ? Math.max(0, Math.min(max, Number(datos[k]))) : undefined)
    out.push({ playerId: m[1], fecha: m[2], rpe: num('rpe', 10), sueno: num('sueno', 5), fatiga: num('fatiga', 5), dolor: num('dolor', 5), viene: datos.viene ? datos.viene === 'si' : undefined })
  }
  // Si un jugador manda dos veces el mismo día, vale la última.
  const ultima = new Map(out.map((r) => [`${r.playerId}__${r.fecha}`, r]))
  return [...ultima.values()]
}

// Entradas de bienestar (mismo formato que el cuestionario) a partir de las respuestas.
export function respuestasABienestar(respuestas, actuales = []) {
  const porId = new Map(actuales.map((e) => [e.id, e]))
  return respuestas.map((r) => {
    const id = `${r.playerId}__${r.fecha}`
    const base = porId.get(id) || { id, playerId: r.playerId, fecha: r.fecha }
    const patch = {}
    if (r.rpe != null) patch.rpe = r.rpe
    if (r.sueno != null) patch.sueno = r.sueno
    if (r.fatiga != null) patch.fatiga = r.fatiga
    if (r.dolor != null) patch.dolorMuscular = r.dolor
    return { ...base, ...patch, origen: 'portal' }
  })
}

export function portalJugadorHtml({ player, equipo = '', fecha, objetivos = [], feedback = [], evidencias = [], minutos = null, telefono = '', consejo = '' }) {
  const tel = String(telefono || '').replace(/\D/g, '')
  const lista = (xs, f) => (xs.length ? `<ul>${xs.map((x) => `<li>${f(x)}</li>`).join('')}</ul>` : '<p class="vacio">Nada por ahora.</p>')
  const enlace = (u) => (/^https?:\/\//i.test(u || '') ? `<a href="${escapar(u)}" target="_blank" rel="noopener">ver clip</a>` : escapar(u || ''))
  const escala = (name, max, etiqueta) => `<label>${etiqueta}<select name="${name}"><option value="">—</option>${Array.from({ length: max }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label>`
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(player.nombre)} · ${escapar(equipo)}</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#f4f6fb;color:#1f2937}main{max-width:560px;margin:auto;padding:16px}h1{font-size:22px;margin:4px 0}section{background:#fff;border-radius:14px;padding:14px;margin:12px 0;box-shadow:0 2px 8px rgba(0,0,0,.06)}h2{font-size:15px;margin:0 0 8px}label{display:flex;justify-content:space-between;align-items:center;margin:8px 0;gap:8px}select{font-size:16px;padding:6px}button{width:100%;padding:12px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-size:16px;font-weight:700}.vacio,small{color:#6b7280}</style></head>
<body><main><small>${escapar(equipo)} · ficha personal (solo tú la ves)</small><h1>${player.dorsal != null && player.dorsal !== '' ? `${escapar(player.dorsal)} · ` : ''}${escapar(player.nombre)}</h1>
${minutos != null ? `<p>Minutos esta temporada: <strong>${escapar(minutos)}</strong></p>` : ''}
${consejo ? `<section><h2>Consejo de la semana</h2><p>${escapar(consejo)}</p></section>` : ''}
<section><h2>Tus objetivos</h2>${lista(objetivos, (o) => escapar(o.texto))}</section>
<section><h2>Lo que te comenta el entrenador</h2>${lista(feedback, (o) => escapar(o.texto))}</section>
<section><h2>Tus clips</h2>${lista(evidencias, (e) => `${escapar(e.competencia || '')} ${e.nota ? `— ${escapar(e.nota)}` : ''} ${enlace(e.enlace)}`)}</section>
<section><h2>¿Cómo estás hoy?</h2><form id="f">
<label>Fecha <input type="date" name="fecha" value="${escapar(fecha)}"></label>
${escala('rpe', 10, 'Esfuerzo del último entreno (1-10)')}${escala('sueno', 5, 'Sueño (1 mal · 5 muy bien)')}${escala('fatiga', 5, 'Fatiga (1 nada · 5 mucha)')}${escala('dolor', 5, 'Dolor o molestias (1 nada · 5 mucho)')}
<label>¿Vienes al próximo entreno?<select name="viene"><option value="">—</option><option value="si">Sí</option><option value="no">No</option></select></label>
<button type="submit">Enviar al entrenador por WhatsApp</button></form><small>Se abre WhatsApp con un mensaje ya escrito; solo tienes que enviarlo.</small></section>
</main><script>document.getElementById('f').onsubmit=function(e){e.preventDefault();var d=new FormData(e.target);var c=['NEXO','${escapar(player.id)}',d.get('fecha')];['rpe','sueno','fatiga','dolor','viene'].forEach(function(k){if(d.get(k))c.push(k+'='+d.get(k))});var t=encodeURIComponent('Hola míster, así estoy: '+c.join('|'));location.href='https://wa.me/${tel}?text='+t}</script></body></html>`
}

// ---------- Dictado: qué es y dónde va ----------
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
function fechaDe(t, hoy) {
  const base = new Date(`${hoy}T12:00:00`)
  const sumar = (n) => { const d = new Date(base); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
  if (/pasado manana/.test(t)) return sumar(2)
  if (/\bmanana\b/.test(t)) return sumar(1)
  if (/\bhoy\b/.test(t)) return hoy
  const d = DIAS.findIndex((x) => new RegExp(`\\b${x}\\b`).test(t))
  if (d >= 0) return sumar(((d - base.getDay() + 7) % 7) || 7)
  const f = t.match(/\b(\d{1,2})[/-](\d{1,2})\b/)
  if (f) return `${hoy.slice(0, 4)}-${f[2].padStart(2, '0')}-${f[1].padStart(2, '0')}`
  return null
}

// Para el dictado por voz: además de lo de la captura rápida, reconoce
// cambios de entreno («mañana entreno a las 20:00», «el jueves no hay entreno»).
export function interpretarDictado(texto, clasificar, hoy) {
  const t = norm(texto)
  if (/\b(entreno|entrenamiento)\b/.test(t)) {
    const fecha = fechaDe(t, hoy)
    const h = t.match(/\b(\d{1,2})[:.h](\d{2})\b/) || t.match(/a las (\d{1,2})\b/)
    const cancelar = /no hay|se suspende|suspendido|cancelad|sin entreno/.test(t)
    if (fecha && (h || cancelar)) return { destino: 'calendario', fecha, hora: h ? `${h[1].padStart(2, '0')}:${h[2] || '00'}` : '', cancelar }
  }
  return clasificar(texto)
}

// ---------- Textos listos ----------
export const PLANTILLAS_TEXTO = [
  { id: 'convocatoria', titulo: 'Convocatoria', texto: 'Convocatoria {{equipo}} · {{fecha_partido}}\nRival: {{rival}} ({{lugar}})\nCita: {{cita}} en {{pabellon}}\nConvocados: {{convocados}}\nEquipación: {{equipacion}}' },
  { id: 'familias', titulo: 'Mensaje a las familias', texto: 'Hola, familias: esta semana entrenamos {{entrenos_semana}}. El partido es el {{fecha_partido}} contra {{rival}} ({{lugar}}). Cualquier ausencia, avisadme con tiempo. ¡Gracias!' },
  { id: 'recordatorio', titulo: 'Recordatorio de entreno', texto: 'Recordad: entreno {{proximo_entreno}} en {{pabellon}}. Traed las dos equipaciones y agua.' },
  { id: 'club', titulo: 'Informe para el club', texto: 'Informe {{equipo}} · semana del {{lunes}}\nÚltimo partido: {{ultimo_resultado}}\nPróximo: {{rival}} ({{fecha_partido}})\nDisponibles: {{disponibles}} · Bajas: {{bajas}}\nFoco de la semana: {{foco}}' },
  { id: 'plan', titulo: 'Plan de partido (resumen)', texto: 'Plan contra {{rival}}\n- Defensa: \n- Ataque: \n- ABP a favor: \n- ABP en contra: \n- Claves del rival: {{claves_rival}}' },
]

export function rellenarPlantilla(texto, datos = {}) {
  return String(texto || '').replace(/{{\s*([a-z_]+)\s*}}/g, (_, k) => (datos[k] != null && datos[k] !== '' ? String(datos[k]) : `[${k.replace(/_/g, ' ')}]`))
}

// ---------- Tiempo que dedicas a cada sección ----------
export function acumularTiempo(datos = {}, fecha, seccion, segundos) {
  if (!seccion || !(segundos > 0)) return datos
  const dia = { ...(datos[fecha] || {}) }
  dia[seccion] = (dia[seccion] || 0) + Math.round(segundos)
  return { ...datos, [fecha]: dia }
}

export function resumenTiempo(datos = {}, { desde, hasta }) {
  const total = {}
  Object.entries(datos).forEach(([f, dia]) => {
    if (f < desde || f > hasta) return
    Object.entries(dia).forEach(([s, seg]) => { total[s] = (total[s] || 0) + seg })
  })
  return Object.entries(total).map(([seccion, seg]) => ({ seccion, seg })).sort((a, b) => b.seg - a.seg)
}
