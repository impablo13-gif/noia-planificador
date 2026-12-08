// Informe grupal · HTML A4 imprimible. Dos niveles de lectura del MISMO informe:
//  'staff'     → todo, con procedencia, avisos de validación y datos de salud colectivos.
//  'jugadores' → lenguaje constructivo y SIN salud (lesiones, RPE, bienestar), observaciones internas ni procedencia.
// Lógica pura: devuelve un string.
import { CUADRANTES, MATRIZ, PRINCIPIOS, ITEMS_HUMANOS, agregarCuestionario, principioValorado } from './manual.js'
import { NIVELES } from './evaluacion.js'

export const SECCIONES = [
  { id: 'resumen', label: 'Resumen ejecutivo' }, { id: 'clasificacion', label: 'Clasificación y balance' },
  { id: 'rendimiento', label: 'Rendimiento colectivo' }, { id: 'identidad', label: 'Identidad y modelo de juego' },
  { id: 'fisico', label: 'Disponibilidad y entreno' }, { id: 'humano', label: 'Dimensión humana' },
  { id: 'dafo', label: 'DAFO colectivo' }, { id: 'plan', label: 'Plan de mejora' }, { id: 'conclusiones', label: 'Conclusiones' },
]
export const SOLO_STAFF = new Set(['lesionesNuevas', 'ausenciaLesion', 'rpeMedio', 'bienestarMedio'])

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const nl = (s) => esc(s).replace(/\n/g, '<br>')
const nivel = (id) => NIVELES.find((n) => n.id === id)?.label || 'Sin valorar'
const color = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#1f4fbf')

function lineaSvg(vals, { alto = 90, invertir = false, etiqueta = '' }) {
  if (vals.length < 2) return ''
  const W = 420; const min = Math.min(...vals); const max = Math.max(...vals); const span = max - min || 1
  const pts = vals.map((v, k) => {
    const t = (v - min) / span
    return `${(k / (vals.length - 1)) * (W - 20) + 10},${(invertir ? t : 1 - t) * (alto - 20) + 10}`
  }).join(' ')
  return `<svg viewBox="0 0 ${W} ${alto}" role="img" aria-label="${esc(etiqueta)}"><polyline points="${pts}" fill="none" stroke="var(--c)" stroke-width="2.5"/></svg>`
}

function kpi(i, suf = '') {
  const flojo = i.valor != null && !i.suficiente
  return `<div class="kpi${flojo ? ' flojo' : ''}"><b>${i.valor == null ? '—' : esc(i.valor) + suf}</b><span>${esc(i.label)}${flojo ? ` · muestra pequeña (n=${i.n})` : ''}</span></div>`
}

const sinValidar = (item, staff) => (staff && item && item.validado === false ? ' <i class="sv">sin validar</i>' : '')

export function renderInformeHtml({ org = {}, crest = '', indicadores: I, dimensiones = [], estado, clasif = {}, nivelLectura = 'staff', secciones = SECCIONES.map((s) => s.id), desde = '', hasta = '', generado = '' }) {
  const staff = nivelLectura === 'staff'
  const on = (id) => secciones.includes(id)
  const col = color(org.colorMarca)
  const equipo = org.equipo || org.clubNombre || 'Equipo'
  const out = []
  const sec = (id, titulo, cuerpo) => { if (on(id) && cuerpo) out.push(`<section><h2>${esc(titulo)}</h2>${cuerpo}</section>`) }
  const txt = (k) => (estado.textos[k]?.valor || '').trim()

  // Portada
  out.push(`<header class="portada"><div>${crest ? `<img src="${crest}" alt="Escudo" class="escudo">` : ''}</div>
    <p class="kicker">Informe grupal · ${staff ? 'Cuerpo técnico' : 'Jugadores'}</p><h1>${esc(equipo)}</h1>
    <p>${esc([org.clubNombre, org.temporada].filter(Boolean).join(' · '))}</p><p>Periodo evaluado: ${esc(desde)} – ${esc(hasta)}</p>
    ${org.staff?.length && staff ? `<p class="mini">${esc(org.staff.map((s) => s.nombre || s.name).filter(Boolean).join(' · '))}</p>` : ''}
    <p class="mini">Generado el ${esc(generado)}</p></header>`)

  // Resumen
  const fuertes = dimensiones.filter((d) => d.nivel.id === 'consolidado').map((d) => d.dimension)
  const retos = dimensiones.filter((d) => ['prioridad', 'atencion'].includes(d.nivel.id)).map((d) => d.dimension)
  sec('resumen', 'Resumen ejecutivo', `
    <div class="kpis">${['pj', 'pts', 'ptsPartido', 'dg'].map((k) => kpi(I[k])).join('')}</div>
    ${txt('resumen') ? `<p class="staff-texto">${nl(txt('resumen'))}${sinValidar(estado.textos.resumen, staff)}</p>` : '<p class="vacio">Sin diagnóstico escrito por el cuerpo técnico.</p>'}
    <div class="dos"><div><h3>${staff ? 'Fortalezas (datos)' : 'Lo que hacemos bien'}</h3><ul>${fuertes.map((f) => `<li>${esc(f)}</li>`).join('') || '<li class="vacio">Aún sin dimensiones consolidadas con muestra suficiente</li>'}</ul></div>
    <div><h3>${staff ? 'Prioridades (datos)' : 'Lo que vamos a mejorar'}</h3><ul>${retos.map((f) => `<li>${esc(f)}</li>`).join('') || '<li class="vacio">Ninguna señalada por los datos</li>'}</ul></div></div>`)

  // Clasificación
  const c = clasif
  let cl = `<p class="nota">Balance con tus resultados de liga (no es la clasificación oficial).</p><div class="kpis">${['ptsPartido', 'gf', 'gc', 'ptsPartido_casa', 'ptsPartido_fuera'].map((k) => kpi(I[k])).join('')}${I.ritmoObjetivo ? kpi(I.ritmoObjetivo) : ''}</div>`
  cl += lineaSvg(I.puntosAcum.map((p) => p.pts), { etiqueta: 'Puntos acumulados' }) + '<p class="nota">Puntos acumulados partido a partido.</p>'
  const m = I.mitades
  cl += `<p>1ª mitad (${m.primera.pj} partidos): ${m.primera.ptsPartido ?? '—'} pts/partido · 2ª mitad (${m.segunda.pj}): ${m.segunda.ptsPartido ?? '—'} pts/partido${m.suficiente ? '' : ' · muestra pequeña, no concluyente'}.</p>`
  if (c.entorno?.length) {
    cl += `<h3>Posición en la tabla oficial${c.fechaTabla ? ` (copiada el ${esc(c.fechaTabla)})` : ''}</h3><table><tr><th>Pos</th><th>Equipo</th><th>Pts</th><th>Dist.</th></tr>${c.entorno.map((f) => `<tr${f.esMio ? ' class="mio"' : ''}><td>${f.pos}</td><td>${esc(f.equipo)}</td><td>${f.puntos}</td><td>${f.esMio ? '—' : (f.distancia > 0 ? '+' : '') + f.distancia}</td></tr>`).join('')}</table>`
  } else cl += '<p class="vacio">Sin tabla oficial pegada: no se muestra posición.</p>'
  cl += c.evolucion?.suficiente ? `<h3>Evolución de la posición</h3>${lineaSvg(c.evolucion.puntos.map((s) => s.pos), { invertir: true, etiqueta: 'Posición por jornada' })}<p class="nota">${c.evolucion.puntos.map((s) => `${esc(s.fecha)}: ${s.pos}º`).join(' · ')}</p>` : '<p class="vacio">Evolución de posición: hacen falta al menos 2 fotos de la tabla.</p>'
  sec('clasificacion', 'Clasificación y balance competitivo', cl)

  // Rendimiento
  const niv = dimensiones.map((d) => `<tr><td>${esc(d.dimension)}</td><td><span class="niv n-${d.nivel.id}">${esc(d.nivel.label)}</span></td>${staff ? `<td class="mini">${d.criterios.map((k) => `${esc(k.label)}: ${k.valor ?? '—'} vs ${k.referencia ?? '—'}`).join('<br>')}</td>` : ''}</tr>`).join('')
  let rd = `<table><tr><th>Dimensión</th><th>Nivel</th>${staff ? '<th>Criterios</th>' : ''}</tr>${niv}</table><p class="nota">Cada dimensión se valora con su propia unidad frente a tu objetivo o a la 1ª mitad. Sin nota global.</p>`
  rd += `<h3>Juego (partidos con informe Quinteto)</h3><div class="kpis">${['tirosPartido', 'tirosPuertaPartido', 'pctPuerta', 'conversion', 'ocasionesFavor', 'ocasionesContra', 'paradasPartido', 'balanceRec'].map((k) => kpi(I[k])).join('')}</div>`
  if (I.fases.filas.length) rd += `<table><tr><th>Fase de juego</th><th>Goles a favor</th><th>Goles en contra</th></tr>${I.fases.filas.map((f) => `<tr><td>${esc(f.fase)}</td><td>${f.favor}</td><td>${f.contra}</td></tr>`).join('')}</table><p class="nota">Frecuencia, no eficacia: no hay registro de intentos por fase.</p>`
  sec('rendimiento', 'Rendimiento colectivo', rd)

  // Identidad
  const val = PRINCIPIOS.filter((p) => principioValorado(estado.rubrica[p.id]))
  sec('identidad', 'Identidad y modelo de juego', val.length ? ['Ofensiva', 'Defensiva', 'Transiciones'].map((f) => {
    const l = val.filter((p) => p.fase === f)
    return l.length ? `<h3>${f}</h3>${l.map((p) => { const r = estado.rubrica[p.id]; return `<div class="princ"><b>${esc(p.label)}</b> <span class="niv n-${r.nivel}">${nivel(r.nivel)}</span><p>${esc(r.observado)}</p>${staff && r.evidencia ? `<p class="mini">Evidencia: ${esc(r.evidencia)}</p>` : ''}${r.consecuencia ? `<p class="mini">Consecuencia: ${esc(r.consecuencia)}</p>` : ''}${sinValidar(r, staff)}</div>` }).join('')}` : ''
  }).join('') : '<p class="vacio">Sin principios valorados por el cuerpo técnico.</p>')

  // Físico y entreno
  const ks = ['asistencia', 'sesiones', 'minutosEntreno', ...(staff ? ['ausenciaLesion', 'lesionesNuevas', 'rpeMedio', 'bienestarMedio'] : [])].filter((k) => staff || !SOLO_STAFF.has(k))
  sec('fisico', 'Disponibilidad y entreno', `<div class="kpis">${ks.map((k) => kpi(I[k], k === 'asistencia' || k === 'ausenciaLesion' ? '%' : '')).join('')}</div><p class="nota">${staff ? 'RPE y bienestar son percepción de los jugadores. Lesiones: solo recuento colectivo. ' : ''}La cantidad de entreno no mide la calidad del aprendizaje.</p>`)

  // Humano
  const agg = agregarCuestionario(estado.humano.cuestionario)
  const hum = ITEMS_HUMANOS.map((i) => {
    const o = estado.humano.staff[i.id]; const a = agg.find((x) => x.id === i.id)
    const pj = a.media != null ? `${a.media}/5` : 'sin datos suficientes'
    return staff ? `<tr><td>${esc(i.label)}</td><td>${o?.nivel ? nivel(o.nivel) : '—'}${o?.nota ? `<br><span class="mini">${esc(o.nota)}</span>` : ''}</td><td>${pj} (n=${a.n})</td></tr>` : (a.media != null ? `<tr><td>${esc(i.label)}</td><td>${a.media}/5</td></tr>` : '')
  }).join('')
  sec('humano', 'Dimensión humana y cohesión', hum.replace(/<tr>/g, '').trim() ? `<table>${staff ? '<tr><th>Aspecto</th><th>Observa el staff</th><th>Perciben los jugadores</th></tr>' : '<tr><th>Aspecto</th><th>Lo que decís vosotros</th></tr>'}${hum}</table>` : '<p class="vacio">Sin datos de cohesión todavía.</p>')

  // DAFO
  const cuads = staff ? CUADRANTES : CUADRANTES.filter((q) => q.id !== 'A')
  const nombre = (q) => (staff ? q.label : { F: 'Nuestras fortalezas', D: 'Lo que nos toca mejorar', O: 'Oportunidades' }[q.id])
  let df = estado.dafo.length ? `<div class="dos">${cuads.map((q) => `<div><h3>${nombre(q)}</h3><ul>${estado.dafo.filter((d) => d.cuadrante === q.id).map((d) => `<li><b>${esc(d.descripcion)}</b>${staff ? `${d.evidencia ? `<br><span class="mini">Evidencia: ${esc(d.evidencia)}</span>` : ''}${d.repercusion ? `<br><span class="mini">Repercusión: ${esc(d.repercusion)}</span>` : ''}${d.actuacion ? `<br><span class="mini">Actuación: ${esc(d.actuacion)}</span>` : ''} <i class="sv">prioridad ${esc(d.prioridad)}</i>${sinValidar(d, true)}` : ''}</li>`).join('') || '<li class="vacio">—</li>'}</ul></div>`).join('')}</div>` : '<p class="vacio">DAFO sin completar.</p>'
  if (staff) df += `<h3>Matriz estratégica</h3><div class="dos">${MATRIZ.map((m) => `<div><h4>${esc(m.label)}</h4><ul>${estado.matriz[m.id].map((d) => `<li>${esc(d.texto)}</li>`).join('') || '<li class="vacio">sin decisión</li>'}</ul></div>`).join('')}</div>`
  sec('dafo', 'DAFO colectivo', df)

  // Plan
  sec('plan', 'Plan de mejora', estado.plan.length ? `<table><tr><th>Tipo</th><th>Objetivo</th>${staff ? '<th>Indicador</th><th>Responsable</th>' : ''}<th>Revisión</th><th>Criterio de éxito</th></tr>${estado.plan.map((p) => `<tr><td>${esc(p.tipo)}</td><td>${esc(p.objetivo)}${sinValidar(p, staff)}</td>${staff ? `<td>${esc(I[p.indicadorId]?.label || p.indicadorId || '—')}</td><td>${esc(p.responsable)}</td>` : ''}<td>${esc(p.revision)}</td><td>${esc(p.criterio)}</td></tr>`).join('')}</table>` : '<p class="vacio">Plan de mejora sin completar.</p>')

  // Conclusiones
  sec('conclusiones', 'Conclusiones y segunda mitad de temporada', [txt('retos') ? `<h3>Retos y objetivos colectivos</h3><p>${nl(txt('retos'))}</p>` : '', txt('mensaje') ? `<blockquote>${nl(txt('mensaje'))}<br><span class="mini">— Cuerpo técnico</span></blockquote>` : ''].join('') || '<p class="vacio">Sin conclusiones escritas.</p>')

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(`Informe grupal · ${equipo}`)}</title><style>
:root{--c:${col}}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font-family:Inter,Arial,sans-serif;color:#1a1d24;margin:0;font-size:12px;line-height:1.45}
@page{size:A4;margin:14mm}.portada{min-height:240mm;display:flex;flex-direction:column;justify-content:center;border-left:14px solid var(--c);padding-left:24px;page-break-after:always}
.escudo{height:110px}h1{font-family:Oswald,Arial,sans-serif;font-size:44px;margin:4px 0;color:var(--c);text-transform:uppercase}.kicker{letter-spacing:.14em;text-transform:uppercase;color:#666}
section{margin:0 0 18px}h2,h3,h4{break-after:avoid;page-break-after:avoid}li,tr,.princ,.kpi,blockquote,svg,.kpis+p{break-inside:avoid;page-break-inside:avoid}h2{font-family:Oswald,Arial,sans-serif;font-size:20px;color:var(--c);border-bottom:2px solid var(--c);padding-bottom:3px;text-transform:uppercase}
h3{font-size:13px;margin:12px 0 4px}.kpis{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.kpi{border:1px solid #d5d8de;border-top:3px solid var(--c);padding:6px 10px;min-width:110px}.kpi b{display:block;font-size:20px}.kpi span{font-size:10px;color:#555}.kpi.flojo{opacity:.6}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border-bottom:1px solid #d5d8de;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f3f6;font-size:11px}tr.mio td{background:color-mix(in srgb,var(--c) 14%,#fff);font-weight:700}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:14px}.nota,.mini{color:#666;font-size:10.5px}.vacio{color:#888;font-style:italic}.sv{font-size:10px;color:#a06a00}
.niv{padding:1px 8px;border-radius:10px;border:1px solid var(--c);font-size:11px}.n-consolidado{background:var(--c);color:#fff}.n-prioridad{border-width:2px;font-weight:700}
.princ{border-left:3px solid var(--c);padding:2px 8px;margin:6px 0}blockquote{border-left:4px solid var(--c);margin:10px 0;padding:6px 14px;font-size:14px}svg{width:100%;max-width:420px;height:auto}
</style></head><body>${out.join('\n')}</body></html>`
}

// CSV del catálogo de indicadores (solo nivel staff: incluye salud colectiva).
export function indicadoresCsv(I) {
  const esc2 = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const filas = Object.values(I).filter((x) => x && x.id && x.label)
  return ['id;indicador;valor;n;n_minima;muestra_suficiente;tipo;fuente;nota', ...filas.map((x) => [x.id, x.label, x.valor ?? '', x.n, x.nMin, x.suficiente ? 'sí' : 'no', x.tipo, x.fuente, x.nota].map(esc2).join(';'))].join('\r\n')
}
