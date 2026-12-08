import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularIndicadores, mitades } from '../src/informeGrupal/indicadores.js'
import { evaluarDimensiones, nivelContraReferencia, SIN_MUESTRA } from '../src/informeGrupal/evaluacion.js'

const r = (fecha, gf, gc, local = true) => ({ id: fecha, fecha, gf, gc, local, competicion: 'Liga', jornada: null })
const liga = [r('2026-10-01', 2, 0), r('2026-10-08', 1, 1, false), r('2026-10-15', 0, 3), r('2026-10-22', 4, 1), r('2026-10-29', 3, 3, false), r('2026-11-05', 5, 2), r('2026-11-12', 2, 2), r('2026-11-19', 3, 0)]
const amistoso = { id: 'a', fecha: '2026-09-20', gf: 9, gc: 0, local: true, competicion: 'Amistoso' }

test('balance de liga: excluye amistosos y partidos sin resultado', () => {
  const i = calcularIndicadores({ resultados: [...liga, amistoso, { id: 'x', fecha: '2026-11-26', gf: null, gc: null, competicion: 'Liga' }] })
  assert.equal(i.pj.valor, 8)
  assert.equal(i.pts.valor, 15) // 3+1+0+3+1+3+1+3
  assert.equal(i.gf.valor, 20)
  assert.equal(i.dg.valor, 8) // 20-12
  assert.equal(i.ptsPartido_casa.valor, 2.17) // 13 pts en 6 partidos en casa
})

test('mitades: reparto cronológico y muestra suficiente', () => {
  const { primera, segunda } = mitades(liga)
  assert.equal(primera.length, 4); assert.equal(segunda.length, 4)
  const i = calcularIndicadores({ resultados: liga })
  assert.equal(i.mitades.suficiente, true)
  assert.equal(i.puntosAcum.at(-1).pts, 15)
})

test('n pequeña: el dato existe pero no es suficiente', () => {
  const i = calcularIndicadores({ resultados: liga.slice(0, 3) })
  assert.equal(i.ptsPartido.suficiente, false)
  assert.equal(i.mitades.suficiente, false)
})

test('asistencia a entrenos: sin días de partido ni estados de otro equipo', () => {
  const asistencia = {}
  for (let d = 1; d <= 8; d++) asistencia[`2026-10-0${d}`.replace('2026-10-01', '2026-10-02')] = { estados: { a: 'presente', b: 'falta', c: 'primer_equipo' } }
  asistencia['2026-10-01'] = { estados: { a: 'presente', b: 'presente' } } // día de partido: se ignora
  const i = calcularIndicadores({ resultados: liga, asistencia })
  assert.equal(i.asistencia.valor, 50)
})

test('quinteto: ratios sobre totales y fases con "Sin fase"', () => {
  const p = { date: '2026-10-01', teamGoals: 2, rivalScore: 0, occFor: 6, occAgainst: 2, players: [{ shotsOn: 4, shotsOff: 4, shotsPost: 0, saves: 3 }], goalEvents: [{ type: 'for', phase: 'ABP' }, { type: 'for' }, { type: 'against', phase: 'ABP' }] }
  const i = calcularIndicadores({ resultados: liga, partidosNpa: [p] })
  assert.equal(i.tirosPartido.valor, 8)
  assert.equal(i.tirosPartido.suficiente, false) // 1 partido < 5
  assert.equal(i.pctPuerta.valor, 50)
  assert.deepEqual(i.fases.filas.find((f) => f.fase === 'ABP'), { fase: 'ABP', favor: 1, contra: 1 })
  assert.ok(i.fases.filas.find((f) => f.fase === 'Sin fase'))
})

test('nivel: sin muestra no se colorea; invertido para goles en contra', () => {
  assert.equal(nivelContraReferencia({ valor: 1, referencia: 1, suficiente: false }), SIN_MUESTRA)
  assert.equal(nivelContraReferencia({ valor: 1, referencia: 2, mayorMejor: false }).id, 'consolidado')
  assert.equal(nivelContraReferencia({ valor: 3, referencia: 1, mayorMejor: false }).id, 'prioridad')
  assert.equal(nivelContraReferencia({ valor: 0.8, referencia: 1 }).id, 'atencion')
})

test('dimensiones: el nivel es el peor criterio con muestra, sin nota global', () => {
  const i = calcularIndicadores({ resultados: liga })
  const d = evaluarDimensiones(i)
  assert.equal(d.length, 4)
  assert.equal(d.find((x) => x.dimension === 'Disponibilidad').nivel, SIN_MUESTRA) // sin asistencia
  assert.ok(!('global' in d))
})

test('datos reales: fecha con hora del último día entra; amistosos fuera del juego; ocasiones sin registrar = sin dato', () => {
  const p = (date, competition, gf) => ({ date, competition, teamGoals: gf, rivalScore: 0, occFor: 0, occAgainst: 0, players: [{ shotsOn: 2 }], goalEvents: [] })
  const i = calcularIndicadores({ resultados: liga, desde: '2026-07-01', hasta: '2026-12-08', partidosNpa: [p('2026-12-08T10:00:00.000Z', 'Liga', 1), p('2026-10-01T10:00:00.000Z', 'Amistoso', 9), p('2026-10-02T10:00:00.000Z', 'Liga', 1)] })
  assert.equal(i.tirosPartido.n, 2) // 2 de liga; el amistoso no cuenta
  assert.equal(i.ocasionesFavor.valor, null)
  assert.equal(i.ocasionesFavor.suficiente, false)
})

test('competición vacía en Quinteto: se toma del calendario', () => {
  const p = (id, gf) => ({ id, date: '2026-10-01T10:00:00Z', competition: '', teamGoals: gf, rivalScore: 0, players: [{ shotsOn: 2 }], goalEvents: [{ type: 'for', phase: 'ABP' }] })
  const i = calcularIndicadores({ resultados: liga, partidosNpa: [p('a', 1), p('b', 9)], competicionNpa: { a: 'Liga', b: 'Amistoso' } })
  assert.equal(i.tirosPartido.n, 1)
  assert.equal(i.fases.filas[0].favor, 1)
})
