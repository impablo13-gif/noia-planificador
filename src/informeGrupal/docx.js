// Informe grupal · Word (.docx), editable. Reutiliza docxWriter.js (sin dependencias).
// Mismas reglas de lectura que render.js: 'jugadores' no lleva salud, evidencias, responsables ni amenazas.
import { p, tabla, crearDocumento, tamanoImagen } from '../docxWriter.js'
import { CUADRANTES, MATRIZ, PRINCIPIOS, ITEMS_HUMANOS, agregarCuestionario, principioValorado } from './manual.js'
import { NIVELES } from './evaluacion.js'
import { SOLO_STAFF } from './render.js'

const nivel = (id) => NIVELES.find((n) => n.id === id)?.label || 'Sin valorar'
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.slice(1) : '1F4FBF')
const val = (i) => (i?.valor == null ? '—' : String(i.valor))

// crestBytes: Uint8Array de un PNG/JPEG (opcional). Devuelve los bytes del .docx.
export function informeDocx({ org = {}, crestBytes, indicadores: I, dimensiones = [], estado, nivelLectura = 'staff', desde = '', hasta = '', generado = '' }) {
  const staff = nivelLectura === 'staff'
  const col = hex(org.colorMarca)
  const doc = crearDocumento()
  const body = []
  const h = (t) => p({ t, b: true, size: 15, color: col, caps: true }, { before: 280, after: 80 })
  const h3 = (t) => p({ t, b: true, size: 11 }, { before: 140 })
  const nota = (t) => p({ t, i: true, size: 9, color: '666666' })
  const fila = (...cs) => cs.map((t) => ({ c: p(String(t)) }))
  const cab = (...cs) => cs.map((t) => ({ c: p({ t, b: true }), fill: 'F2F3F6' }))
  const tb = (cabecera, filas) => tabla([cab(...cabecera), ...filas.map((f) => fila(...f))], { anchos: cabecera.map(() => Math.floor(10500 / cabecera.length)) })
  const kpis = (ks, suf = () => '') => tb(['Indicador', 'Valor'], ks.map((k) => [I[k].label + (I[k].valor != null && !I[k].suficiente ? ` (muestra pequeña, n=${I[k].n})` : ''), val(I[k]) + (I[k].valor == null ? '' : suf(k))]))
  const txt = (k) => (estado.textos[k]?.valor || '').trim()

  if (crestBytes) { const t = tamanoImagen(crestBytes); if (t) body.push(p([doc.imagen(crestBytes, t.ext, 3, 3 * (t.h / t.w || 1))])) }
  body.push(p({ t: `Informe grupal · ${staff ? 'Cuerpo técnico' : 'Jugadores'}`, caps: true, color: '666666' }))
  body.push(p({ t: org.equipo || org.clubNombre || 'Equipo', b: true, size: 28, color: col, caps: true }))
  body.push(p([org.clubNombre, org.temporada].filter(Boolean).join(' · ')))
  body.push(p(`Periodo evaluado: ${desde} – ${hasta} · Generado el ${generado}`))

  body.push(h('Resumen ejecutivo'), kpis(['pj', 'pts', 'ptsPartido', 'dg']))
  body.push(txt('resumen') ? p(txt('resumen'), { before: 80 }) : nota('Sin diagnóstico escrito por el cuerpo técnico.'))

  body.push(h('Clasificación y balance competitivo'), kpis(['ptsPartido', 'gf', 'gc', 'ptsPartido_casa', 'ptsPartido_fuera']))
  const m = I.mitades
  body.push(p(`1ª mitad (${m.primera.pj} partidos): ${m.primera.ptsPartido ?? '—'} pts/partido · 2ª mitad (${m.segunda.pj}): ${m.segunda.ptsPartido ?? '—'} pts/partido${m.suficiente ? '' : ' · muestra pequeña, no concluyente'}.`, { before: 80 }))

  body.push(h('Rendimiento colectivo'), tb(['Dimensión', 'Nivel', ...(staff ? ['Criterios'] : [])], dimensiones.map((d) => [d.dimension, d.nivel.label, ...(staff ? [d.criterios.map((k) => `${k.label}: ${k.valor ?? '—'} vs ${k.referencia ?? '—'}`).join('\n')] : [])])))
  body.push(nota('Cada dimensión se valora con su propia unidad frente al objetivo o a la 1ª mitad. Sin nota global.'))
  if (I.fases.filas.length) body.push(tb(['Fase de juego', 'Goles a favor', 'Goles en contra'], I.fases.filas.map((f) => [f.fase, f.favor, f.contra])), nota('Frecuencia, no eficacia: no hay registro de intentos por fase.'))

  const val2 = PRINCIPIOS.filter((x) => principioValorado(estado.rubrica[x.id]))
  if (val2.length) {
    body.push(h('Identidad y modelo de juego'))
    val2.forEach((x) => { const r = estado.rubrica[x.id]; body.push(p([{ t: `${x.fase} · ${x.label}: `, b: true }, `${nivel(r.nivel)}. ${r.observado}`]), ...(staff && r.evidencia ? [nota(`Evidencia: ${r.evidencia}`)] : []), ...(r.consecuencia ? [nota(`Consecuencia: ${r.consecuencia}`)] : [])) })
  }

  const ks = ['asistencia', 'sesiones', 'minutosEntreno', ...(staff ? ['ausenciaLesion', 'lesionesNuevas', 'rpeMedio', 'bienestarMedio'] : [])].filter((k) => staff || !SOLO_STAFF.has(k))
  body.push(h('Disponibilidad y entreno'), kpis(ks, (k) => (k === 'asistencia' || k === 'ausenciaLesion' ? '%' : '')))

  const agg = agregarCuestionario(estado.humano.cuestionario)
  const hum = ITEMS_HUMANOS.map((i) => [i, estado.humano.staff[i.id], agg.find((x) => x.id === i.id)]).filter(([, , a]) => staff || a.media != null)
  if (hum.length) body.push(h('Dimensión humana y cohesión'), staff ? tb(['Aspecto', 'Observa el staff', 'Perciben los jugadores'], hum.map(([i, o, a]) => [i.label, o?.nivel ? `${nivel(o.nivel)}${o.nota ? ` — ${o.nota}` : ''}` : '—', a.media != null ? `${a.media}/5 (n=${a.n})` : `sin datos suficientes (n=${a.n})`])) : tb(['Aspecto', 'Lo que decís vosotros'], hum.map(([i, , a]) => [i.label, `${a.media}/5`])))

  if (estado.dafo.length) {
    body.push(h('DAFO colectivo'))
    CUADRANTES.filter((q) => staff || q.id !== 'A').forEach((q) => {
      body.push(h3(staff ? q.label : { F: 'Nuestras fortalezas', D: 'Lo que nos toca mejorar', O: 'Oportunidades' }[q.id]))
      estado.dafo.filter((d) => d.cuadrante === q.id).forEach((d) => body.push(p(d.descripcion, { bullet: true }), ...(staff ? [d.evidencia && nota(`Evidencia: ${d.evidencia}`), d.actuacion && nota(`Actuación: ${d.actuacion}`)].filter(Boolean) : [])))
    })
    if (staff) { body.push(h3('Matriz estratégica')); MATRIZ.forEach((x) => estado.matriz[x.id].forEach((d) => body.push(p(`${x.id}: ${d.texto}`, { bullet: true })))) }
  }

  if (estado.plan.length) body.push(h('Plan de mejora'), tb(['Tipo', 'Objetivo', ...(staff ? ['Indicador', 'Responsable'] : []), 'Revisión', 'Criterio de éxito'], estado.plan.map((x) => [x.tipo, x.objetivo, ...(staff ? [I[x.indicadorId]?.label || x.indicadorId || '—', x.responsable] : []), x.revision, x.criterio])))

  if (txt('retos') || txt('mensaje')) {
    body.push(h('Conclusiones y segunda mitad de temporada'))
    if (txt('retos')) body.push(p(txt('retos')))
    if (txt('mensaje')) body.push(p({ t: txt('mensaje'), i: true }, { before: 100 }), nota('— Cuerpo técnico'))
  }
  return doc.generar(body.join(''))
}
