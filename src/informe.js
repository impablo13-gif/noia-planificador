// Informe de periodo (semana, mes o temporada) para el entrenador o la
// directiva. Lógica pura: recibe los datos ya leídos y un rango de fechas.
import { minutosPorContenido, minutosSesion, CONTENIDOS_BASE } from './sesionesEngine.js'

const PRESENTE = new Set(['presente', 'lesion_presente'])
const OTRO = new Set(['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'])

export function rangoPeriodo(tipo, hoyISO) {
  const [y, m, d] = hoyISO.split('-').map(Number)
  const hoy = new Date(Date.UTC(y, m - 1, d))
  const iso = (t) => t.toISOString().slice(0, 10)
  if (tipo === 'semana') {
    const lunes = new Date(hoy)
    lunes.setUTCDate(hoy.getUTCDate() - ((hoy.getUTCDay() + 6) % 7))
    const dom = new Date(lunes)
    dom.setUTCDate(lunes.getUTCDate() + 6)
    return { desde: iso(lunes), hasta: iso(dom) }
  }
  if (tipo === 'mes') return { desde: iso(new Date(Date.UTC(y, m - 1, 1))), hasta: iso(new Date(Date.UTC(y, m, 0))) }
  const inicio = m >= 7 ? y : y - 1
  return { desde: `${inicio}-07-01`, hasta: `${inicio + 1}-06-30` }
}

export function construirInforme({ desde, hasta, partidosNpa = [], matches = [], opponents = [], asistencia = {}, sesiones = [], injuries = [], players = [] }) {
  const enRango = (f) => f >= desde && f <= hasta

  // Resultados: datos importados si los hay; si no, el resultado escrito a mano.
  const npa = partidosNpa.filter((m) => enRango(m.date))
  const resultados = npa.length
    ? npa.map((m) => ({ fecha: m.date, rival: m.rivalName, gf: m.teamGoals || 0, gc: m.rivalScore || 0 }))
    : matches.filter((m) => enRango(m.date) && m.resultText).map((m) => ({ fecha: m.date, rival: opponents.find((o) => o.id === m.opponentId)?.name || 'Rival', texto: m.resultText }))
  const conMarcador = resultados.filter((r) => r.gf != null)
  const balance = {
    v: conMarcador.filter((r) => r.gf > r.gc).length,
    e: conMarcador.filter((r) => r.gf === r.gc).length,
    d: conMarcador.filter((r) => r.gf < r.gc).length,
    gf: conMarcador.reduce((a, r) => a + r.gf, 0),
    gc: conMarcador.reduce((a, r) => a + r.gc, 0),
  }

  // Asistencia media del periodo (sin contar días con otro equipo).
  let presentes = 0
  let base = 0
  let dias = 0
  Object.entries(asistencia).filter(([f]) => enRango(f)).forEach(([, dia]) => {
    const estados = Object.values(dia?.estados || {})
    if (!estados.length) return
    dias++
    estados.forEach((e) => {
      if (OTRO.has(e)) return
      base++
      if (PRESENTE.has(e)) presentes++
    })
  })

  // Entrenamiento registrado.
  const ses = sesiones.filter((s) => enRango(s.fecha))
  const contenidos = {}
  ses.forEach((s) => Object.entries(minutosPorContenido(s)).forEach(([c, m]) => { contenidos[c] = (contenidos[c] || 0) + m }))
  const reparto = Object.entries(contenidos)
    .sort((a, b) => b[1] - a[1])
    .map(([id, min]) => ({ id, label: CONTENIDOS_BASE.find((c) => c.id === id)?.label || id, minutos: Math.round(min) }))

  // Salud.
  const nuevasLesiones = injuries.filter((i) => i.fechaLesion && enRango(i.fechaLesion))
  const activas = injuries.filter((i) => i.estado === 'Activa')

  return {
    desde,
    hasta,
    resultados,
    balance,
    asistencia: { dias, porcentaje: base ? Math.round((presentes / base) * 100) : null },
    entrenamiento: { sesiones: ses.length, minutos: ses.reduce((a, s) => a + minutosSesion(s), 0), reparto },
    salud: { nuevas: nuevasLesiones.length, activas: activas.length },
    plantilla: players.length,
  }
}

export function informeATexto(inf, { titulo = 'Informe', equipo = '' } = {}) {
  const L = []
  L.push(`${titulo}${equipo ? ` · ${equipo}` : ''}`)
  L.push(`Del ${inf.desde} al ${inf.hasta}`)
  L.push('')
  if (inf.resultados.length) {
    const b = inf.balance
    L.push(`RESULTADOS${b.v + b.e + b.d ? ` (${b.v}V ${b.e}E ${b.d}D · ${b.gf} GF / ${b.gc} GC)` : ''}`)
    inf.resultados.forEach((r) => L.push(`- ${r.fecha} vs ${r.rival}: ${r.texto || `${r.gf}-${r.gc}`}`))
  } else L.push('RESULTADOS: sin partidos en el periodo.')
  L.push('')
  L.push(`ASISTENCIA: ${inf.asistencia.porcentaje == null ? 'sin registros' : `${inf.asistencia.porcentaje}% de media en ${inf.asistencia.dias} días registrados`}.`)
  L.push(`ENTRENAMIENTO: ${inf.entrenamiento.sesiones} sesiones registradas, ${inf.entrenamiento.minutos} minutos.${inf.entrenamiento.reparto.length ? ` Contenidos: ${inf.entrenamiento.reparto.map((r) => `${r.label} ${r.minutos}'`).join(', ')}.` : ''}`)
  L.push(`SALUD: ${inf.salud.nuevas} lesiones nuevas en el periodo; ${inf.salud.activas} activas ahora.`)
  L.push(`PLANTILLA: ${inf.plantilla} jugadores.`)
  return L.join('\n')
}
