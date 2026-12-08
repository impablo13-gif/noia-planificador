// Informe grupal: indicadores colectivos. Lógica pura (sin localStorage).
// Cada indicador: { id, bloque, label, valor, n, nMin, suficiente, tipo, fuente, nota }.
//  tipo: 'registrado' (anotado en directo/manual) | 'medido' | 'percibido' (subjetivo) | 'derivado'.
//  Con n < nMin el valor se conserva pero suficiente=false: la vista no le pone nivel.
import { puntosDe, esLiga } from '../resultados.js'

const FUERA = new Set(['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'])
const PRESENTE = new Set(['presente', 'lesion_presente'])
const media = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null)
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100)
const ind = (id, bloque, label, valor, n, nMin, tipo, fuente, nota = '') =>
  ({ id, bloque, label, valor: r2(valor), n, nMin, suficiente: valor != null && n >= nMin, tipo, fuente, nota })

// Resultados con marcador, solo liga, ya acotados al periodo.
export function resultadosLiga(resultados, desde, hasta) {
  return resultados.filter((r) => r.gf != null && esLiga(r) && (!desde || String(r.fecha).slice(0, 10) >= desde) && (!hasta || String(r.fecha).slice(0, 10) <= hasta))
}

function balance(rs) {
  const b = { pj: rs.length, v: 0, e: 0, d: 0, gf: 0, gc: 0, pts: 0 }
  rs.forEach((r) => { b.gf += r.gf; b.gc += r.gc; b.pts += puntosDe(r); if (r.gf > r.gc) b.v++; else if (r.gf === r.gc) b.e++; else b.d++ })
  return b
}

// Primera y segunda mitad por orden cronológico (en impares la central va a la 2ª: mitad <= n/2 → 1ª).
export function mitades(rs) {
  const s = [...rs].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  const k = Math.floor(s.length / 2)
  return { primera: s.slice(0, k), segunda: s.slice(k) }
}

export function puntosAcumulados(rs) {
  let p = 0
  return [...rs].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((r) => ({ fecha: r.fecha, jornada: r.jornada, pts: (p += puntosDe(r)) }))
}

export function calcularIndicadores({ resultados = [], partidosNpa = [], asistencia = {}, bienestar = [], injuries = [], sesiones = [], minutosSesion = () => 0, scoreBienestar = () => null, competicionNpa = {}, objetivoPuntos = 0, totalJornadas = 0, desde, hasta } = {}) {
  // Las fechas de Quinteto llegan con hora (2026-12-05T15:01:00Z): se compara solo el día.
  const dia = (f) => String(f || '').slice(0, 10)
  const enRango = (f) => !!dia(f) && (!desde || dia(f) >= desde) && (!hasta || dia(f) <= hasta)
  const rs = resultadosLiga(resultados, desde, hasta)
  const b = balance(rs)
  const out = {}
  const add = (i) => { out[i.id] = i }

  // Bloque 3 · competición (fuente: resultados propios; no la tabla oficial)
  add(ind('pj', 3, 'Partidos de liga con resultado', b.pj, b.pj, 1, 'registrado', 'resultados'))
  add(ind('pts', 3, 'Puntos', b.pts, b.pj, 1, 'derivado', 'resultados'))
  add(ind('ptsPartido', 3, 'Puntos por partido', b.pj ? b.pts / b.pj : null, b.pj, 5, 'derivado', 'resultados'))
  add(ind('gf', 3, 'Goles a favor', b.gf, b.pj, 1, 'registrado', 'resultados'))
  add(ind('gc', 3, 'Goles en contra', b.gc, b.pj, 1, 'registrado', 'resultados'))
  add(ind('dg', 3, 'Diferencia de goles', b.gf - b.gc, b.pj, 1, 'derivado', 'resultados'))
  for (const [k, lab, local] of [['casa', 'en casa', true], ['fuera', 'fuera', false]]) {
    const x = balance(rs.filter((r) => r.local === local))
    add(ind(`ptsPartido_${k}`, 3, `Puntos por partido ${lab}`, x.pj ? x.pts / x.pj : null, x.pj, 4, 'derivado', 'resultados', `${x.v}V ${x.e}E ${x.d}D`))
  }
  if (objetivoPuntos > 0 && totalJornadas > 0) {
    const ritmo = objetivoPuntos / totalJornadas
    add(ind('ritmoObjetivo', 3, 'Puntos por partido necesarios para el objetivo', ritmo, totalJornadas, 1, 'derivado', 'organizacion', `${objetivoPuntos} pts en ${totalJornadas} jornadas`))
  }

  // Mitades (misma métrica en ambas; n de cada una a la vista)
  const { primera, segunda } = mitades(rs)
  const m1 = balance(primera); const m2 = balance(segunda)
  out.mitades = {
    primera: { ...m1, ptsPartido: r2(m1.pj ? m1.pts / m1.pj : null), gfPartido: r2(m1.pj ? m1.gf / m1.pj : null), gcPartido: r2(m1.pj ? m1.gc / m1.pj : null) },
    segunda: { ...m2, ptsPartido: r2(m2.pj ? m2.pts / m2.pj : null), gfPartido: r2(m2.pj ? m2.gf / m2.pj : null), gcPartido: r2(m2.pj ? m2.gc / m2.pj : null) },
    suficiente: primera.length >= 4 && segunda.length >= 4,
  }

  // Bloque 5 · juego (solo partidos con informe Quinteto; n = partidos con informe)
  // Misma población que la competición: sin amistosos. Quinteto a veces no trae la competición: se toma del calendario (competicionNpa[id]).
  const npa = partidosNpa.filter((p) => enRango(p.date) && String(p.competition || competicionNpa[p.id] || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() !== 'amistoso')
  const nNpa = npa.length
  // Ocasiones: si ningún partido las registró, es «sin dato», no un 0 medido.
  const nOcc = npa.filter((p) => p.occFor || p.occAgainst).length
  const tot = { on: 0, off: 0, post: 0, saves: 0, rec: 0, per: 0, occF: 0, occC: 0, gf: 0, gc: 0 }
  npa.forEach((p) => {
    tot.occF += p.occFor || 0; tot.occC += p.occAgainst || 0; tot.gf += p.teamGoals || 0; tot.gc += p.rivalScore || 0
    ;(p.players || []).forEach((j) => { tot.on += j.shotsOn || 0; tot.off += j.shotsOff || 0; tot.post += j.shotsPost || 0; tot.saves += j.saves || 0; tot.rec += j.recoveries || 0; tot.per += j.turnovers || 0 })
  })
  const tiros = tot.on + tot.off + tot.post
  const pp = (x) => (nNpa ? x / nNpa : null)
  const nota = `${nNpa} de ${rs.length || '?'} partidos de liga con informe Quinteto`
  add(ind('tirosPartido', 5, 'Tiros por partido', pp(tiros), nNpa, 5, 'registrado', 'quinteto', nota))
  add(ind('tirosPuertaPartido', 5, 'Tiros a puerta por partido', pp(tot.on), nNpa, 5, 'registrado', 'quinteto', nota))
  add(ind('pctPuerta', 5, '% tiros a puerta', tiros ? (tot.on / tiros) * 100 : null, tiros, 30, 'derivado', 'quinteto', 'sobre tiros totales'))
  add(ind('conversion', 5, '% conversión (goles/tiros)', tiros ? (tot.gf / tiros) * 100 : null, tiros, 30, 'derivado', 'quinteto', 'sobre tiros totales'))
  add(ind('ocasionesFavor', 5, 'Ocasiones a favor por partido', nOcc ? tot.occF / nNpa : null, nOcc, 5, 'registrado', 'quinteto', nota))
  add(ind('ocasionesContra', 5, 'Ocasiones en contra por partido', nOcc ? tot.occC / nNpa : null, nOcc, 5, 'registrado', 'quinteto', nota))
  add(ind('paradasPartido', 5, 'Paradas por partido', pp(tot.saves), nNpa, 5, 'registrado', 'quinteto', nota))
  add(ind('balanceRec', 5, 'Recuperaciones − pérdidas por partido', pp(tot.rec - tot.per), nNpa, 5, 'registrado', 'quinteto', `${nota}; lo anota quien codifica el partido`))

  // Goles por fase de juego (frecuencia, sin % de eficacia: no hay denominador de intentos)
  const fases = {}
  npa.forEach((p) => (p.goalEvents || []).forEach((e) => {
    const k = e.phase || 'Sin fase'
    fases[k] = fases[k] || { favor: 0, contra: 0 }
    if (e.type === 'for') fases[k].favor++
    else if (e.type === 'against') fases[k].contra++
  }))
  out.fases = { filas: Object.entries(fases).map(([fase, v]) => ({ fase, ...v })).sort((a, b) => b.favor + b.contra - (a.favor + a.contra)), n: nNpa }

  // Bloque 7 · físico y disponibilidad. Asistencia a ENTRENOS: se excluyen días de partido y estados de otro equipo.
  const fechasPartido = new Set(resultados.map((r) => r.fecha))
  let base = 0; let pres = 0; let ausLes = 0; let dias = 0
  Object.entries(asistencia).forEach(([f, d]) => {
    if (!enRango(f) || fechasPartido.has(f)) return
    let hubo = false
    Object.values(d?.estados || {}).forEach((e) => {
      if (FUERA.has(e)) return
      base++; hubo = true
      if (PRESENTE.has(e)) pres++
      if (e === 'lesion_ausente') ausLes++
    })
    if (hubo) dias++
  })
  add(ind('asistencia', 7, 'Asistencia a entrenos (%)', base ? (pres / base) * 100 : null, dias, 8, 'registrado', 'asistencia', `${dias} entrenos`))
  add(ind('ausenciaLesion', 7, 'Registros de ausencia por lesión (%)', base ? (ausLes / base) * 100 : null, dias, 8, 'registrado', 'asistencia', 'agregado; sin nombres'))
  add(ind('lesionesNuevas', 7, 'Lesiones registradas en el periodo', injuries.filter((i) => enRango(i.fechaLesion)).length, 1, 1, 'registrado', 'lesiones', 'solo recuento'))
  const bien = bienestar.filter((e) => enRango(e.fecha))
  const rpes = bien.filter((e) => e.rpe != null).map((e) => e.rpe)
  const scores = bien.map(scoreBienestar).filter((x) => x != null)
  add(ind('rpeMedio', 7, 'RPE medio (percibido)', media(rpes), rpes.length, 30, 'percibido', 'bienestar', 'percepción de los jugadores, no carga medida'))
  add(ind('bienestarMedio', 7, 'Bienestar medio 1-5 (percibido)', media(scores), scores.length, 30, 'percibido', 'bienestar', 'percepción de los jugadores'))

  // Bloque 8 · entrenamiento (cantidad; no mide calidad de aprendizaje)
  const ses = sesiones.filter((s) => s.estado !== 'planificada' && enRango(s.fecha))
  add(ind('sesiones', 8, 'Sesiones realizadas', ses.length, ses.length, 1, 'registrado', 'sesiones', 'cantidad ≠ calidad de aprendizaje'))
  add(ind('minutosEntreno', 8, 'Minutos de entrenamiento', ses.reduce((a, s) => a + (minutosSesion(s) || 0), 0), ses.length, 1, 'registrado', 'sesiones'))

  out.resultadosLista = rs
  out.puntosAcum = puntosAcumulados(rs)
  return out
}
