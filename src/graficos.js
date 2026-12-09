// Series para los gráficos de Mi Nexo. Puras: reciben datos reales y devuelven
// puntos; sin datos devuelven listas vacías (la vista muestra un estado vacío).
import { puntosDe, esLiga } from './resultados.js'

const DIA = 86400000
// Lunes de la semana de una fecha ISO (UTC, para no depender de la zona).
export function lunesDe(iso) {
  const d = new Date(`${iso}T00:00:00Z`)
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DIA).toISOString().slice(0, 10)
}

// Las últimas `n` semanas (lunes) que terminan en la de `hoy`, de la más antigua a la más reciente.
export function ultimasSemanas(hoy, n) {
  const fin = new Date(`${lunesDe(hoy)}T00:00:00Z`).getTime()
  return Array.from({ length: n }, (_, i) => new Date(fin - (n - 1 - i) * 7 * DIA).toISOString().slice(0, 10))
}

const etiqueta = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`

// % de asistencia por semana: (presente + lesión en pista) / (esos + lesión ausente + falta).
// Filial, primer equipo, juvenil B y no convocado no cuentan como ausencia.
export function serieAsistencia(asistencia = {}, hoy, n = 8) {
  const semanas = ultimasSemanas(hoy, n)
  const acc = Object.fromEntries(semanas.map((s) => [s, { ok: 0, tot: 0 }]))
  for (const [fecha, reg] of Object.entries(asistencia)) {
    const a = acc[lunesDe(fecha)]
    if (!a) continue
    for (const e of Object.values(reg?.estados || {})) {
      if (e === 'presente' || e === 'lesion_presente') { a.ok++; a.tot++ }
      else if (e === 'lesion_ausente' || e === 'falta') a.tot++
    }
  }
  return semanas.map((s) => ({ x: etiqueta(s), y: acc[s].tot ? Math.round((acc[s].ok / acc[s].tot) * 100) : null, n: acc[s].tot }))
}

// RPE medio del grupo por semana (solo registros con RPE).
export function serieRpe(bienestar = [], hoy, n = 8) {
  const semanas = ultimasSemanas(hoy, n)
  const acc = Object.fromEntries(semanas.map((s) => [s, []]))
  for (const b of bienestar) {
    if (b.rpe == null || !b.fecha) continue
    acc[lunesDe(b.fecha)]?.push(Number(b.rpe))
  }
  return semanas.map((s) => ({ x: etiqueta(s), y: acc[s].length ? Math.round((acc[s].reduce((a, v) => a + v, 0) / acc[s].length) * 10) / 10 : null, n: acc[s].length }))
}

// Resultados de liga con marcador: G/E/P, goles y puntos acumulados.
export function resumenResultados(resultados = []) {
  const jugados = resultados.filter((r) => r.gf != null && esLiga(r)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  let pts = 0
  const puntos = jugados.map((r) => { pts += puntosDe(r); return { x: r.jornada ? `J${r.jornada}` : etiqueta(r.fecha), y: pts, n: 1 } })
  return {
    g: jugados.filter((r) => r.gf > r.gc).length,
    e: jugados.filter((r) => r.gf === r.gc).length,
    p: jugados.filter((r) => r.gf < r.gc).length,
    gf: jugados.reduce((a, r) => a + r.gf, 0),
    gc: jugados.reduce((a, r) => a + r.gc, 0),
    puntos,
  }
}

// Cuenta elementos por categoría (clave = función o nombre de campo). Devuelve
// las `max` mayores y agrupa el resto en «Otros»; lo vacío va a `vacio`.
export function contarPor(lista = [], clave, { max = 8, vacio = 'Sin clasificar' } = {}) {
  const f = typeof clave === 'function' ? clave : (x) => x?.[clave]
  const m = new Map()
  for (const x of lista) { const k = String(f(x) ?? '').trim() || vacio; m.set(k, (m.get(k) || 0) + 1) }
  const orden = [...m].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v || a.label.localeCompare(b.label))
  if (orden.length <= max) return orden
  const resto = orden.slice(max - 1).reduce((a, b) => a + b.v, 0)
  return [...orden.slice(0, max - 1), { label: 'Otros', v: resto }]
}

// Las `max` mayores barras por valor (jugadores con más minutos, tarjetas…); descarta ceros.
export const topBarras = (barras = [], max = 8) => barras.filter((b) => b.v > 0).sort((a, b) => b.v - a.v).slice(0, max)

// Lesiones por mes de inicio (últimos `n` meses hasta el de `hoy`), de más antiguo a más reciente.
export function lesionesPorMes(lesiones = [], hoy, n = 6) {
  const [a, m] = hoy.split('-').map(Number)
  const meses = Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(a, m - 1 - (n - 1 - i), 1)); return d.toISOString().slice(0, 7) })
  const cuenta = Object.fromEntries(meses.map((k) => [k, 0]))
  for (const l of lesiones) if (l.fechaLesion && cuenta[l.fechaLesion.slice(0, 7)] != null) cuenta[l.fechaLesion.slice(0, 7)]++
  return meses.map((k) => ({ label: `${k.slice(5)}/${k.slice(2, 4)}`, v: cuenta[k], color: 'var(--danger-600)' }))
}

// Media de días de baja de las lesiones con fecha de lesión y alta real; null si no hay ninguna.
export function mediaDiasBaja(lesiones = []) {
  const dias = lesiones.filter((l) => l.fechaLesion && l.fechaAltaReal).map((l) => Math.round((Date.parse(l.fechaAltaReal) - Date.parse(l.fechaLesion)) / DIA)).filter((d) => d >= 0)
  return dias.length ? { media: Math.round(dias.reduce((a, d) => a + d, 0) / dias.length), n: dias.length } : null
}

// Convocatorias ya jugadas: por jugador, veces convocado y veces titular
// (convocatoria.inicial). Solo cuenta partidos con convocatoria guardada.
export function convocatoriasPorJugador(partidos = [], jugadores = [], hoy) {
  const hechos = partidos.filter((m) => m.convocatoria?.jugadores?.length && (!hoy || m.date <= hoy))
  const por = jugadores.map((j) => ({
    label: String(j.nombre || '').split(' ')[0],
    convocado: hechos.filter((m) => m.convocatoria.jugadores.includes(j.id)).length,
    titular: hechos.filter((m) => (m.convocatoria.inicial || []).includes(j.id)).length,
  })).filter((j) => j.convocado > 0).sort((a, b) => b.convocado - a.convocado || a.label.localeCompare(b.label))
  return { partidos: hechos.length, convocados: por.map((j) => ({ label: j.label, v: j.convocado })), titulares: por.map((j) => ({ label: j.label, v: j.titular })).filter((j) => j.v > 0).sort((a, b) => b.v - a.v) }
}
