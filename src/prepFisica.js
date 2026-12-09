// Preparación física (fútbol sala): análisis y catálogos para el preparador
// físico (o el entrenador que lo hace todo). Todo son ayudas: orientan, no
// diagnostican. Ante dolor o lesión, valoración por un profesional sanitario.
// Sin cargas absolutas si no hay datos del jugador.
// Lógica pura: reutiliza evaluaciones.js (tests) en lugar de duplicarlo.
import { historialJugador } from './evaluaciones.js'

const dias = (a, b) => Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 864e5)
const sumarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10)

// ---------- Tests añadidos al catálogo de evaluaciones ----------
export const TESTS_PF = [
  { id: 'cmjIzq', nombre: 'Salto a una pierna (izquierda)', unidad: 'cm', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Asimetrías' },
  { id: 'cmjDer', nombre: 'Salto a una pierna (derecha)', unidad: 'cm', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Asimetrías' },
  { id: 'fcReposo', nombre: 'Frecuencia cardiaca en reposo', unidad: 'lpm', mejor: 'menor', naturaleza: 'medido', capacidad: 'Recuperación' },
  { id: 'ift3015', nombre: '30-15 IFT (velocidad final)', unidad: 'km/h', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Resistencia intermitente' },
  { id: 'altura', nombre: 'Altura', unidad: 'cm', mejor: 'neutro', naturaleza: 'medido', capacidad: 'Crecimiento' },
  { id: 'tareaControl', nombre: 'Tarea de control (rendimiento en una tarea fija)', unidad: 'puntos', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Rendimiento en pista' },
]

// Cambio que merece atención (aprox. el error típico de cada test).
const UMBRAL = { cmj: 0.08, cmjIzq: 0.1, cmjDer: 0.1, sprint10: 0.03, sprint20: 0.03, t505: 0.03, fcReposo: 0.1, yoyo: 0.1, ift3015: 0.04, tareaControl: 0.15 }

// #2 y #22: último registro frente a su referencia (media de sus 3 anteriores).
export function avisoTest(test, historial) {
  if (historial.length < 2 || test.mejor === 'neutro') return null
  const ultimo = historial[historial.length - 1]
  const ref = media(historial.slice(-4, -1).map((h) => h.valor))
  if (!ref) return null
  const cambio = (ultimo.valor - ref) / ref
  const peor = test.mejor === 'mayor' ? cambio < 0 : cambio > 0
  if (Math.abs(cambio) < (UMBRAL[test.id] ?? 0.05)) return { nivel: 'estable', cambioPct: r1(cambio * 100), ref: r1(ref), ultimo }
  return { nivel: peor ? 'baja' : 'mejora', cambioPct: r1(cambio * 100), ref: r1(ref), ultimo }
}

export function avisosTests(tests, sesiones, players) {
  const out = []
  players.forEach((p) => tests.forEach((t) => {
    const a = avisoTest(t, historialJugador(sesiones, t.id, p.id))
    if (a?.nivel === 'baja') out.push({ player: p, test: t, ...a, texto: `${p.nombre}: ${t.nombre} ${a.cambioPct > 0 ? '+' : ''}${a.cambioPct} % frente a su referencia (${a.ref} ${t.unidad}). Considera bajar la carga de hoy.` })
  }))
  return out
}

// #23: asimetría entre piernas.
export function asimetria(izq, der) {
  if (!(izq > 0) || !(der > 0)) return null
  const pct = (Math.abs(izq - der) / Math.max(izq, der)) * 100
  return { pct: r1(pct), debil: izq < der ? 'izquierda' : der < izq ? 'derecha' : null, nivel: pct >= 15 ? 'alta' : pct >= 10 ? 'vigilar' : 'normal' }
}

// #6: maduración (Moore et al., 2015: solo edad y altura). Error de ±1 año.
export function madurez({ fechaNacimiento, alturaCm, fecha, sexo = 'M' }) {
  if (!fechaNacimiento || !(alturaCm > 0)) return null
  const edad = dias(fechaNacimiento, fecha) / 365.25
  const offset = sexo === 'F' ? -7.709133 + 0.0042232 * (edad * alturaCm) : -7.999994 + 0.0036124 * (edad * alturaCm)
  const etapa = offset < -1 ? 'Antes del estirón (pre-PHV)' : offset <= 1 ? 'En pleno estirón (circa-PHV)' : 'Después del estirón (post-PHV)'
  const consejo = offset >= -1 && offset <= 1
    ? 'Fase sensible: vigila saltos y frenadas repetidas y molestias en rodilla y talón; prioriza técnica, coordinación y fuerza con autocargas.'
    : offset < -1 ? 'Prioriza coordinación, velocidad y técnica; fuerza con autocargas y juego.' : 'Puede progresar la fuerza con carga externa bien supervisada.'
  return { edad: r1(edad), offset: r1(offset), etapa, consejo, nota: 'Ecuación de Moore (2015): estimación con un error de ±1 año.' }
}

// #13: hidratación por pesaje antes y después.
export function hidratacion(pesoPre, pesoPost) {
  if (!(pesoPre > 0) || !(pesoPost > 0)) return null
  const perdida = ((pesoPre - pesoPost) / pesoPre) * 100
  return { perdidaPct: r1(perdida), litrosAReponer: r1((pesoPre - pesoPost) * 1.5), aviso: perdida >= 2 ? 'Pérdida del 2 % o más: reponer líquidos y revisar la hidratación durante el entreno.' : null }
}

// #9 y #11: minutos del último partido por jugador y qué le toca después.
export function cargaPartido(partido, players = []) {
  if (!partido) return []
  return (partido.players || []).map((pl) => {
    const seg = pl.seconds ?? pl.secondsPlayed ?? (pl.minutos != null ? pl.minutos * 60 : 0)
    const minutos = Math.round(seg / 60)
    const player = players.find((p) => (p.nombre || '').toLowerCase() === String(pl.name || '').toLowerCase()) || { nombre: pl.name }
    return { player, minutos, cargaEstimada: minutos * 8, grupo: minutos >= 25 ? 'recuperacion' : minutos >= 10 ? 'normal' : 'compensatorio' }
  }).sort((a, b) => b.minutos - a.minutos)
}

export const PROTOCOLOS_POST = {
  recuperacion: { titulo: 'Recuperación (25 minutos o más)', texto: 'MD+1: activación suave 15-20\', movilidad, rodillo, bici o piscina sin impacto. Sueño e hidratación. Sin alta intensidad hasta MD+2.' },
  normal: { titulo: 'Carga normal (10-25 minutos)', texto: 'MD+1 con el grupo y volumen reducido; normalidad desde MD+2.' },
  compensatorio: { titulo: 'Compensatorio (menos de 10 minutos)', texto: 'MD+1: 2-3 bloques de juego reducido intenso (3x3 o 4x4, 3-4\' con 2\' de pausa) o carrera intermitente, para no perder el estímulo de competición.' },
}

// #12: dos partidos en menos de 3 días (propio y con otro equipo del club).
export function dobleCompeticion({ matches = [], movs = [], players = [], hoy }) {
  const propios = matches.filter((m) => m.date >= sumarDias(hoy, -3) && m.date <= sumarDias(hoy, 7)).map((m) => m.date)
  return players.map((p) => {
    const otros = movs.filter((m) => m.playerId === p.id && m.tipo !== 'entreno' && m.fecha >= sumarDias(hoy, -3) && m.fecha <= sumarDias(hoy, 7)).map((m) => m.fecha)
    const choque = otros.find((f) => propios.some((d) => f !== d && Math.abs(dias(f, d)) <= 2))
    return choque ? { player: p, fecha: choque, texto: `${p.nombre} juega con otro equipo el ${choque} y con vosotros a menos de 3 días: reduce su volumen y prioriza la recuperación entre partidos.` } : null
  }).filter(Boolean)
}

// #7: bienestar que baja 3 registros seguidos (tendencia, no un valor suelto).
const puntuacion = (b) => {
  const vals = [b.sueno, b.fatiga != null ? 6 - b.fatiga : null, b.dolorMuscular != null ? 6 - b.dolorMuscular : null, b.estres != null ? 6 - b.estres : null].filter((x) => x != null)
  return vals.length ? media(vals) : null
}
export function tendenciasBienestar(bienestar = [], players = [], hoy) {
  return players.map((p) => {
    const serie = bienestar.filter((b) => b.playerId === p.id && b.fecha <= hoy && b.fecha >= sumarDias(hoy, -10)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((b) => ({ fecha: b.fecha, v: puntuacion(b) })).filter((x) => x.v != null)
    if (serie.length < 3) return null
    const [a, b, c] = serie.slice(-3)
    return b.v < a.v && c.v < b.v ? { player: p, texto: `${p.nombre}: su bienestar baja tres registros seguidos (${r1(a.v)} → ${r1(c.v)} sobre 5). Pregúntale antes del entreno.` } : null
  }).filter(Boolean)
}

// #14: molestias repetidas en la misma zona (60 días).
export const ZONAS_CUERPO = ['Tobillo', 'Rodilla', 'Aductor', 'Isquiotibial', 'Cuádriceps', 'Gemelo/sóleo', 'Cadera', 'Lumbar', 'Pie', 'Hombro', 'Otra']
export function molestiasRecurrentes({ bienestar = [], injuries = [], players = [], hoy, ventana = 60 }) {
  const desde = sumarDias(hoy, -ventana)
  const out = []
  players.forEach((p) => {
    const cuenta = {}
    bienestar.filter((b) => b.playerId === p.id && b.fecha >= desde && b.dolorZona).forEach((b) => { cuenta[b.dolorZona] = (cuenta[b.dolorZona] || 0) + 1 })
    injuries.filter((l) => l.playerId === p.id && (l.fechaLesion || l.fechaInicio || '') >= desde && (l.zona || l.localizacion)).forEach((l) => { const z = l.zona || l.localizacion; cuenta[z] = (cuenta[z] || 0) + 1 })
    Object.entries(cuenta).filter(([, n]) => n >= 3).forEach(([zona, n]) => out.push({ player: p, zona, veces: n, texto: `${p.nombre}: ${n} molestias en ${zona.toLowerCase()} en ${ventana} días. Antes de que sea lesión: valoración del fisio y prevención específica.` }))
  })
  return out
}

// #18: parones largos y vueltas.
export function periodosRiesgo(fechasActividad = [], hoy) {
  const f = [...new Set(fechasActividad)].sort()
  const out = []
  for (let i = 1; i < f.length; i++) {
    const hueco = dias(f[i - 1], f[i])
    if (hueco >= 10 && f[i] >= sumarDias(hoy, -14) && f[i] <= sumarDias(hoy, 30)) out.push({ desde: f[i - 1], vuelta: f[i], dias: hueco, texto: `Parón de ${hueco} días (${f[i - 1]} → ${f[i]}): en las dos primeras semanas de vuelta, sube la carga poco a poco (60-70 % → 85 % → 100 %).` })
  }
  return out
}

// #3 y #26: carga objetivo por día del microciclo frente a la sesión planificada.
export const OBJETIVO_MD = {
  'MD+1': { nivel: 1, texto: 'Recuperación / compensatorio' },
  'MD-4': { nivel: 2, texto: 'Carga media: fuerza y espacios reducidos' },
  'MD-3': { nivel: 3, texto: 'Carga alta: volumen y espacios de partido' },
  'MD-2': { nivel: 2, texto: 'Carga media: velocidad y táctica' },
  'MD-1': { nivel: 1, texto: 'Carga baja: activación, ABP y velocidad corta' },
}
const NIVEL_FISICO = { baja: 1, media: 2, alta: 3 }
export function cargaSesionEstimada(bloques = [], analisisPorTarea = new Map()) {
  let suma = 0
  let minutos = 0
  bloques.forEach((b) => {
    const a = analisisPorTarea.get(b.tareaId)
    const min = Number(b.minutos) || a?.extraccion?.duracionMin || 10
    suma += min * (NIVEL_FISICO[a?.fisico?.nivel] || 2)
    minutos += min
  })
  if (!minutos) return null
  const m = suma / minutos
  return { minutos, nivel: m >= 2.4 ? 3 : m >= 1.6 ? 2 : 1, indice: Math.round(suma) }
}
export function compararConObjetivo(md, estimada) {
  const obj = OBJETIVO_MD[md]
  if (!obj || !estimada) return null
  const dif = estimada.nivel - obj.nivel
  return { objetivo: obj, estimada, dif, texto: dif === 0 ? `Encaja con el objetivo del ${md} (${obj.texto.toLowerCase()}).` : dif > 0 ? `Más exigente de lo previsto para un ${md} (${obj.texto.toLowerCase()}): quita volumen o elige tareas de menos exigencia física.` : `Menos exigente de lo previsto para un ${md}: puedes añadir una tarea de espacio reducido o de transición.` }
}

export function densidadTarea(extraccion, pausaMin = null) {
  const e = extraccion || {}
  const m2 = e.espacio && e.jugadores ? Math.round((e.espacio.largo * e.espacio.ancho) / e.jugadores) : null
  const trabajo = e.series ? e.series.min : e.duracionMin
  return { m2PorJugador: m2, relacion: trabajo && pausaMin ? `${trabajo}:${pausaMin}` : null, comparado: m2 == null ? null : m2 < 35 ? 'mucho más denso que el partido (≈ 80 m²)' : m2 < 65 ? 'más denso que el partido' : 'parecido al partido' }
}

// #1: CSV de GPS o pulsómetro (columnas libres: jugador, fecha y métricas).
const fechaCsv = (f) => {
  if (/^\d{4}-\d{2}-\d{2}/.test(f)) return f.slice(0, 10)
  const m = f.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (!m) return ''
  const y = m[3].length === 2 ? `20${m[3]}` : m[3]
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
}
export function leerCsvCarga(texto) {
  const lineas = String(texto || '').split(/\r?\n/).filter((l) => l.trim())
  if (lineas.length < 2) return []
  const sep = lineas[0].includes(';') ? ';' : ','
  const cab = lineas[0].split(sep).map((c) => c.trim().toLowerCase())
  const idx = (...nombres) => cab.findIndex((c) => nombres.some((n) => c.includes(n)))
  const iNombre = idx('jugador', 'player', 'nombre', 'name', 'athlete')
  const iFecha = idx('fecha', 'date', 'dia')
  return lineas.slice(1).map((l) => {
    const c = l.split(sep).map((x) => x.trim())
    const metricas = {}
    cab.forEach((h, i) => { const v = Number(String(c[i] ?? '').replace(',', '.')); if (i !== iNombre && i !== iFecha && c[i] !== '' && Number.isFinite(v)) metricas[h] = v })
    return { nombre: c[iNombre] || '', fecha: fechaCsv(c[iFecha] || ''), metricas }
  }).filter((r) => r.nombre && r.fecha)
}

// #15: carga fuera del club (minutos × intensidad 1-10).
export function cargaExternaSemana(actividades = [], { desde, hasta }) {
  return actividades.filter((a) => a.fecha >= desde && a.fecha <= hasta).reduce((s, a) => s + (Number(a.minutos) || 0) * (Number(a.intensidad) || 5), 0)
}

// #20: misma semana de la temporada pasada.
export function comparativaTemporada(actual, anterior) {
  if (actual == null || !anterior) return null
  const pct = Math.round(((actual - anterior) / anterior) * 100)
  return { actual, anterior, pct, texto: `Esta semana llevas un ${Math.abs(pct)} % ${pct >= 0 ? 'más' : 'menos'} de carga que la misma semana de la temporada pasada.` }
}

// #28 (opcional y privado): fase estimada del ciclo menstrual.
export function faseCiclo(inicio, hoy, duracion = 28) {
  if (!inicio) return null
  const d = (((dias(inicio, hoy) % duracion) + duracion) % duracion) + 1
  const fase = d <= 5 ? 'Menstrual' : d <= 13 ? 'Folicular' : d <= 15 ? 'Ovulatoria' : 'Lútea'
  return { dia: d, fase, nota: 'Orientativo. Lo importante es cómo se encuentra la jugadora: pregúntale y ajusta según sus síntomas.' }
}

// #5: readaptación por fases con criterios de alta.
export const FASES_READAPTACION = [
  { id: 'f1', nombre: '1. Control del dolor y movilidad', criterios: ['Sin dolor en reposo', 'Movilidad completa o casi completa', 'Marcha normal'] },
  { id: 'f2', nombre: '2. Fuerza y carrera lineal', criterios: ['Fuerza del lado lesionado ≥ 80 % del sano', 'Carrera continua 15-20\' sin dolor', 'Salto con dos piernas sin dolor'] },
  { id: 'f3', nombre: '3. Cambios de dirección y técnica', criterios: ['Fuerza ≥ 90 % del lado sano', 'Sprint ≥ 95 % de su referencia', 'Cambios de dirección y frenadas sin dolor', 'Técnica con balón sin limitación'] },
  { id: 'f4', nombre: '4. Vuelta al grupo', criterios: ['Tareas con oposición y contacto sin dolor', 'Una semana completa con el grupo', 'Confianza del jugador (pregúntale)', 'Visto bueno del fisio o del médico'] },
]
export function estadoReadaptacion(marcados = {}) {
  const fase = FASES_READAPTACION.find((f) => !f.criterios.every((c) => marcados[`${f.id}:${c}`])) || null
  const hechos = FASES_READAPTACION.reduce((s, f) => s + f.criterios.filter((c) => marcados[`${f.id}:${c}`]).length, 0)
  const total = FASES_READAPTACION.reduce((s, f) => s + f.criterios.length, 0)
  return { faseActual: fase, alta: !fase, progresoPct: Math.round((hechos / total) * 100) }
}

// #8: informe para el fisio o el médico (28 días antes de la lesión).
export function informeMedico({ player, lesion, bienestar = [], sesiones = [], partidos = [] }) {
  const fin = lesion?.fechaLesion || lesion?.fechaInicio
  if (!fin) return ''
  const desde = sumarDias(fin, -28)
  const b = bienestar.filter((x) => x.playerId === player.id && x.fecha >= desde && x.fecha <= fin)
  const rpe = b.filter((x) => x.rpe != null)
  const val = (k) => r1(media(b.filter((x) => x[k] != null).map((x) => x[k])))
  return [
    `Informe de carga y bienestar · ${player.nombre}`,
    `Lesión: ${lesion.tipo || lesion.diagnostico || 'sin especificar'}${lesion.zona ? ` (${lesion.zona})` : ''} · ${fin}`,
    `Periodo: ${desde} a ${fin} (28 días)`,
    `Sesiones del equipo: ${sesiones.filter((s) => s.fecha >= desde && s.fecha <= fin).length} · Partidos: ${partidos.filter((m) => m.date >= desde && m.date <= fin).length}`,
    `RPE medio: ${rpe.length ? r1(media(rpe.map((x) => x.rpe))) : 'sin datos'} (${rpe.length} registros)`,
    `Sueño medio: ${val('sueno') ?? 'sin datos'} / 5 · Fatiga media: ${val('fatiga') ?? 'sin datos'} / 5`,
    `Molestias anotadas: ${b.filter((x) => x.dolorZona).map((x) => `${x.fecha} ${x.dolorZona}`).join('; ') || 'ninguna'}`,
    'Datos orientativos registrados por el cuerpo técnico; no sustituyen la valoración clínica.',
  ].join('\n')
}

// #19: informe trimestral.
export function informeTrimestral({ players = [], tests = [], evalSesiones = [], bienestar = [], injuries = [], desde, hasta }) {
  const lesiones = injuries.filter((l) => (l.fechaLesion || l.fechaInicio || '') >= desde && (l.fechaLesion || l.fechaInicio || '') <= hasta)
  const rpe = bienestar.filter((b) => b.fecha >= desde && b.fecha <= hasta && b.rpe != null)
  const cambios = []
  tests.forEach((t) => players.forEach((p) => {
    const h = historialJugador(evalSesiones, t.id, p.id).filter((x) => x.fecha <= hasta)
    const dentro = h.filter((x) => x.fecha >= desde)
    if (dentro.length && h.length > dentro.length) {
      const antes = h[h.length - dentro.length - 1].valor
      const ahora = dentro[dentro.length - 1].valor
      const cambio = antes ? ((ahora - antes) / antes) * 100 : 0
      if (Math.abs(cambio) >= 3) cambios.push(`${p.nombre} · ${t.nombre}: ${antes} → ${ahora} ${t.unidad} (${cambio > 0 ? '+' : ''}${r1(cambio)} %)`)
    }
  }))
  return [
    `Informe de preparación física · ${desde} a ${hasta}`,
    `Plantilla: ${players.length} · Lesiones nuevas: ${lesiones.length}${lesiones.length ? ` (${lesiones.map((l) => l.zona || l.tipo || '—').join(', ')})` : ''}`,
    `RPE medio: ${rpe.length ? r1(media(rpe.map((x) => x.rpe))) : 'sin datos'} (${rpe.length} registros)`,
    'Cambios relevantes en los tests (3 % o más):',
    ...(cambios.length ? cambios.map((c) => `- ${c}`) : ['- Sin tests repetidos en el periodo.']),
  ].join('\n')
}

// #30: material que piden las tareas frente al inventario.
export function materialSesion(analisisTareas = [], inventario = []) {
  const pedido = [...new Set(analisisTareas.flatMap((a) => a?.extraccion?.material || []))]
  const tengo = inventario.map((i) => String(i.nombre || '').toLowerCase())
  return pedido.map((m) => ({ material: m, enInventario: tengo.some((t) => t.includes(m.replace(/s$/, ''))) }))
}

// #17: suplentes que llevan mucho rato sin entrar.
export function activarSuplentes({ banco = [], salida = {}, reloj = 0, umbralSeg = 480 }) {
  return banco.filter((id) => salida[id] != null && reloj - salida[id] >= umbralSeg).map((id) => ({ id, minutos: Math.floor((reloj - salida[id]) / 60) }))
}

// ---------- Catálogos ----------
export const CALENTAMIENTOS_MD = {
  'MD-4': ['Movilidad dinámica 5\'', 'Activación de glúteo y core 4\'', 'Rondo 4x2 dinámico 5\'', 'Frenadas y cambios de dirección progresivos 3\''],
  'MD-3': ['Movilidad 4\'', 'Técnica de carrera y aceleraciones de 10 m (4-6) 5\'', 'Rondo con transición 6\'', 'Juego reducido 3x3 de activación 4\''],
  'MD-2': ['Movilidad 4\'', 'Coordinación y frecuencia (escalera o picas) 4\'', 'Pase y control en movimiento 5\'', 'Sprints de 5-10 m con reacción 3\''],
  'MD-1': ['Movilidad 5\'', 'Rondo 4x1 a uno o dos toques 5\'', 'Velocidad de reacción corta 3\'', 'Ensayo de las ABP del partido 5\''],
  MD: ['Movilidad y activación 6\'', 'Pase en parejas y rondo 5\'', 'Aceleraciones de 5-10 m (3-4) 3\'', 'Tiros y activación de porteros 4\''],
  'MD+1': ['Bici o carrera suave 8\'', 'Movilidad 6\'', 'Rondo lúdico sin presión 5\''],
}

export const RUTINAS_PREVENCION = [
  { id: 'aductor', nombre: 'Aductores (Copenhague)', zona: 'Aductor', ejercicios: ['Copenhague corto (rodilla apoyada) 2x6-8 por lado', 'Aducción isométrica con balón 3x20"', 'Desplazamiento lateral con goma 2x10 m'], frecuencia: '2-3 veces por semana' },
  { id: 'isquio', nombre: 'Isquiotibiales (nórdico)', zona: 'Isquiotibial', ejercicios: ['Curl nórdico 2-3x4-6 bajando lento', 'Puente de glúteo a una pierna 2x10', 'Peso muerto a una pierna con autocarga 2x8'], frecuencia: '1-2 veces por semana, lejos del partido' },
  { id: 'tobillo', nombre: 'Tobillo (propiocepción)', zona: 'Tobillo', ejercicios: ['Equilibrio a una pierna con ojos cerrados 3x30"', 'Saltos laterales con aterrizaje estable 2x8', 'Elevación de talón a una pierna 3x12'], frecuencia: '3 veces por semana (en el calentamiento)' },
  { id: 'rodilla', nombre: 'Rodilla (control del valgo)', zona: 'Rodilla', ejercicios: ['Sentadilla a una pierna a cajón 2x8', 'Aterrizajes de salto con rodillas alineadas 2x6', 'Monster walk con goma 2x10 m'], frecuencia: '2 veces por semana' },
  { id: 'core', nombre: 'Core y lumbar', zona: 'Lumbar', ejercicios: ['Plancha frontal 3x30"', 'Plancha lateral 2x25" por lado', 'Dead bug 2x10', 'Pallof press con goma 2x10'], frecuencia: '3 veces por semana' },
  { id: 'gemelo', nombre: 'Gemelo y sóleo', zona: 'Gemelo/sóleo', ejercicios: ['Elevación de talón con rodilla extendida 3x12', 'Elevación de talón con rodilla flexionada 3x12', 'Saltitos de tobillo 2x20'], frecuencia: '2-3 veces por semana' },
]

export const EJERCICIOS_GIMNASIO = [
  { id: 'sentadilla', nombre: 'Sentadilla trasera o goblet', patron: 'Dominante de rodilla', musculos: 'Cuádriceps, glúteo', objetivos: ['fuerza', 'fuerza-maxima'], material: ['barra', 'mancuerna', 'kettlebell'], ejecucion: 'Pies a la anchura de los hombros; bajar con la espalda neutra y las rodillas en la línea del pie.', errores: 'Rodillas hacia dentro; talones que se levantan.', progresion: 'Más carga o bajada en 3".', regresion: 'Sentadilla a cajón o sin carga.' },
  { id: 'bulgara', nombre: 'Sentadilla búlgara', patron: 'Unilateral de rodilla', musculos: 'Cuádriceps, glúteo, aductores', objetivos: ['fuerza', 'unilateral', 'prevencion'], material: ['banco', 'mancuerna', 'ninguno'], ejecucion: 'Pie trasero en el banco; bajar en vertical con la rodilla delantera estable.', errores: 'Paso demasiado corto; pérdida de equilibrio.', progresion: 'Con mancuernas o chaleco.', regresion: 'Zancada estática sin banco.' },
  { id: 'rumano', nombre: 'Peso muerto rumano', patron: 'Dominante de cadera', musculos: 'Isquiotibiales, glúteo', objetivos: ['fuerza', 'prevencion'], material: ['barra', 'mancuerna', 'kettlebell'], ejecucion: 'Bisagra de cadera con las rodillas semiflexionadas y la espalda neutra.', errores: 'Redondear la espalda; flexionar mucho las rodillas.', progresion: 'A una pierna.', regresion: 'Con palo o goma.' },
  { id: 'hipthrust', nombre: 'Hip thrust', patron: 'Extensión de cadera', musculos: 'Glúteo', objetivos: ['fuerza', 'potencia'], material: ['banco', 'barra', 'ninguno'], ejecucion: 'Espalda apoyada en el banco; subir la cadera hasta alinear tronco y muslo.', errores: 'Arquear la zona lumbar.', progresion: 'A una pierna o con carga.', regresion: 'Puente de glúteo en el suelo.' },
  { id: 'nordico', nombre: 'Curl nórdico', patron: 'Excéntrico de isquiotibiales', musculos: 'Isquiotibiales', objetivos: ['prevencion', 'fuerza'], material: ['ninguno'], ejecucion: 'De rodillas con los tobillos sujetos; bajar el tronco lo más lento posible.', errores: 'Doblar la cadera; caer sin control.', progresion: 'Más lento o más recorrido.', regresion: 'Recorrido parcial o con goma de ayuda.' },
  { id: 'copenhague', nombre: 'Copenhague', patron: 'Aducción', musculos: 'Aductores', objetivos: ['prevencion', 'unilateral'], material: ['banco', 'ninguno'], ejecucion: 'Plancha lateral con la pierna de arriba apoyada en un banco.', errores: 'Dejar caer la cadera.', progresion: 'Apoyo en el tobillo (palanca larga).', regresion: 'Apoyo en la rodilla.' },
  { id: 'cmj', nombre: 'Saltos con contramovimiento', patron: 'Salto vertical', musculos: 'Extensores de cadera, rodilla y tobillo', objetivos: ['potencia'], material: ['ninguno'], ejecucion: 'Bajada rápida y salto máximo; aterrizaje suave y estable.', errores: 'Aterrizar con las rodillas hacia dentro.', progresion: 'Salto a cajón o chaleco ligero.', regresion: 'Saltos submáximos.' },
  { id: 'patinador', nombre: 'Saltos laterales (patinador)', patron: 'Salto lateral', musculos: 'Glúteo medio, aductores', objetivos: ['potencia', 'unilateral'], material: ['ninguno'], ejecucion: 'Salto lateral a una pierna y frenada estable de 1".', errores: 'Rodilla hacia dentro en la frenada.', progresion: 'Encadenar sin pausa.', regresion: 'Apoyando los dos pies.' },
  { id: 'remo', nombre: 'Remo con mancuerna o goma', patron: 'Tracción horizontal', musculos: 'Dorsal, romboides', objetivos: ['fuerza', 'tren-superior'], material: ['mancuerna', 'goma'], ejecucion: 'Espalda estable; llevar el codo atrás.', errores: 'Girar el tronco.', progresion: 'Más carga o pausa arriba.', regresion: 'Goma ligera.' },
  { id: 'flexiones', nombre: 'Flexiones', patron: 'Empuje horizontal', musculos: 'Pectoral, tríceps', objetivos: ['fuerza', 'tren-superior'], material: ['ninguno'], ejecucion: 'Cuerpo en bloque; bajar hasta casi tocar el suelo.', errores: 'Cadera que cae.', progresion: 'Pies elevados o lastre.', regresion: 'Rodillas apoyadas.' },
  { id: 'pallof', nombre: 'Pallof press', patron: 'Antirrotación', musculos: 'Core', objetivos: ['core', 'prevencion'], material: ['goma', 'polea'], ejecucion: 'Empujar la goma al frente sin girar el tronco.', errores: 'Rotar la cadera.', progresion: 'Más tensión o de rodillas.', regresion: 'Menos tensión.' },
  { id: 'plancha', nombre: 'Plancha lateral', patron: 'Estabilidad lateral', musculos: 'Oblicuos, glúteo medio', objetivos: ['core', 'prevencion'], material: ['ninguno'], ejecucion: 'Cuerpo alineado sobre antebrazo y pie.', errores: 'Cadera caída.', progresion: 'Elevar la pierna de arriba.', regresion: 'Rodillas apoyadas.' },
  { id: 'talon', nombre: 'Elevación de talón a una pierna', patron: 'Flexión plantar', musculos: 'Gemelo, sóleo', objetivos: ['prevencion', 'fuerza'], material: ['ninguno', 'mancuerna'], ejecucion: 'Subir y bajar lento en un escalón.', errores: 'Rebotar.', progresion: 'Con mancuerna.', regresion: 'A dos piernas.' },
  { id: 'movilidad', nombre: 'Movilidad de cadera y tobillo', patron: 'Movilidad', musculos: 'Cadera, tobillo', objetivos: ['recuperacion'], material: ['ninguno'], ejecucion: '90/90 de cadera; rodilla a la pared para el tobillo.', errores: 'Forzar con dolor.', progresion: 'Más recorrido.', regresion: 'Menos recorrido.' },
]

export const OBJETIVOS_GIMNASIO = [
  { id: 'fuerza', label: 'Fuerza general', series: '3', reps: '6-8', rir: '2-3', descanso: "2'" },
  { id: 'fuerza-maxima', label: 'Fuerza máxima', series: '4', reps: '3-5', rir: '2', descanso: "3'" },
  { id: 'potencia', label: 'Potencia / fuerza explosiva', series: '3-4', reps: '3-5 a máxima velocidad', rir: '3-4', descanso: "2'-3'" },
  { id: 'unilateral', label: 'Fuerza unilateral', series: '3', reps: '6-8 por lado', rir: '2-3', descanso: '90"' },
  { id: 'prevencion', label: 'Prevención de lesiones', series: '2-3', reps: '6-10', rir: '3', descanso: '60-90"' },
  { id: 'core', label: 'Core y estabilidad', series: '2-3', reps: '20-30" u 8-10', rir: '—', descanso: '45-60"' },
  { id: 'tren-superior', label: 'Tren superior', series: '3', reps: '8-10', rir: '2-3', descanso: '90"' },
  { id: 'recuperacion', label: 'Recuperación y movilidad', series: '1-2', reps: '6-8 suaves', rir: '—', descanso: 'libre' },
]

const MD_AJUSTE = { 'MD-4': 1, 'MD-3': 1, 'MD-2': 0.8, 'MD-1': 0.5, 'MD+1': 0.5, MD: 0 }

// Gimnasio (prompt maestro 10.5): intensidad por RIR (repeticiones en
// reserva), nunca kilos fijos si no hay datos del jugador.
export function sesionGimnasio({ objetivo = 'fuerza', md = 'MD-4', duracionMin = 40, material = ['ninguno'], limitaciones = [] }) {
  const obj = OBJETIVOS_GIMNASIO.find((o) => o.id === objetivo) || OBJETIVOS_GIMNASIO[0]
  const ajuste = MD_AJUSTE[md] ?? 1
  if (ajuste === 0) return { objetivo: obj, md, ejercicios: [], avisos: ['Día de partido: sin gimnasio, solo la activación del calentamiento.'] }
  const disponible = (e) => e.material.some((m) => m === 'ninguno' || material.includes(m))
  const evita = (e) => !limitaciones.some((l) => e.musculos.toLowerCase().includes(String(l).toLowerCase()))
  const n = Math.max(3, Math.min(7, Math.round(duracionMin / 7)))
  const principales = EJERCICIOS_GIMNASIO.filter((e) => e.objetivos.includes(objetivo) && disponible(e) && evita(e))
  const complemento = EJERCICIOS_GIMNASIO.filter((e) => !principales.includes(e) && e.objetivos.some((o) => ['core', 'prevencion'].includes(o)) && disponible(e) && evita(e))
  const series = ajuste < 1 ? String(Math.max(1, Math.round(parseInt(obj.series, 10) * ajuste))) : obj.series
  const avisos = []
  if (ajuste < 1) avisos.push(`${md}: volumen reducido (${Math.round(ajuste * 100)} %) para llegar fresco; evita el fallo y los excéntricos intensos.`)
  if (limitaciones.length) avisos.push(`Se evitan ejercicios que carguen: ${limitaciones.join(', ')}. Ante dolor, valoración del fisio.`)
  avisos.push('Intensidad por RIR (repeticiones que te quedan antes del fallo): sin kilos fijos hasta tener datos del jugador.')
  return {
    objetivo: obj,
    md,
    ejercicios: [...principales, ...complemento].slice(0, n).map((e) => ({ ...e, series, reps: obj.reps, rir: obj.rir, descanso: obj.descanso, porque: e.objetivos.includes(objetivo) ? `Trabaja ${obj.label.toLowerCase()} con el patrón ${e.patron.toLowerCase()}.` : `Complemento de ${e.objetivos.includes('core') ? 'core' : 'prevención'} (${e.patron.toLowerCase()}).` })),
    avisos,
  }
}

export const PERFIL_PUESTO = {
  Cierre: 'Muchos desplazamientos defensivos y duelos de frente; frenadas y cambios de dirección constantes. Tests clave: 505, CMJ, sprint 10 m. Prevención: aductores y tobillo.',
  Ala: 'Los que más distancia y esfuerzos de alta intensidad acumulan (repliegues y llegadas). Tests clave: 30-15 IFT o Yo-Yo, sprint 20 m. Prevención: isquiotibiales.',
  Pívot: 'Juego de espaldas con contacto, protección y giros; esfuerzos cortos y explosivos. Tests clave: CMJ, sprint 10 m, fuerza de tren superior. Prevención: lumbar y aductores.',
  Portero: 'Saltos, caídas, desplazamientos laterales y reacción; esfuerzos muy cortos y repetidos. Tests clave: salto lateral, reacción, CMJ. Prevención: hombro, cadera y muñeca.',
}

export const PF_PORTERO = [
  'Desplazamientos laterales cortos con frenada y posición de base (3x6 por lado).',
  'Saltos laterales y caídas controladas sobre colchoneta (técnica de caída).',
  'Reacción a estímulos visuales (luces o colores) con desplazamiento de 2-3 m.',
  'Fuerza de hombro y muñeca (rotadores con goma 2x12) para paradas y saques.',
  'Movilidad de cadera para las paradas abajo (90/90, cosaco).',
]

export const NUTRICION = [
  { cuando: '3-4 h antes del partido', texto: 'Comida rica en hidratos (pasta, arroz, pan), con algo de proteína y poca grasa; nada nuevo el día del partido.' },
  { cuando: '1 h antes', texto: 'Algo ligero si hay hambre (fruta, yogur) y agua a sorbos.' },
  { cuando: 'Durante', texto: 'Agua en cada pausa; con calor o en sesiones largas, bebida con sales.' },
  { cuando: 'Después (primera hora)', texto: 'Hidratos y proteína (bocadillo, leche con cacao, yogur con fruta) y reponer líquidos.' },
  { cuando: 'Cada día', texto: 'Desayunar, cinco raciones de fruta y verdura y dormir 8-9 h (más en juveniles).' },
]

export const PILDORAS = [
  'Dormir 8-9 horas es el mejor recuperador que existe: deja el móvil 30 minutos antes de dormir.',
  'Bebe agua todo el día, no solo en el entreno: la orina clara es buena señal.',
  'Calienta siempre aunque llegues tarde: los diez primeros minutos son los de más riesgo.',
  'Si una molestia te dura más de dos días, díselo al cuerpo técnico antes de que sea lesión.',
  'Después del partido, come hidratos y proteína en la primera hora: recuperas antes.',
  'Haz la rutina de prevención aunque no te duela nada: sirve precisamente para eso.',
]
export const pildoraDeLaSemana = (fecha) => PILDORAS[Math.abs(Math.floor(dias('2026-01-05', fecha) / 7)) % PILDORAS.length]
