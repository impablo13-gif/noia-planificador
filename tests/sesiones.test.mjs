import test from 'node:test'
import assert from 'node:assert/strict'
import { resumenSemanas, ultimaVezContenidos, minutosPorContenido, minutosSesion, filtrarSesiones } from '../src/sesionesEngine.js'

const sesiones = [
  { id: 1, fecha: '2026-11-16', duracion: 90, contenidos: ['AP', 'ABP'], titulo: 'Ataque 4-0' },
  { id: 2, fecha: '2026-11-17', bloques: [{ minutos: 20, contenido: 'TD' }, { minutos: 40, contenido: 'DP', nombre: '2x2 saltos' }], contenidos: [] },
  { id: 3, fecha: '2026-10-20', duracion: 60, contenidos: ['TO'] },
]

test('minutos: duración declarada o suma de bloques; reparto por contenido', () => {
  assert.equal(minutosSesion(sesiones[1]), 60)
  assert.deepEqual(minutosPorContenido(sesiones[0]), { AP: 45, ABP: 45 })
  assert.deepEqual(minutosPorContenido(sesiones[1]), { TD: 20, DP: 40 })
})

test('resumen semanal con carga sRPE solo cuando hay RPE', () => {
  const rpe = (f) => ({ '2026-11-16': 6, '2026-11-17': 5 })[f] ?? null
  const [actual, anterior] = resumenSemanas(sesiones, '2026-11-20', 2, rpe)
  assert.equal(actual.desde, '2026-11-16')
  assert.equal(actual.sesiones, 2)
  assert.equal(actual.minutos, 150)
  assert.equal(actual.carga, 6 * 90 + 5 * 60)
  assert.equal(actual.cargaCompleta, true)
  assert.equal(anterior.sesiones, 0)
})

test('lo que lleva más tiempo sin trabajarse sale primero (nunca = arriba)', () => {
  const u = ultimaVezContenidos(sesiones, '2026-11-20')
  assert.equal(u[0].ultima, null)
  const to = u.find((x) => x.id === 'TO')
  assert.equal(to.dias, 31)
  assert.equal(u.find((x) => x.id === 'DP').ultima, '2026-11-17')
})

test('filtro por texto (incluye bloques) y por contenido', () => {
  assert.equal(filtrarSesiones(sesiones, 'saltos').length, 1)
  assert.equal(filtrarSesiones(sesiones, '', 'DP')[0].id, 2)
  assert.equal(filtrarSesiones(sesiones, '')[0].id, 2)
})

import { faseSugerida, planSemana } from '../src/sesionesEngine.js'

test('fase sugerida con partido en sábado y entrenos L-M-J', () => {
  // Sábado 21: lunes 16 (2 días después del 14), martes 17 (4 antes), jueves 19 (2 antes).
  const plan = planSemana([{ fecha: '2026-11-16' }, { fecha: '2026-11-17' }, { fecha: '2026-11-19' }], ['2026-11-14', '2026-11-21'], [{ fecha: '2026-11-17' }], 'Balance tras pérdida')
  assert.deepEqual(plan.map((p) => [p.fecha, p.faseCarga]), [['2026-11-16', 'estimulacion'], ['2026-11-19', 'optimizacion']])
  assert.equal(plan[0].objetivo, 'Balance tras pérdida')
  assert.equal(faseSugerida(3, 1), 'recuperacion')
  assert.equal(faseSugerida(null, null), 'pretemporada')
  assert.equal(faseSugerida(0, 6), 'competitiva')
})
