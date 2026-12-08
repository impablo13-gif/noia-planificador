// Segundo entrenador (fútbol sala): lo que prepara antes del partido, lo que
// anota durante él y lo que revisa en la semana. Ayudas opcionales; lógica pura.
// Reutiliza quintetos (parejas y tríos) y superioridades de futsalPro.js.
import { segmentosPista } from './futsalPro.js'

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

// ---------- Antes del partido ----------
// #2: responsables de cada ABP (a favor y en contra).
export const ABP_ROLES = [
  { id: 'SE-of', label: 'SE a favor', roles: ['Ejecutor', 'Bloqueo', 'Remate', 'Vigilancia'] },
  { id: 'SBC-of', label: 'SBC a favor', roles: ['Ejecutor', 'Pantalla', 'Apoyo', 'Vigilancia'] },
  { id: 'SE-def', label: 'SE en contra', roles: ['Primer palo', 'Segundo palo', 'Al ejecutor', 'Rechace'] },
  { id: 'SBC-def', label: 'SBC en contra', roles: ['Al ejecutor', 'Marca 1', 'Marca 2', 'Vigilancia'] },
  { id: 'faltas', label: 'Faltas y dobles penaltis', roles: ['Lanzador 1', 'Lanzador 2', 'Barrera'] },
]

// #3: checklist del día de partido (editable).
export const CHECKLIST_BASE = ['Licencias y actas', 'Equipaciones (dos juegos) y petos', 'Balones (6-8) e hinchador', 'Botiquín, hielo y vendas', 'Agua y bebidas', 'Pizarra y rotuladores', 'Tablet cargada y vídeo', 'Horario de salida y transporte', 'Llaves del pabellón / vestuario']

// #1: hoja de banquillo de una página.
export function hojaBanquillo({ match, rival, players = [], abp = {}, rotacion = {}, ciclo = 0, scouting = null }) {
  const nombre = (id) => { const p = players.find((x) => x.id === id); return p ? `${p.dorsal != null && p.dorsal !== '' ? `${p.dorsal} ` : ''}${p.nombre}` : '—' }
  const conv = match?.convocatoria || {}
  const riesgo = players.filter((p) => ciclo > 1 && (conv.jugadores || []).includes(p.id) && (p.stats?.amarillas || 0) % ciclo === ciclo - 1).map((p) => p.nombre)
  return {
    titulo: `${match?.isHome ? 'Casa' : 'Fuera'} · ${rival || 'rival'} · ${match?.date || ''}${match?.time ? ` ${match.time}` : ''}`,
    inicial: (conv.inicial || []).map(nombre),
    convocados: (conv.jugadores || []).map(nombre),
    bloques: (rotacion.bloques || []).map((b) => `${b.nombre}: ${b.jugadores.map(nombre).join(', ')}${b.minutos ? ` (${b.minutos}')` : ''}`),
    defensaFinal: (rotacion.defensaFinal || []).map(nombre),
    abp: ABP_ROLES.map((r) => ({ label: r.label, roles: r.roles.map((rol) => `${rol}: ${abp[r.id]?.[rol] ? nombre(abp[r.id][rol]) : '—'}`) })),
    amarillasRiesgo: riesgo,
    rival: scouting ? [scouting.sistemaJuego, scouting.puntosFuertes, scouting.puntosDebiles, ...(scouting.highlights || [])].filter(Boolean) : [],
  }
}

// #4: ensayo de ABP en la última sesión antes del partido.
export function sugerenciaEnsayoAbp(match, sesiones = []) {
  if (!match) return null
  const previa = sesiones.filter((s) => s.fecha && s.fecha < match.date).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0]
  if (!previa) return null
  const tiene = (previa.bloques || []).some((b) => /abp|estrategia|corner|esquina|banda|sbc|\bse\b/i.test(`${b.nombre} ${b.contenido}`))
  return { sesion: previa, tiene, texto: tiene ? `La sesión del ${previa.fecha} ya incluye ABP.` : `La sesión del ${previa.fecha} (la última antes del partido) no tiene ABP: añade 8-10' de ensayo de las ABP previstas.` }
}

// ---------- Durante el partido ----------
export const CATEGORIAS_NOTA = ['Defensa', 'Ataque', 'ABP', 'Rival', 'Jugador']

// #6: guion del descanso a partir de las notas y el marcador.
export function guionDescanso({ notas = [], parte = 1, marcador = null }) {
  const dePar = notas.filter((n) => !parte || n.parte === parte || n.parte == null)
  const porCat = {}
  dePar.forEach((n) => { (porCat[n.categoria || 'Otras'] ||= []).push(n) })
  const orden = Object.entries(porCat).sort((a, b) => b[1].length - a[1].length)
  const puntos = orden.slice(0, 3).map(([cat, ns]) => ({ categoria: cat, veces: ns.length, ejemplo: ns[ns.length - 1].texto }))
  const lineas = puntos.map((p, i) => `${i + 1}. ${p.categoria} (${p.veces} nota${p.veces > 1 ? 's' : ''}): ${p.ejemplo}`)
  if (marcador) lineas.push(`Marcador ${marcador.nos}-${marcador.ellos} · faltas ${marcador.faltasNos} nuestras, ${marcador.faltasEllos} suyas.`)
  return { puntos, texto: lineas.join('\n') || 'Sin notas todavía.' }
}

// #7: lo que repite el rival (sistemas y ABP anotados en directo).
export function resumenRival(eventos = []) {
  const sist = {}
  eventos.filter((e) => e.tipo === 'sistema').forEach((e) => { sist[e.valor] = (sist[e.valor] || 0) + 1 })
  const abp = eventos.filter((e) => e.tipo === 'abp')
  const lados = {}
  abp.forEach((e) => { lados[e.lado || '—'] = (lados[e.lado || '—'] || 0) + 1 })
  const peligrosas = abp.filter((e) => e.resultado === 'tiro' || e.resultado === 'gol').length
  return {
    sistemas: Object.entries(sist).sort((a, b) => b[1] - a[1]),
    abp: abp.length,
    lados: Object.entries(lados).sort((a, b) => b[1] - a[1]),
    texto: [Object.keys(sist).length ? `Sistema más visto: ${Object.entries(sist).sort((a, b) => b[1] - a[1])[0][0]}` : null, abp.length ? `${abp.length} ABP suyas, ${peligrosas} con tiro o gol, más por ${Object.entries(lados).sort((a, b) => b[1] - a[1])[0][0]}` : null].filter(Boolean).join(' · '),
  }
}

// #8: jugadores en pista con amarilla.
export function amarillasEnPista({ enPista = [], amarillas = [], players = [] }) {
  return enPista.filter((id) => amarillas.includes(id)).map((id) => players.find((p) => p.id === id)?.nombre).filter(Boolean)
}

// #20 y #21: plan de rotación por bloques; qué bloque toca según el reloj.
export function bloqueActual(bloques = [], relojSeg = 0) {
  let acumulado = 0
  for (let i = 0; i < bloques.length; i++) {
    acumulado += (Number(bloques[i].minutos) || 0) * 60
    if (relojSeg < acumulado) return { actual: bloques[i], siguiente: bloques[i + 1] || bloques[0], quedaSeg: acumulado - relojSeg }
  }
  return bloques.length ? { actual: bloques[0], siguiente: bloques[1] || bloques[0], quedaSeg: 0, vuelta: true } : null
}

// #25: saque del portero (propio y rival).
export function resumenSaques(saques = [], equipo) {
  const s = saques.filter((x) => x.equipo === equipo)
  const cuenta = (k, v) => s.filter((x) => x[k] === v).length
  return {
    total: s.length,
    corto: cuenta('distancia', 'corto'),
    largo: cuenta('distancia', 'largo'),
    lados: ['izquierda', 'centro', 'derecha'].map((l) => [l, cuenta('lado', l)]),
    perdidosPct: pct(s.filter((x) => x.perdido).length, s.length),
  }
}

// #26: penaltis y dobles penaltis (temporada).
export function resumenPenaltis(lista = []) {
  const porLanzador = {}
  lista.forEach((p) => {
    const k = `${p.equipo === 'rival' ? `${p.rival || 'Rival'}: ` : ''}${p.lanzador || '¿?'}`
    const x = (porLanzador[k] ||= { lanzador: k, tiros: 0, goles: 0, lados: {} })
    x.tiros++
    if (p.gol) x.goles++
    x.lados[p.lado || '—'] = (x.lados[p.lado || '—'] || 0) + 1
  })
  return Object.values(porLanzador).map((x) => ({ ...x, pct: pct(x.goles, x.tiros), ladoFavorito: Object.entries(x.lados).sort((a, b) => b[1] - a[1])[0]?.[0] })).sort((a, b) => b.tiros - a.tiros)
}

// ---------- Semana ----------
// #11: lo acordado (descanso, post-partido) y si se trabajó después.
export function revisarAcuerdos(acuerdos = [], sesiones = []) {
  return acuerdos.map((a) => {
    const claves = norm(a.texto).split(/\W+/).filter((w) => w.length > 4)
    const trabajado = sesiones.find((s) => s.fecha > a.fecha && claves.some((w) => norm(`${s.titulo} ${s.objetivo} ${s.observaciones} ${(s.bloques || []).map((b) => `${b.nombre} ${b.objetivo}`).join(' ')}`).includes(w)))
    return { ...a, trabajadoEn: trabajado?.fecha || null }
  })
}

// #13: termómetro del vestuario (privado): media y tendencia.
export function termometro(registros = []) {
  const r = [...registros].sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  if (!r.length) return null
  const ult = r.slice(-3)
  const media = Math.round((ult.reduce((s, x) => s + Number(x.nivel), 0) / ult.length) * 10) / 10
  const tendencia = r.length >= 2 ? Math.sign(r[r.length - 1].nivel - r[r.length - 2].nivel) : 0
  return { media, tendencia, ultimo: r[r.length - 1] }
}

// #14: quién juega menos y cuándo se le dijo algo por última vez.
export function seguimientoMenosMinutos(filas = [], charlas = [], { pctMin = 25 } = {}) {
  return filas.filter((f) => f.player.posicion !== 'Portero' && (f.pct < pctMin || f.rachaSinJugar >= 2)).map((f) => {
    const ultima = charlas.filter((c) => c.playerId === f.player.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0]
    return { ...f, ultimaCharla: ultima?.fecha || null, texto: `${f.player.nombre}: ${f.pct} % de minutos${f.rachaSinJugar >= 2 ? `, ${f.rachaSinJugar} partidos seguidos sin jugar` : ''}. ${ultima ? `Última conversación: ${ultima.fecha}.` : 'Sin conversación registrada.'}` }
  })
}

// ---------- Estadística ----------
// #19: parejas y tríos que mejor funcionan (+/- por 40'). Se cuentan como
// subconjuntos de los cinco que hay en pista (no hace falta que estén solos).
function combinaciones(lista, k) {
  const out = []
  const rec = (inicio, actual) => {
    if (actual.length === k) { out.push(actual); return }
    for (let i = inicio; i < lista.length; i++) rec(i + 1, [...actual, lista[i]])
  }
  rec(0, [])
  return out
}

function grupos(partidos, tam, minSegundos) {
  const map = new Map()
  const fila = (js) => { const k = js.join('|'); if (!map.has(k)) map.set(k, { jugadores: js, segundos: 0, gf: 0, gc: 0 }); return map.get(k) }
  partidos.forEach((m) => {
    segmentosPista(m).forEach((seg) => combinaciones([...seg.jugadores].sort(), tam).forEach((c) => { fila(c).segundos += seg.b - seg.a }))
    ;(m.goalEvents || []).forEach((e) => {
      const en = [...new Set((e.onCourt || []).map((o) => o.name))].sort()
      combinaciones(en, tam).forEach((c) => { const x = fila(c); if (e.type === 'for') x.gf++; else if (e.type === 'against') x.gc++ })
    })
  })
  return [...map.values()].filter((x) => x.segundos >= minSegundos).map((x) => {
    const min = x.segundos / 60
    return { jugadores: x.jugadores, minutos: Math.round(min), gf: x.gf, gc: x.gc, masMenos: x.gf - x.gc, por40: Math.round((((x.gf - x.gc) * 40) / min) * 10) / 10 }
  }).sort((a, b) => b.por40 - a.por40 || b.minutos - a.minutos)
}

export function parejasYTrios(partidos = [], { minSegundos = 600 } = {}) {
  return { parejas: grupos(partidos, 2, minSegundos), trios: grupos(partidos, 3, minSegundos) }
}
