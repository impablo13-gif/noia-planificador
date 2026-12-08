import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularIndicadores } from '../src/informeGrupal/indicadores.js'
import { evaluarDimensiones } from '../src/informeGrupal/evaluacion.js'
import * as M from '../src/informeGrupal/manual.js'
import { addSnapshot, entorno, evolucionPosicion, miFila } from '../src/informeGrupal/clasificacion.js'
import { renderInformeHtml, indicadoresCsv, SECCIONES } from '../src/informeGrupal/render.js'

const r = (fecha, gf, gc) => ({ id: fecha, fecha, gf, gc, local: true, competicion: 'Liga' })
const res = [r('2026-10-01', 2, 0), r('2026-10-08', 1, 1), r('2026-10-15', 0, 3), r('2026-10-22', 4, 1), r('2026-10-29', 3, 3), r('2026-11-05', 5, 2), r('2026-11-12', 2, 2), r('2026-11-19', 3, 0)]
const I = calcularIndicadores({ resultados: res, injuries: [{ fechaLesion: '2026-10-10' }], bienestar: [{ fecha: '2026-10-10', rpe: 7 }], asistencia: { '2026-10-02': { estados: { a: 'presente' } } } })
const dims = evaluarDimensiones(I)
let est = M.estadoVacio()
est = M.setTexto(est, 'resumen', 'Equipo competitivo <b>fuerte</b>')
est = M.addDafo(est, { cuadrante: 'A', descripcion: 'Calendario apretado', evidencia: 'AMENAZA_SECRETA' })
est = M.setObservacionStaff(est, 'comunicacion', { nivel: 'atencion', nota: 'NOTA_INTERNA_STAFF' })
est = M.addPlan(est, { objetivo: 'Bajar GC', indicadorId: 'gc', responsable: 'RESP_STAFF', revision: '2027-02-01', criterio: '<1.5' })
const base = { org: { equipo: 'Juvenil', colorMarca: '#0a7' }, indicadores: I, dimensiones: dims, estado: est, desde: '2026-07-01', hasta: '2026-12-08', generado: '2026-12-08' }

const filas = [{ pos: 1, equipo: 'A', puntos: 20 }, { pos: 2, equipo: 'Juvenil', puntos: 18 }, { pos: 3, equipo: 'C', puntos: 15 }, { pos: 4, equipo: 'D', puntos: 12 }, { pos: 5, equipo: 'E', puntos: 9 }]

test('clasificación: entorno con distancias y fotos por fecha', () => {
  assert.equal(miFila(filas, 'Juvenil').pos, 2)
  assert.deepEqual(entorno(filas, 'Juvenil', 1).map((f) => [f.pos, f.distancia]), [[1, 2], [2, 0], [3, -3]])
  assert.throws(() => addSnapshot(M.estadoVacio(), { fecha: 'x', filas, nombre: 'Otro' }))
  let e = addSnapshot(M.estadoVacio(), { fecha: '2026-11-01', filas, nombre: 'Juvenil' })
  e = addSnapshot(e, { fecha: '2026-11-01', filas: [{ pos: 3, equipo: 'Juvenil', puntos: 10 }], nombre: 'Juvenil' }) // misma fecha: sustituye
  assert.equal(e.clasif.length, 1)
  assert.equal(evolucionPosicion(e.clasif).suficiente, false)
})

test('render staff: incluye salud, procedencia y evidencias', () => {
  const h = renderInformeHtml({ ...base, nivelLectura: 'staff' })
  assert.match(h, /AMENAZA_SECRETA/); assert.match(h, /NOTA_INTERNA_STAFF/); assert.match(h, /RESP_STAFF/)
  assert.match(h, /Lesiones registradas/); assert.match(h, /sin validar/)
  assert.match(h, /&lt;b&gt;fuerte/) // escapa HTML
})

test('render jugadores: sin salud, sin amenazas, sin notas internas ni responsables', () => {
  const h = renderInformeHtml({ ...base, nivelLectura: 'jugadores' })
  for (const t of ['AMENAZA_SECRETA', 'NOTA_INTERNA_STAFF', 'RESP_STAFF', 'Lesiones', 'RPE', 'Bienestar', 'sin validar', 'ausencia por lesión']) assert.ok(!h.includes(t), `no debe aparecer: ${t}`)
  assert.match(h, /Lo que vamos a mejorar/)
})

test('secciones desactivables y huecos visibles, no inventados', () => {
  const h = renderInformeHtml({ ...base, secciones: ['plan'] })
  assert.ok(!h.includes('<h2>DAFO')); assert.match(h, /<h2>Plan de mejora/)
  const v = renderInformeHtml({ ...base, estado: M.estadoVacio() })
  assert.match(v, /Sin tabla oficial pegada/); assert.match(v, /hacen falta al menos 2 fotos/); assert.match(v, /Sin principios valorados/)
  assert.equal(SECCIONES.length, 9)
})

test('csv de indicadores con muestra suficiente marcada', () => {
  const c = indicadoresCsv(I)
  assert.match(c, /^id;indicador/); assert.match(c, /"pts";"Puntos";"15"/)
})

test('word: se genera un .docx válido y la lectura de jugadores no filtra datos internos', async () => {
  const { informeDocx } = await import('../src/informeGrupal/docx.js')
  const txt = (b) => Buffer.from(b).toString('utf8')
  const s = informeDocx({ ...base, nivelLectura: 'staff' })
  assert.equal(s[0], 0x50); assert.equal(s[1], 0x4b) // firma ZIP
  assert.match(txt(s), /AMENAZA_SECRETA/); assert.match(txt(s), /RESP_STAFF/); assert.match(txt(s), /Lesiones registradas/)
  const j = txt(informeDocx({ ...base, nivelLectura: 'jugadores' }))
  assert.doesNotMatch(j, /AMENAZA_SECRETA|NOTA_INTERNA_STAFF|RESP_STAFF|Lesiones registradas|RPE/)
  assert.match(j, /&lt;b&gt;fuerte|Equipo competitivo/)
})

test('canvas: una hoja con las 10 casillas y datos del staff', async () => {
  const { renderCanvasHtml } = await import('../src/informeGrupal/canvas.js')
  const h = renderCanvasHtml(base)
  assert.equal((h.match(/class="caja /g) || []).length, 10)
  assert.match(h, /Calendario apretado/); assert.match(h, /Mantener:/)
  assert.doesNotMatch(h, /NOTA_INTERNA_STAFF/)
})
