// Configuración rápida de un equipo nuevo: federaciones (con su web para
// coger los datos), valores por categoría y lector del calendario copiado de
// la web o del PDF de la federación (o un .ics). Lógica pura.

export const FEDERACIONES = [
  { id: 'rfef', nombre: 'RFEF (competiciones nacionales)', web: 'https://rfef.es/es/competiciones' },
  { id: 'rfaf', nombre: 'Andalucía · RFAF', web: 'https://www.rfaf.es' },
  { id: 'faf', nombre: 'Aragón · FAF', web: 'https://www.futbolaragon.com' },
  { id: 'rffpa', nombre: 'Asturias · RFFPA', web: 'https://www.asturfutbol.es' },
  { id: 'ffib', nombre: 'Illes Balears · FFIB', web: 'https://www.ffib.es' },
  { id: 'fiflp', nombre: 'Canarias · Las Palmas (FIFLP)', web: 'https://www.fiflp.com' },
  { id: 'fiftf', nombre: 'Canarias · Tenerife (FIFTF)', web: 'https://www.fiftf.com' },
  { id: 'fcf-cant', nombre: 'Cantabria · FCF', web: '' },
  { id: 'ffcm', nombre: 'Castilla-La Mancha · FFCM', web: 'https://www.ffcm.es' },
  { id: 'fcylf', nombre: 'Castilla y León · FCYLF', web: 'https://www.fcylf.es' },
  { id: 'fcf', nombre: 'Catalunya · FCF', web: 'https://www.fcf.cat' },
  { id: 'ffcv', nombre: 'Comunitat Valenciana · FFCV', web: 'https://www.ffcv.es' },
  { id: 'fexf', nombre: 'Extremadura · FEXF', web: 'https://www.fexfutbol.com' },
  { id: 'fgf', nombre: 'Galicia · FGF', web: 'https://www.futgal.es' },
  { id: 'frf', nombre: 'La Rioja · FRF', web: 'https://www.frfutbol.com' },
  { id: 'rffm', nombre: 'Madrid · RFFM', web: 'https://www.rffm.es' },
  { id: 'ffrm', nombre: 'Región de Murcia · FFRM', web: 'https://www.ffrm.es' },
  { id: 'fnf', nombre: 'Navarra · FNF', web: 'https://www.futnavarra.es' },
  { id: 'eff', nombre: 'País Vasco · EFF-FVF', web: 'https://www.eff-fvf.eus' },
  { id: 'ceuta', nombre: 'Ceuta', web: '' },
  { id: 'melilla', nombre: 'Melilla', web: '' },
]

// Enlace útil aunque no tengamos la web exacta: búsqueda del calendario.
export function enlaceBusqueda(fed, competicion = '', temporada = '') {
  const q = [(fed?.nombre || 'federación').replace(' · ', ' '), 'fútbol sala', competicion, temporada, 'calendario'].filter(Boolean).join(' ')
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`
}

export const TIPOS_EQUIPO = [
  { id: 'club', label: 'Equipo de club', ayuda: 'Liga semanal y entrenos fijos.' },
  { id: 'sel-provincial', label: 'Selección provincial / territorial', ayuda: 'Convocatorias y concentraciones; jugadores de varios clubes.' },
  { id: 'sel-autonomica', label: 'Selección autonómica', ayuda: 'Campeonato de España de selecciones autonómicas y concentraciones.' },
  { id: 'sel-nacional', label: 'Selección nacional', ayuda: 'Ventanas internacionales, torneos y concentraciones.' },
]
export const esSeleccion = (tipo) => String(tipo || '').startsWith('sel-')

// Federación que suele organizar cada tipo de equipo.
export function federacionPorDefecto(tipo, actual = '') {
  if (tipo === 'sel-nacional') return 'rfef'
  return actual
}

// Cómo aparece una selección en los calendarios: por su territorio
// («Galicia», «Comunitat Valenciana»…) o «España» si es la nacional.
export function aliasSeleccion(tipo, fed) {
  if (!esSeleccion(tipo)) return []
  if (tipo === 'sel-nacional') return ['España']
  const t = (fed?.nombre || '').split(' · ')[0]
  return t && !/rfef/i.test(t) ? [t] : []
}

// Concentraciones (rangos de fechas) → entrenamientos día a día.
export function entrenosConcentraciones(concentraciones = []) {
  const out = []
  concentraciones.forEach((c, n) => {
    if (!c.desde) return
    const fin = c.hasta && c.hasta >= c.desde ? c.hasta : c.desde
    const d = new Date(`${c.desde}T12:00:00`)
    for (let i = 0; i < 31; i++) {
      const iso = d.toISOString().slice(0, 10)
      if (iso > fin) break
      out.push({ id: `conc-${iso}-${n}`, date: iso, time: c.hora || '', label: `Concentración${c.lugar ? ` · ${c.lugar}` : ''}`, status: 'pendiente', sessionText: '', sessionFileId: null })
      d.setDate(d.getDate() + 1)
    }
  })
  return out
}

export const CATEGORIAS = [
  { id: 'senior', label: 'Sénior', duracion: 20, convocados: 14 },
  { id: 'juvenil', label: 'Juvenil', duracion: 20, convocados: 14 },
  { id: 'cadete', label: 'Cadete', duracion: 20, convocados: 12 },
  { id: 'infantil', label: 'Infantil', duracion: 20, convocados: 12 },
  { id: 'alevin', label: 'Alevín', duracion: 20, convocados: 12 },
  { id: 'benjamin', label: 'Benjamín', duracion: 20, convocados: 12 },
  { id: 'prebenjamin', label: 'Prebenjamín', duracion: 20, convocados: 12 },
  { id: 'femenino', label: 'Femenino', duracion: 20, convocados: 14 },
  { id: 'veteranos', label: 'Veteranos', duracion: 20, convocados: 14 },
  { id: 'sub15', label: 'Sub-15 (selección)', duracion: 20, convocados: 12, seleccion: true },
  { id: 'sub16', label: 'Sub-16 (selección)', duracion: 20, convocados: 12, seleccion: true },
  { id: 'sub17', label: 'Sub-17 (selección)', duracion: 20, convocados: 14, seleccion: true },
  { id: 'sub19', label: 'Sub-19 (selección)', duracion: 20, convocados: 14, seleccion: true },
  { id: 'sub21', label: 'Sub-21 (selección)', duracion: 20, convocados: 14, seleccion: true },
  { id: 'absoluta', label: 'Absoluta (selección)', duracion: 20, convocados: 14, seleccion: true },
  { id: 'femenina-sel', label: 'Femenina (selección)', duracion: 20, convocados: 14, seleccion: true },
]

export function temporadaActual(hoy = new Date()) {
  const y = hoy.getFullYear()
  const ini = hoy.getMonth() >= 6 ? y : y - 1
  return `${ini}-${String((ini + 1) % 100).padStart(2, '0')}`
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const VACIAS = new Set(['fs', 'f', 's', 'cd', 'club', 'futbol', 'sala', 'de', 'del', 'la', 'el', 'cf', 'ad', 'ud', 'sd', 'cdf', 'asociacion', 'deportiva', 'deportivo', 'sociedad', 'cultural', 'recreativo', 'escuela', 'escola', 'seleccion', 'selecao', 'sub', 'absoluta', 'territorial', 'autonomica', 'provincial', 'masculina', 'femenina'])
const clavesNombre = (s) => norm(s).split(' ').filter((w) => w.length > 2 && !VACIAS.has(w))

// ¿Es este nombre de equipo el nuestro? (por palabras significativas)
export function esNuestro(nombre, club, alias = []) {
  const n = ` ${norm(nombre)} `
  return [club, ...alias].filter(Boolean).some((c) => {
    const k = clavesNombre(c)
    if (!k.length) return false
    const hits = k.filter((w) => n.includes(` ${w} `)).length
    return hits >= Math.max(1, Math.ceil(k.length * 0.6))
  })
}

const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 }

function leerFecha(linea, temporada) {
  let m = linea.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/)
  if (m) {
    let y = Number(m[3])
    if (y < 100) y += 2000
    return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  }
  m = linea.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = norm(linea).match(/\b(\d{1,2}) (?:de )?(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-z]*\b/)
  if (m && temporada) {
    const mes = MESES[m[2]]
    const [a] = temporada.split('-').map(Number)
    const y = mes >= 7 ? a : a + 1
    return `${y}-${String(mes).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
  }
  return null
}

const limpiaEquipo = (s) => s.replace(/\b\d{1,2}[:.h]\d{2}\b/g, '').replace(/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g, '').replace(/^\s*(jornada|j\.?)\s*\d+\s*/i, '').replace(/\s{2,}/g, ' ').replace(/^[\s\-–|:]+|[\s\-–|:]+$/g, '').trim()

// Texto copiado de la web/PDF de la federación → partidos de nuestro equipo.
// Reconoce «Local - Visitante», «Local vs Visitante» o columnas separadas por
// tabulador / varios espacios; la fecha puede ir en la línea o antes
// («Jornada 3 · 03/10/2026»).
export function leerCalendarioTexto(texto, { club, alias = [], temporada = '' } = {}) {
  const partidos = []
  let fecha = null
  let jornada = null
  String(texto || '').split(/\r?\n/).forEach((bruta) => {
    const linea = bruta.trim()
    if (!linea) return
    const j = linea.match(/\bjornada\s*(\d{1,2})\b/i) || linea.match(/^j\.?\s*(\d{1,2})\b/i)
    if (j) jornada = Number(j[1])
    const f = leerFecha(linea, temporada)
    if (f) fecha = f
    const hora = (linea.match(/\b(\d{1,2})[:.h](\d{2})\b/) || [])
    let partes = null
    const sep = linea.match(/^(.*?\S)\s+(?:-|–|vs\.?|v\.?)\s+(\S.*)$/i)
    if (sep) partes = [sep[1], sep[2]]
    else {
      const cols = linea.split(/\t+|\s{3,}/).map((x) => x.trim()).filter(Boolean)
      const equipos = cols.filter((c) => /[a-záéíóúñ]{3,}/i.test(c) && !/^(jornada|fecha|hora|local|visitante|campo|resultado)$/i.test(c))
      if (equipos.length >= 2) partes = [equipos[0], equipos[1]]
    }
    if (!partes) return
    const local = limpiaEquipo(partes[0])
    const visitante = limpiaEquipo(partes[1].replace(/\s+\d+\s*-\s*\d+.*$/, ''))
    if (!local || !visitante || local.length < 3 || visitante.length < 3) return
    const nosLocal = esNuestro(local, club, alias)
    const nosVisit = esNuestro(visitante, club, alias)
    if (nosLocal === nosVisit) return
    partidos.push({ fecha, jornada, hora: hora[1] ? `${hora[1].padStart(2, '0')}:${hora[2]}` : '', rival: nosLocal ? visitante : local, isHome: nosLocal })
  })
  // quitar repetidos (misma fecha y rival)
  const vistos = new Set()
  return partidos.filter((p) => { const k = `${p.fecha}|${norm(p.rival)}`; if (vistos.has(k)) return false; vistos.add(k); return true })
}

// .ics (calendario exportado) → partidos de nuestro equipo.
export function leerCalendarioIcs(texto, opciones = {}) {
  const lineas = String(texto || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  const eventos = []
  let ev = null
  lineas.forEach((l) => {
    if (l === 'BEGIN:VEVENT') ev = {}
    else if (l === 'END:VEVENT') { if (ev) eventos.push(ev); ev = null } else if (ev) {
      const [k, ...v] = l.split(':')
      const clave = k.split(';')[0]
      ev[clave] = v.join(':').replace(/\\,/g, ',').replace(/\\n/g, ' ')
    }
  })
  const out = []
  eventos.forEach((e) => {
    const d = (e.DTSTART || '').match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/)
    if (!d) return
    const fecha = `${d[1]}-${d[2]}-${d[3]}`
    const r = leerCalendarioTexto(`${e.SUMMARY || ''}`, opciones)[0]
    if (r) out.push({ ...r, fecha, hora: d[4] ? `${d[4]}:${d[5]}` : r.hora })
  })
  return out
}

// Partidos leídos → rivales y partidos en el formato de Nexo.
export function aDatosNexo(partidos, { equipo = '', competicion = 'Liga', nombreCompeticion = '' } = {}) {
  const rivales = new Map()
  const slug = (s) => norm(s).replace(/ /g, '-').slice(0, 40) || `rival-${rivales.size + 1}`
  partidos.forEach((p) => { const id = slug(p.rival); if (!rivales.has(id)) rivales.set(id, { id, name: p.rival }) })
  const total = partidos.length
  const matches = partidos.filter((p) => p.fecha).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((p, i) => ({
    id: `cal-${p.fecha}-${slug(p.rival)}`, jornada: p.jornada || i + 1, date: p.fecha, time: p.hora || '', opponentId: slug(p.rival), isHome: p.isHome,
    competition: competicion, vuelta: competicion === 'Liga' ? ((p.jornada || i + 1) <= Math.ceil(total / 2) ? '1ª Vuelta' : '2ª Vuelta') : null, equipo,
    superficie: '', observaciones: nombreCompeticion, resultText: '', reportText: '', reportFileIds: [], npaMatchId: null, status: 'pendiente',
  }))
  return { opponents: [...rivales.values()], matches }
}

// «7 Juan Pérez Ala» o «Juan Pérez, Pívot» → jugadores.
const PUESTOS = { portero: 'Portero', cierre: 'Cierre', ala: 'Ala', pivot: 'Pívot', pivote: 'Pívot', 'ala-cierre': 'Ala-Cierre', 'ala-pivot': 'Ala-Pívot' }
export function leerPlantilla(texto) {
  return String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linea) => {
    let l = linea
    let clubProcedencia = ''
    const club = l.match(/\(([^)]+)\)\s*$/) || l.match(/\s[–|]\s*([^–|]+)$/) || l.match(/	([^	]+)$/)
    if (club) { clubProcedencia = club[1].trim(); l = l.slice(0, club.index).trim() }
    const m = l.match(/^(\d{1,2})[.\-)\s]+(.*)$/)
    const dorsal = m ? Number(m[1]) : ''
    let resto = (m ? m[2] : l).replace(/[;,]/g, ' ').replace(/\s+/g, ' ').trim()
    let posicion = 'Ala'
    const palabras = resto.split(' ')
    const ult = norm(palabras[palabras.length - 1]).replace(/ /g, '-')
    const pen = palabras.length > 2 ? norm(`${palabras[palabras.length - 2]}-${palabras[palabras.length - 1]}`) : ''
    if (PUESTOS[pen]) { posicion = PUESTOS[pen]; resto = palabras.slice(0, -2).join(' ') } else if (PUESTOS[ult]) { posicion = PUESTOS[ult]; resto = palabras.slice(0, -1).join(' ') }
    return resto ? { nombre: resto, dorsal, posicion, ...(clubProcedencia ? { clubProcedencia } : {}) } : null
  }).filter(Boolean)
}

// Fotos o escudos subidos de golpe → a quién corresponde cada uno, por el
// nombre del archivo («7.jpg», «07 Nombre Apellido.png», «rival-uno.png»).
// candidatos: [{ clave, nombre, dorsal? }]. Devuelve { [indiceArchivo]: clave }.
export function asignarImagenes(nombresArchivo, candidatos) {
  const out = {}
  const usados = new Set()
  nombresArchivo.forEach((archivo, i) => {
    const base = norm(String(archivo).replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '))
    const palabras = new Set(base.split(' '))
    const soloNumero = base.match(/^(\d{1,2})$/) || base.match(/^(\d{1,2}) /)
    let mejor = null
    let puntos = 0
    candidatos.forEach((c) => {
      if (usados.has(c.clave)) return
      const k = clavesNombre(c.nombre)
      const hits = k.filter((w) => palabras.has(w)).length
      let p = k.length && hits >= Math.max(1, Math.ceil(k.length * 0.6)) ? hits / k.length + hits : 0
      if (!p && soloNumero && c.dorsal !== '' && c.dorsal != null && Number(soloNumero[1]) === Number(c.dorsal)) p = 0.5
      if (p > puntos) { puntos = p; mejor = c.clave }
    })
    if (mejor != null) { out[i] = mejor; usados.add(mejor) }
  })
  return out
}
