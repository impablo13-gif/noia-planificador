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
