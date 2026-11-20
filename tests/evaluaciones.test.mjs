import test from 'node:test'
import assert from 'node:assert/strict'
import { tablaEquipo, historialJugador, sentidoCambio, TESTS_POR_DEFECTO } from '../src/evaluaciones.js'

const sprint = TESTS_POR_DEFECTO.find((t) => t.id === 'sprint10')
const cmj = TESTS_POR_DEFECTO.find((t) => t.id === 'cmj')
const players = [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }, { id: 'c', nombre: 'C' }]
const sesiones = [
  { id: 1, fecha: '2026-09-01', testId: 'sprint10', resultados: { a: 1.90, b: 1.85 } },
  { id: 2, fecha: '2026-11-01', testId: 'sprint10', resultados: { a: 1.82, b: 1.88, c: '' } },
]

test('en un sprint bajar el tiempo es mejorar y el más rápido va primero', () => {
  const t = tablaEquipo(sesiones, sprint, players)
  assert.equal(t.length, 2, 'quien no tiene datos no aparece')
  assert.equal(t[0].player.id, 'a')
  assert.equal(t[0].sentido, 'mejora')
  assert.equal(t[1].sentido, 'empeora')
  assert.equal(t[1].mejorMarca, 1.85)
})

test('en un salto subir es mejorar; el peso es neutro', () => {
  assert.equal(sentidoCambio(cmj, 2), 'mejora')
  assert.equal(sentidoCambio(cmj, -2), 'empeora')
  assert.equal(sentidoCambio({ mejor: 'neutro' }, 3), 'neutro')
})

test('el historial va en orden cronológico e ignora celdas vacías', () => {
  assert.deepEqual(historialJugador(sesiones, 'sprint10', 'a').map((r) => r.valor), [1.9, 1.82])
  assert.equal(historialJugador(sesiones, 'sprint10', 'c').length, 0)
})
