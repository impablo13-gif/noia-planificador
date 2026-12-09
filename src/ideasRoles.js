// Ayudas por rol (fisio, entrenador, psicólogo, porteros, comunicación).
// Lógica pura: sin React ni almacenamiento. Todo se deriva de datos que ya
// existen en la app; nada obliga a rellenar algo nuevo.

import { RELACIONES } from './analisisEquipo.js'
import { minutosPorContenido, CONTENIDOS_BASE } from './sesionesEngine.js'

const DIA = 86400000
export const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DIA)

// ---------- Fisio: vuelta prevista ----------
// Para cada baja con alta estimada: días que faltan, partido en el que se
// espera que pueda volver (el primero a partir del alta) y cuántos se pierde.
// Si el alta estimada ya pasó y sigue sin alta real, se marca como retrasada
// y la referencia pasa a ser hoy (no se inventa una fecha nueva).
export function vueltaPrevista({ injuries = [], players = [], matches = [], opponents = [], hoy }) {
  const futuros = matches.filter((m) => m.date >= hoy).sort((a, b) => a.date.localeCompare(b.date))
  const filas = []
  const sinFecha = []
  injuries.filter((i) => i.estado !== 'De alta').forEach((injury) => {
    const player = players.find((p) => p.id === injury.playerId)
    if (!player) return
    const alta = injury.fechaAltaEstimada
    if (!alta) { sinFecha.push({ injury, player }); return }
    const retrasada = alta < hoy
    const referencia = retrasada ? hoy : alta
    const vuelta = futuros.find((m) => m.date >= referencia) || null
    const inicio = injury.fechaLesion || null
    const total = inicio ? Math.max(1, diasEntre(inicio, alta)) : null
    const transcurridos = inicio ? Math.min(total, Math.max(0, diasEntre(inicio, hoy))) : null
    filas.push({
      injury, player, alta, retrasada, inicio,
      diasRestantes: Math.max(0, diasEntre(hoy, alta)),
      progreso: total ? transcurridos / total : null,
      vuelta,
      rival: vuelta ? opponents.find((o) => o.id === vuelta.opponentId) || null : null,
      partidosPerdidos: futuros.filter((m) => m.date < referencia).length,
    })
  })
  filas.sort((a, b) => a.alta.localeCompare(b.alta))
  return {
    filas,
    sinFecha,
    resumen: { bajas: filas.length + sinFecha.length, partidosPerdidos: filas.reduce((s, f) => s + f.partidosPerdidos, 0), proxima: filas[0] || null },
  }
}

// ---------- Entrenador: resumen previo al partido ----------
// Forma de los últimos 5 partidos con resultado y comparación con el
// anterior. `resultados` es la salida de resultadosPropios().
export function resumenPrevio({ resultados = [], fecha }) {
  const hist = resultados.filter((r) => r.gf != null && r.fecha < fecha).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const forma = hist.slice(-5).map((r) => ({ ...r, res: r.gf > r.gc ? 'G' : r.gf === r.gc ? 'E' : 'P' }))
  const pts = (r) => (r.gf > r.gc ? 3 : r.gf === r.gc ? 1 : 0)
  const media = (k) => (forma.length ? Math.round((forma.reduce((s, r) => s + r[k], 0) / forma.length) * 10) / 10 : null)
  const [antes, ultimo] = hist.slice(-2)
  return {
    forma,
    puntos: forma.reduce((s, r) => s + pts(r), 0),
    gfMedia: media('gf'),
    gcMedia: media('gc'),
    ultimo: ultimo || antes || null,
    vsAnterior: antes && ultimo ? { dGf: ultimo.gf - antes.gf, dGc: ultimo.gc - antes.gc, dPts: pts(ultimo) - pts(antes) } : null,
  }
}

// ---------- Entrenador: coherencia entre lo encajado y lo trabajado ----------
// Si en los últimos partidos se encajaron varios goles de una fase y en las
// últimas semanas casi no se ha trabajado su contenido, lo dice. Solo avisa.
export function alertasCoherencia({ sesiones = [], partidos = [], hoy, ultimos = 5, dias = 21, minGoles = 2, minTrabajo = 10 }) {
  const recientes = partidos.filter((p) => p.date <= hoy && (p.goalEvents || []).some((e) => e.phase)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, ultimos)
  if (recientes.length < 3) return []
  const hechas = sesiones.filter((s) => s.estado !== 'planificada' && s.fecha <= hoy)
  const etiqueta = (id) => CONTENIDOS_BASE.find((c) => c.id === id)?.label || id
  return RELACIONES.filter((r) => r.lado === 'against').flatMap((rel) => {
    const goles = recientes.reduce((s, p) => s + (p.goalEvents || []).filter((e) => e.type === 'against' && rel.fases.includes(e.phase)).length, 0)
    const conContenido = hechas.filter((s) => (minutosPorContenido(s)[rel.contenido] || 0) > 0)
    const minReciente = conContenido.filter((s) => diasEntre(s.fecha, hoy) <= dias).reduce((a, s) => a + (minutosPorContenido(s)[rel.contenido] || 0), 0)
    if (goles < minGoles || minReciente >= minTrabajo) return []
    const ultima = conContenido.map((s) => s.fecha).sort().pop()
    const semanas = ultima ? Math.floor(diasEntre(ultima, hoy) / 7) : null
    return [{
      clave: `coh-${rel.contenido}-${hoy}`,
      nivel: 'media',
      texto: `${goles} ${rel.label} en los últimos ${recientes.length} partidos y ${semanas == null ? `no hay ${etiqueta(rel.contenido)} en las sesiones registradas` : `llevas ${semanas} semana${semanas === 1 ? '' : 's'} sin trabajar ${etiqueta(rel.contenido)}`}.`,
      detalle: 'Puede ser casualidad: mira si encaja con lo que viste en el vídeo antes de cambiar la semana.',
      contenido: rel.contenido,
    }]
  })
}

// ---------- Psicólogo: cambios de patrón en la asistencia ----------
// Compara la asistencia de las últimas 4 semanas con las 4 anteriores.
// Solo cuentan «presente» y «falta»: lesión o convocatoria con otro equipo
// no son implicación y no restan.
export function cambioAsistencia({ asistencia = {}, players = [], hoy, ventana = 28, caida = 25, minimo = 3 }) {
  const fechas = Object.keys(asistencia).filter((f) => f <= hoy).sort()
  return players.flatMap((player) => {
    const regs = fechas.map((f) => ({ f, e: asistencia[f]?.estados?.[player.id] })).filter((x) => x.e === 'presente' || x.e === 'falta')
    const pct = (lista) => (lista.length ? Math.round((lista.filter((x) => x.e === 'presente').length / lista.length) * 100) : null)
    const reciente = regs.filter((x) => diasEntre(x.f, hoy) < ventana)
    const previo = regs.filter((x) => diasEntre(x.f, hoy) >= ventana && diasEntre(x.f, hoy) < ventana * 2)
    if (reciente.length < minimo || previo.length < minimo) return []
    const antes = pct(previo)
    const ahora = pct(reciente)
    if (antes - ahora < caida) return []
    let seguidas = 0
    for (let i = regs.length - 1; i >= 0 && regs[i].e === 'falta'; i--) seguidas++
    return [{ player, antes, ahora, caida: antes - ahora, seguidas }]
  }).sort((a, b) => b.caida - a.caida)
}

// ---------- Porteros: plan de la semana ----------
const FOCO_POR_MD = { 1: 'Lectura y colocación', 2: 'Saque y distribución', 3: '1x1 y salidas', 4: 'Juego con pies / pase' }
const FOCO_BASE = 'Blocaje y desvíos'
const CLAVES_FOCO = {
  'Blocaje y desvíos': /bloca|desv|parad/i,
  '1x1 y salidas': /1x1|1 contra 1|salida/i,
  'Juego con pies / pase': /pies|pase|construcci/i,
  'Saque y distribución': /saque|distribu|lanzam/i,
  'Lectura y colocación': /colocaci|lectura|posici/i,
}

// `entrenos`: fechas ISO de los entrenos de la semana; `partidos`: fechas de
// partido. El foco depende de los días que faltan para el partido (el día
// previo, activación y colocación; más lejos, el trabajo más exigente).
// `tareas`: tareas de portero ({nombre, descripcion}); no repite tarea.
export function planSemanalPorteros({ entrenos = [], partidos = [], tareas = [] }) {
  const usadas = new Set()
  return [...entrenos].sort().map((fecha) => {
    const prox = partidos.filter((d) => d >= fecha).sort()[0]
    const md = prox ? diasEntre(fecha, prox) : null
    const foco = FOCO_POR_MD[md] || FOCO_BASE
    const libres = tareas.filter((t) => !usadas.has(t.nombre))
    // Primero por el nombre de la tarea; la descripción solo si el nombre no dice nada.
    const tarea = libres.find((t) => CLAVES_FOCO[foco].test(t.nombre)) || libres.find((t) => CLAVES_FOCO[foco].test(t.descripcion || '')) || null
    if (tarea) usadas.add(tarea.nombre)
    return { fecha, md, foco, tarea }
  })
}

// ---------- Comunicación: datos del último partido para los textos ----------
// Devuelve los huecos de las plantillas de crónica y post. Sin dato, no
// aparece la clave: el texto lo deja entre [corchetes] para completarlo.
export function datosUltimoPartido({ resultados = [], partidosNpa = [], matches = [], hoy }) {
  const r = resultados.filter((x) => x.gf != null && x.fecha <= hoy).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  if (!r) return {}
  const npa = partidosNpa.find((p) => p.id === matches.find((m) => m.id === r.id)?.npaMatchId)
  const goleadores = (npa?.players || []).filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals).map((p) => (p.goals > 1 ? `${p.name} (${p.goals})` : p.name))
  return {
    rival_ultimo: r.rival,
    marcador_ultimo: `${r.gf}-${r.gc}`,
    lugar_ultimo: r.local ? 'en casa' : 'fuera',
    jornada_ultimo: r.jornada ? `Jornada ${r.jornada}` : '',
    verbo_ultimo: r.gf > r.gc ? 'victoria' : r.gf === r.gc ? 'empate' : 'derrota',
    goleadores_ultimo: goleadores.join(', '),
  }
}

export const PLANTILLAS_COMUNICACION = [
  { id: 'cronica', titulo: 'Crónica del partido', texto: '{{jornada_ultimo}} · {{equipo}} {{marcador_ultimo}} {{rival_ultimo}}\n{{equipo}} firmó una {{verbo_ultimo}} {{lugar_ultimo}} frente a {{rival_ultimo}} ({{marcador_ultimo}}).\nGoles: {{goleadores_ultimo}}\nLo mejor del partido: \nPróximo compromiso: {{rival}} ({{fecha_partido}})' },
  { id: 'post', titulo: 'Post para redes', texto: '{{marcador_ultimo}} · {{equipo}} vs {{rival_ultimo}} ({{verbo_ultimo}} {{lugar_ultimo}})\nGoles: {{goleadores_ultimo}}\nGracias a todos por el apoyo. Seguimos. 💪' },
  { id: 'cambio', titulo: 'Aviso de cambio', texto: 'Atención {{destinatarios}} ({{equipo}}): cambio de última hora.\n{{cambio_que}}\nNueva hora: {{nueva_hora}} · Lugar: {{nuevo_lugar}}\nPor favor, confirmad que lo habéis visto. ¡Gracias!' },
  { id: 'semana', titulo: 'Resumen de la semana', texto: 'Resumen {{equipo}} · semana del {{lunes}}\nÚltimo partido: {{ultimo_resultado}}\nEntrenos: {{entrenos_semana}}\nPróximo: {{rival}} ({{fecha_partido}}, {{lugar}})\nFoco: {{foco}}' },
]
