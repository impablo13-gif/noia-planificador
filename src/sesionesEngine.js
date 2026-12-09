// Biblioteca de sesiones y control de contenidos. Lógica pura: recibe las
// sesiones registradas y devuelve el resumen por semanas, la última vez que
// se trabajó cada contenido y la carga sRPE (RPE medio × minutos; Foster et
// al., 2001). Sin React ni almacenamiento.

export const FASES_CARGA = [
  { id: 'recuperacion', label: 'Recuperación' },
  { id: 'estimulacion', label: 'Estimulación' },
  { id: 'optimizacion', label: 'Optimización' },
  { id: 'competitiva', label: 'Pre-partido / activación' },
  { id: 'pretemporada', label: 'Pretemporada' },
]

// Contenidos base (fases del juego + capacidades). Los principios propios
// del club se añaden como etiquetas libres en cada sesión.
export const CONTENIDOS_BASE = [
  { id: 'AP', label: 'Ataque posicional' },
  { id: 'DP', label: 'Defensa posicional' },
  { id: 'TO', label: 'Transición ofensiva' },
  { id: 'TD', label: 'Transición defensiva' },
  { id: 'ABP', label: 'ABP' },
  { id: '5x4', label: 'Superioridad / portero-jugador' },
  { id: 'POR', label: 'Porteros' },
  { id: 'TEC', label: 'Técnica' },
  { id: 'FIS', label: 'Físico / prevención' },
]

function lunes(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  const dow = (t.getUTCDay() + 6) % 7
  t.setUTCDate(t.getUTCDate() - dow)
  return t.toISOString().slice(0, 10)
}

function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

function diasEntre(a, b) {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000)
}

export function minutosSesion(s) {
  const bloques = (s.bloques || []).reduce((acc, b) => acc + (Number(b.minutos) || 0), 0)
  return Number(s.duracion) || bloques
}

// Minutos que una sesión dedica a cada contenido: los bloques con contenido
// propio cuentan lo suyo; si la sesión solo tiene contenidos generales, sus
// minutos se reparten a partes iguales entre ellos.
export function minutosPorContenido(s) {
  const out = {}
  const conBloque = (s.bloques || []).filter((b) => b.contenido && Number(b.minutos) > 0)
  if (conBloque.length > 0) {
    conBloque.forEach((b) => { out[b.contenido] = (out[b.contenido] || 0) + Number(b.minutos) })
    return out
  }
  const cont = s.contenidos || []
  const min = minutosSesion(s)
  if (cont.length === 0 || min === 0) return out
  cont.forEach((c) => { out[c] = (out[c] || 0) + min / cont.length })
  return out
}

// Resumen de las últimas `semanas` semanas (la actual incluida), de la más
// reciente a la más antigua. `rpePorFecha(fecha)` devuelve el RPE medio de
// ese día o null.
export function resumenSemanas(sesiones, hoyISO, semanas, rpePorFecha = () => null) {
  const inicio = lunes(hoyISO)
  const out = []
  for (let i = 0; i < semanas; i++) {
    const desde = sumarDias(inicio, -7 * i)
    const hasta = sumarDias(desde, 6)
    const ss = sesiones.filter((s) => s.fecha >= desde && s.fecha <= hasta)
    const contenidos = {}
    let carga = 0
    let cargaCompleta = true
    ss.forEach((s) => {
      Object.entries(minutosPorContenido(s)).forEach(([c, m]) => { contenidos[c] = (contenidos[c] || 0) + m })
      const rpe = rpePorFecha(s.fecha)
      if (rpe != null) carga += rpe * minutosSesion(s)
      else cargaCompleta = false
    })
    out.push({ desde, hasta, sesiones: ss.length, minutos: ss.reduce((a, s) => a + minutosSesion(s), 0), contenidos, carga: Math.round(carga), cargaCompleta: ss.length > 0 && cargaCompleta })
  }
  return out
}

// Última vez que se trabajó cada contenido (base + etiquetas propias) y
// cuántas semanas hace, para ver lo que lleva tiempo sin tocarse.
export function ultimaVezContenidos(sesiones, hoyISO, extra = []) {
  const ids = new Set([...CONTENIDOS_BASE.map((c) => c.id), ...extra])
  sesiones.forEach((s) => (s.contenidos || []).forEach((c) => ids.add(c)))
  return [...ids].map((id) => {
    const fechas = sesiones.filter((s) => Object.keys(minutosPorContenido(s)).includes(id) || (s.contenidos || []).includes(id)).map((s) => s.fecha).sort()
    const ultima = fechas[fechas.length - 1] || null
    return { id, label: CONTENIDOS_BASE.find((c) => c.id === id)?.label || id, ultima, dias: ultima ? diasEntre(ultima, hoyISO) : null, veces: fechas.length }
  }).sort((a, b) => (b.dias ?? 9999) - (a.dias ?? 9999))
}

export function filtrarSesiones(sesiones, texto, contenido) {
  const q = (texto || '').trim().toLowerCase()
  return sesiones
    .filter((s) => !contenido || (s.contenidos || []).includes(contenido) || (s.bloques || []).some((b) => b.contenido === contenido))
    .filter((s) => !q || [s.titulo, s.objetivo, s.observaciones, ...(s.bloques || []).map((b) => b.nombre)].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
}

// Fase de carga sugerida para un entreno según los días que faltan para el
// siguiente partido y los que han pasado desde el anterior (misma lógica que
// el prompt de mesociclos: la sesión más cercana al partido es de
// optimización; la primera tras el partido, de recuperación; las del medio,
// de estimulación). Sin partido cerca, pretemporada.
export function faseSugerida(diasAlPartido, diasDesdePartido) {
  if (diasAlPartido === 0) return 'competitiva'
  if (diasDesdePartido != null && diasDesdePartido <= 1) return 'recuperacion'
  if (diasAlPartido != null && diasAlPartido <= 2) return 'optimizacion'
  if (diasAlPartido == null || diasAlPartido > 8) return 'pretemporada'
  return 'estimulacion'
}

// Borradores de sesión para los entrenos de los próximos días que aún no
// tienen sesión. `entrenos`: [{ fecha }], `partidos`: fechas ISO ordenadas.
export function planSemana(entrenos, partidos, sesiones, foco = '') {
  const ocupadas = new Set(sesiones.map((s) => s.fecha))
  const diff = (a, b) => {
    const [y1, m1, d1] = a.split('-').map(Number)
    const [y2, m2, d2] = b.split('-').map(Number)
    return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
  }
  return entrenos
    .filter((e) => !ocupadas.has(e.fecha))
    .map((e) => {
      const prox = partidos.find((p) => p >= e.fecha)
      const prev = [...partidos].reverse().find((p) => p < e.fecha)
      const fase = faseSugerida(prox ? diff(e.fecha, prox) : null, prev ? diff(prev, e.fecha) : null)
      return { fecha: e.fecha, faseCarga: fase, objetivo: foco, titulo: '', estado: 'planificada', duracion: e.minutos || '', contenidos: [], etiquetas: [], bloques: [], observaciones: '' }
    })
}
