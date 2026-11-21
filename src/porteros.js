// Estadísticas de porteros a partir de los partidos importados. Los goles
// encajados de un partido solo se atribuyen a un portero cuando fue el ÚNICO
// portero que jugó ese partido; si jugaron dos, no hay forma honesta de
// repartirlos y ese partido no cuenta para su porcentaje de paradas.

const norm = (s) => (s || '').trim().toLowerCase()

export function statsPortero(partidos, portero, nombresPorteros) {
  const yo = norm(portero.nombre)
  const otros = new Set(nombresPorteros.map(norm).filter((n) => n !== yo))
  const r = { partidos: 0, minutos: 0, paradas: 0, encajadosAtribuibles: 0, paradasAtribuibles: 0, partidosSolo: 0, porPartido: [] }
  partidos.forEach((m) => {
    const p = (m.players || []).find((x) => norm(x.name) === yo)
    if (!p || !(p.seconds > 0 || p.saves > 0)) return
    r.partidos++
    r.minutos += Math.round((p.seconds || 0) / 60)
    r.paradas += p.saves || 0
    const otroJugo = (m.players || []).some((x) => otros.has(norm(x.name)) && (x.seconds > 0 || x.saves > 0))
    if (!otroJugo) {
      r.partidosSolo++
      r.encajadosAtribuibles += m.rivalScore || 0
      r.paradasAtribuibles += p.saves || 0
    }
    r.porPartido.push({ fecha: m.date, rival: m.rivalName, paradas: p.saves || 0, minutos: Math.round((p.seconds || 0) / 60), encajados: otroJugo ? null : m.rivalScore || 0 })
  })
  const tiros = r.paradasAtribuibles + r.encajadosAtribuibles
  r.pctParadas = tiros > 0 ? Math.round((r.paradasAtribuibles / tiros) * 100) : null
  r.porPartido.sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
  return r
}
