// Resultados propios de la temporada y clasificación pegada de la RFEF. Lógica pura.
// Fuente por partido (la primera que exista): informe NPA STATS > marcador anotado a mano > texto del resultado.

const num = (x) => (x === '' || x == null || Number.isNaN(Number(x)) ? null : Number(x))
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// «Noia 3 - 2 Rival» → { gf: 3, gc: 2 } (el primer número es el nuestro, como pide el formato del campo).
export function leerResultadoTexto(t = '') {
  const m = String(t).match(/(\d{1,2})\s*[-–:]\s*(\d{1,2})/)
  return m ? { gf: Number(m[1]), gc: Number(m[2]) } : null
}

// matches = calendario (getMatches), partidosNpa = informes (getPartidosNpa). Devuelve un resultado por partido del calendario.
export function resultadosPropios({ matches = [], partidosNpa = [], opponents = [] }) {
  return matches.map((m) => {
    const npa = m.npaMatchId ? partidosNpa.find((p) => p.id === m.npaMatchId) : null
    let r = null
    let fuente = ''
    if (npa && npa.teamGoals != null && npa.rivalScore != null) { r = { gf: npa.teamGoals, gc: npa.rivalScore }; fuente = 'npa' }
    else if (num(m.golesF) != null && num(m.golesC) != null) { r = { gf: num(m.golesF), gc: num(m.golesC) }; fuente = 'manual' }
    else if ((r = leerResultadoTexto(m.resultText))) fuente = 'texto'
    return {
      id: m.id, fecha: m.date, jornada: m.jornada ?? null, competicion: m.competition || '', local: m.isHome !== false,
      rival: opponents.find((o) => o.id === m.opponentId)?.name || 'Rival', gf: r?.gf ?? null, gc: r?.gc ?? null, fuente,
    }
  }).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
}

export const puntosDe = (r) => (r.gf == null ? 0 : r.gf > r.gc ? 3 : r.gf === r.gc ? 1 : 0)
export const esLiga = (r) => norm(r.competicion) !== 'amistoso'

// Partidos ya pasados (hasta hoy) sin ningún resultado: los que faltan por anotar.
export const sinResultado = (res, hoy) => res.filter((r) => r.fecha <= hoy && r.gf == null)

// Clasificación pegada de la web de la RFEF. Cada fila: pos, equipo, Pts, [J G E P casa], [J G E P fuera], F, C, racha…
// Si la fila no tiene ese formato, se cae al formato simple «1. Equipo 30».
export function leerClasificacion(texto = '') {
  const filas = []
  for (const bruta of String(texto).split(/\r?\n/)) {
    const l = bruta.trim()
    if (!l) continue
    const c = l.split(/\t+|\s{2,}/).map((x) => x.trim()).filter(Boolean)
    const nums = c.slice(2).filter((x) => /^\d+$/.test(x)).map(Number)
    if (c.length >= 13 && /^\d+$/.test(c[0]) && nums.length >= 11) {
      const [pts, hj, hg, he, hp, aj, ag, ae, ap, gf, gc] = nums
      filas.push({ pos: Number(c[0]), equipo: c[1], puntos: pts, j: hj + aj, g: hg + ag, e: he + ae, p: hp + ap, gf, gc })
      continue
    }
    // Formato simple de una línea; una fila de tabla con otro formato (p. ej. el 2º bloque de la web) se descarta.
    const m = /	|\s{2,}/.test(l) ? null : l.match(/^(\d+)[.)º-]?\s+(.+?)\s+(\d+)\s*(pts|puntos)?$/i)
    if (m) filas.push({ pos: Number(m[1]), equipo: m[2], puntos: Number(m[3]) })
  }
  // La web repite la tabla (resumen y detalle): se queda con la primera aparición de cada equipo.
  const vistos = new Set()
  return filas.filter((f) => (vistos.has(norm(f.equipo)) ? false : vistos.add(norm(f.equipo)))).sort((a, b) => a.pos - b.pos)
}

// JSON publicado por la descarga automática ({actualizado, jornada, texto}): devuelve el texto solo si trae una tabla válida.
export function leerClasificacionJson(datos) {
  const texto = typeof datos?.texto === 'string' ? datos.texto : ''
  return leerClasificacion(texto).length >= 4 ? { texto, actualizado: String(datos.actualizado || ''), jornada: datos.jornada || null, forma: datos.forma && typeof datos.forma === 'object' ? datos.forma : null } : null
}

export const mismoNombre = (a, b) => { const x = norm(a); const y = norm(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)) }

// Siglas para el escudo de reserva: iniciales de las palabras con significado (máx. 3).
const RELLENO = new Set(['fs', 'cd', 'club', 'de', 'del', 'la', 'el', 'los', 'las', 'y'])
export function siglasEquipo(nombre = '') {
  const pal = norm(nombre).replace(/\./g, '').replace(/[^a-z0-9 ]/g, ' ').split(/ +/).filter((w) => w && !RELLENO.has(w))
  const sig = pal.length > 1 ? pal.slice(0, 3).map((w) => w[0]).join('') : (pal[0] || '').slice(0, 3)
  return sig.toUpperCase() || '?'
}
