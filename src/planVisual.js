// Microciclo y mesociclo visuales (para ver, imprimir y exportar a PDF).
// Se construyen con lo que ya hay en Nexo: entrenos del calendario (con su
// hora), sesiones planificadas y partidos. Lógica pura.

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const sumarDias = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
export const lunesDe = (iso) => { const d = new Date(`${iso}T12:00:00`); return sumarDias(iso, -((d.getDay() + 6) % 7)) }
const corta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export const TIPOS = {
  tactica: { corto: 'Tác-tec', label: 'Técnico-táctica', icono: '⚽', clase: 'tactica' },
  fuerza: { corto: 'Fuerza', label: 'Fuerza', icono: '💪', clase: 'fuerza' },
  abp: { corto: 'ABP', label: 'ABP', icono: '🎯', clase: 'abp' },
  recuperacion: { corto: 'Recup.', label: 'Recuperación', icono: '🧘', clase: 'recuperacion' },
  psico: { corto: 'Psico', label: 'Psicólogo', icono: '🧠', clase: 'psico' },
  video: { corto: 'Vídeo', label: 'Vídeo', icono: '🎥', clase: 'video' },
  partido: { corto: 'Partido', label: 'Partido', icono: '🏆', clase: 'partido' },
  descanso: { corto: 'Libre', label: 'Descanso', icono: '😴', clase: 'descanso' },
}

// Tipos de una sesión a partir de lo escrito en ella.
export function tiposDeSesion(s) {
  const t = norm([s?.titulo, s?.objetivo, s?.faseCarga, ...(s?.contenidos || []), ...(s?.bloques || []).map((b) => `${b.nombre} ${b.contenido}`)].filter(Boolean).join(' '))
  const out = []
  if (/fuerza|gimnasio|gym|pesas/.test(t)) out.push('fuerza')
  if (/psicolog|psico|mental/.test(t)) out.push('psico')
  if (/video|visionado/.test(t)) out.push('video')
  if (/recuperacion|regenerat|compensatorio|descarga/.test(t)) out.push('recuperacion')
  if (/\babp\b|estrategia|corner|saque de banda/.test(t) && !out.length) out.push('abp')
  if (!out.length || /tac|tec|tactic|tecnic|juego|presion|ataque|defensa|transicion/.test(t)) out.unshift('tactica')
  return [...new Set(out)]
}

const turno = (hora) => (hora && Number(String(hora).slice(0, 2)) < 14 ? 'manana' : 'tarde')

// `ediciones`: días cambiados a mano ({ fecha: [items] }); sustituyen a lo automático.
// `pabellon`: nombre del pabellón propio, para entrenos y partidos en casa.
// `tipo`: microciclo tipo ({ 'MD-3': { objetivo, rpe, duracion, contenidos… } }); cada día con entreno
// recibe `ref` con lo previsto para su MD y `ua` (RPE × minutos). Un día de descanso o de partido no lleva referencia.
export function microciclo(lunes, { eventos = {}, sesiones = [], partidos = [], rivales = [], ediciones = {}, pabellon = '', tipo = null }) {
  const fin = sumarDias(lunes, 6)
  const partidoSemana = partidos.filter((m) => m.date >= lunes && m.date <= fin).sort((a, b) => (a.date < b.date ? -1 : 1))[0]
  const dias = DIAS.map((nombre, i) => {
    const fecha = sumarDias(lunes, i)
    const editado = Array.isArray(ediciones[fecha])
    const items = editado ? ediciones[fecha].map((x) => ({ ...x, tipo: TIPOS[x.tipo] ? x.tipo : 'tactica' })) : []
    if (!editado) {
      partidos.filter((m) => m.date === fecha).forEach((m) => {
        const r = rivales.find((o) => o.id === m.opponentId)
        items.push({ tipo: 'partido', hora: m.time || '', label: `${m.isHome === false ? '@ ' : 'vs '}${r?.name || 'rival'}`, sub: m.competition || 'Liga', lugar: m.venue || (m.isHome !== false ? pabellon : ''), escudo: r?.shieldFileId || null })
      })
      const delDia = sesiones.filter((s) => s.fecha === fecha)
      const entrenos = (eventos[fecha]?.trainings || []).filter((t) => !t.cancelled)
      delDia.forEach((s) => {
        tiposDeSesion(s).forEach((tipo, k) => items.push({ tipo, hora: k === 0 ? (s.hora || entrenos[0]?.time || '') : '', label: TIPOS[tipo].label, sub: k === 0 && s.titulo && !/^(sesion|entreno)/i.test(s.titulo) ? s.titulo : '', lugar: k === 0 ? pabellon : '' }))
      })
      if (!delDia.length) entrenos.forEach((t) => items.push({ tipo: 'tactica', hora: t.time || '', label: TIPOS.tactica.label, sub: t.label && !/entren/i.test(t.label) ? t.label : '', lugar: pabellon }))
    }
    const md = partidoSemana ? (() => { const d = Math.round((new Date(`${fecha}T12:00:00`) - new Date(`${partidoSemana.date}T12:00:00`)) / 864e5); return d === 0 ? 'MD' : d < 0 ? `MD${d}` : `MD+${d}` })() : ''
    const horaDia = items.find((y) => y.hora)?.hora || ''
    const llenos = items.map((x) => (x.hora ? x : { ...x, hora: horaDia }))
    const ref = !items.length || items.some((x) => x.tipo === 'partido') ? null : (tipo?.[md] || null)
    return {
      fecha, nombre, corta: corta(fecha), md, editado, items: llenos,
      ref, ua: ref ? (Number(ref.rpe) || 0) * (Number(ref.duracion) || 0) : 0,
      manana: llenos.filter((x) => x.hora && turno(x.hora) === 'manana'),
      tarde: llenos.filter((x) => !x.hora || turno(x.hora) === 'tarde'),
      descanso: !items.length,
    }
  })
  return { lunes, fin, dias, partido: partidoSemana || null, titulo: `${corta(lunes)} – ${corta(fin)}` }
}

export function numeroMicrociclo(lunes, inicioTemporada) {
  if (!inicioTemporada) return null
  return Math.floor((new Date(`${lunes}T12:00:00`) - new Date(`${lunesDe(inicioTemporada)}T12:00:00`)) / (7 * 864e5)) + 1
}

export function mesociclo(lunesInicio, semanas, datos, objetivosPorSemana = {}) {
  return Array.from({ length: semanas }, (_, i) => {
    const lunes = sumarDias(lunesInicio, i * 7)
    const micro = microciclo(lunes, datos)
    const todos = micro.dias.flatMap((d) => [...d.manana, ...d.tarde])
    const g = objetivosPorSemana[lunes] || {}
    return { ...micro, semana: i + 1, sesiones: todos.filter((x) => x.tipo !== 'partido').length, partidos: todos.filter((x) => x.tipo === 'partido').length, objetivos: g.objetivos || '', contenidos: g.contenidos || '' }
  })
}

// Ficha del microciclo: lo enlaza todo sin guardar nada nuevo (sesiones de la semana, tareas de su biblioteca
// que usan, objetivo de la semana y carga prevista frente a real). `rpePorFecha(fecha)` devuelve el RPE medio o null.
export function fichaMicrociclo(micro, { sesiones = [], objetivos = {}, rpePorFecha = () => null } = {}) {
  const delaSemana = sesiones.filter((s) => s.fecha >= micro.lunes && s.fecha <= micro.fin)
  const tareas = [...new Set(delaSemana.flatMap((s) => (s.bloques || []).map((b) => b.tareaId).filter(Boolean)))]
  const g = objetivos[micro.lunes] || {}
  const real = micro.dias.reduce((a, d) => {
    const rpe = rpePorFecha(d.fecha)
    const min = delaSemana.filter((s) => s.fecha === d.fecha).reduce((m, s) => m + (Number(s.duracion) || (s.bloques || []).reduce((x, b) => x + (Number(b.minutos) || 0), 0)), 0) || Number(d.ref?.duracion) || 0
    return rpe != null ? a + Math.round(rpe * min) : a
  }, 0)
  return { sesiones: delaSemana.length, tareas: tareas.length, objetivo: g.objetivos || '', contenidos: g.contenidos || '', uaPrevistas: micro.dias.reduce((a, d) => a + d.ua, 0), uaReales: real }
}
