// Informe grupal · canvas de UNA hoja A4 para la reunión del cuerpo técnico (solo lectura staff).
// Rellena con datos y textos del staff lo que hay; el resto queda en blanco para escribir a mano.
import { CUADRANTES, MATRIZ, PRINCIPIOS, ITEMS_HUMANOS, agregarCuestionario, principioValorado } from './manual.js'

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const color = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : '#1f4fbf')
const v = (i, suf = '') => (i?.valor == null ? '—' : `${i.valor}${suf}`)
const cierre = '<p class="cierre">Mantener: ______________ · Mejorar: ______________</p>'
const caja = (n, titulo, fuente, cuerpo, extra = '') => `<div class="caja ${extra}"><h2><b>${n}</b> ${titulo}</h2><p class="fuente">${fuente}</p>${cuerpo}</div>`
const lista = (xs, vacio) => (xs.length ? `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="vacio">${vacio}</p>`)

export function renderCanvasHtml({ org = {}, indicadores: I, dimensiones = [], estado, desde = '', hasta = '' }) {
  const col = color(org.colorMarca)
  const txt = (k) => (estado.textos[k]?.valor || '').trim()
  const principios = PRINCIPIOS.filter((p) => principioValorado(estado.rubrica[p.id])).map((p) => `${p.label}: ${estado.rubrica[p.id].nivel}`)
  const agg = agregarCuestionario(estado.humano.cuestionario)
  const humano = ITEMS_HUMANOS.map((i) => [i.label, agg.find((x) => x.id === i.id).media]).filter(([, m]) => m != null).map(([l, m]) => `${l}: ${m}/5`)
  const dafo = (id) => estado.dafo.filter((d) => d.cuadrante === id).map((d) => d.descripcion)
  const dafoHtml = CUADRANTES.map((q) => `<div><b>${q.id}</b> ${lista(dafo(q.id).slice(0, 3), '______')}</div>`).join('')
  const matriz = MATRIZ.map((m) => `<div><b>${m.id}</b> ${lista(estado.matriz[m.id].slice(0, 2).map((d) => d.texto), '______')}</div>`).join('')
  const plan = estado.plan.slice(0, 5).map((p) => `${p.objetivo || '______'} → ${I[p.indicadorId]?.label || '______'} (${p.responsable || '—'}, ${p.revision || '—'})`)

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Canvas · ${esc(org.equipo || 'Equipo')}</title><style>
@page{size:A4;margin:8mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Inter,Arial,sans-serif;font-size:9px;line-height:1.35;color:#1a1d24;margin:0}
header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px solid ${col};padding-bottom:3px;margin-bottom:6px}
h1{font-family:Oswald,Arial,sans-serif;font-size:18px;margin:0;color:${col};text-transform:uppercase}
.rejilla{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.caja{border:1px solid #cfd3da;border-top:3px solid ${col};padding:5px 6px;break-inside:avoid;min-height:60mm}
.c3{grid-column:span 3}.c2{grid-column:span 2}.c6{grid-column:span 6;min-height:24mm}
h2{font-size:10px;margin:0;text-transform:uppercase}h2 b{display:inline-block;background:${col};color:#fff;border-radius:50%;width:15px;height:15px;text-align:center;margin-right:4px}
.fuente{color:#777;font-size:7.5px;margin:1px 0 3px}.cierre{margin:4px 0 0;border-top:1px dashed #bbb;padding-top:3px;color:#444}
ul{margin:2px 0;padding-left:12px}.vacio{color:#999;font-style:italic;margin:2px 0}.dos{display:grid;grid-template-columns:1fr 1fr;gap:4px}
</style></head><body>
<header><h1>Canvas del informe grupal · ${esc(org.equipo || org.clubNombre || 'Equipo')}</h1><span>${esc(org.temporada || '')} · ${esc(desde)} – ${esc(hasta)}</span></header>
<div class="rejilla">
${caja(1, 'Dónde estamos', 'Resultados de liga + tabla pegada', `<p><b>${v(I.pj)}</b> PJ · <b>${v(I.pts)}</b> pts · <b>${v(I.ptsPartido)}</b> pts/partido · GF ${v(I.gf)} · GC ${v(I.gc)} · DG ${v(I.dg)}</p>${lista(dimensiones.map((d) => `${d.dimension}: ${d.nivel.label}`), 'Sin dimensiones evaluadas')}${cierre}`, 'c3')}
${caja(2, 'Dónde queríamos estar', 'Ajustes + staff', `<p>Objetivo de puntos: <b>${esc(org.objetivoPuntos || '—')}</b> · ritmo necesario: <b>${v(I.ritmoObjetivo)}</b> pts/partido</p><p>Objetivo cualitativo inicial: ____________________</p><p>¿Sigue siendo realista? Sí / Ajustar a ______</p>${txt('resumen') ? `<p class="fuente">Diagnóstico del staff</p><p>${esc(txt('resumen').slice(0, 280))}</p>` : ''}`, 'c3')}
${caja(3, 'Nuestro juego', 'Rúbrica + Quinteto', `${lista(principios.slice(0, 5), 'Sin principios valorados')}<p>Tiros/partido ${v(I.tirosPartido)} · % a puerta ${v(I.pctPuerta)} · paradas/partido ${v(I.paradasPartido)}</p>${cierre}`, 'c2')}
${caja(4, 'Nuestro cuerpo', 'Asistencia + RPE', `<p>Asistencia ${v(I.asistencia, '%')} · Sesiones ${v(I.sesiones)} · Lesiones en el periodo ${v(I.lesionesNuevas)} · RPE ${v(I.rpeMedio)} · Bienestar ${v(I.bienestarMedio)}</p><p class="vacio">Solo colectivo, nunca individual.</p>${cierre}`, 'c2')}
${caja(5, 'Nuestro grupo', 'Staff + cuestionario anónimo (n ≥ 5)', `${lista(humano.slice(0, 5), 'Faltan respuestas del cuestionario (mín. 5)')}<p>Observado por el staff: ____________</p>${cierre}`, 'c2')}
${caja(6, 'DAFO con evidencia', 'Sin evidencia es opinión', `<div class="dos">${dafoHtml}</div>`, 'c3')}
${caja(7, 'Decisiones (matriz)', 'Cada cuadrante, una acción', `<div class="dos">${matriz}</div>`, 'c3')}
${caja(8, 'Plan de mejora (3 a 5)', 'Objetivo → indicador → responsable → fecha', lista(plan, '1. ______ 2. ______ 3. ______'), 'c3')}
${caja(9, 'Seguimiento', 'Revisión en 4-6 semanas', '<p>Fecha: ________ · Cumplido / En curso / No · Por qué: ______________</p>', 'c3')}
${caja(10, 'Mensaje al grupo', 'Lo que leerán los jugadores', `<p>${txt('mensaje') ? esc(txt('mensaje').slice(0, 300)) : 'Una cosa que hacemos bien: ________ · Una que mejoramos: ________ · Una que pedimos a todos: ________'}</p>`, 'c6')}
</div></body></html>`
}
