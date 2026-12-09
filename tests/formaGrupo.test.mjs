import test from 'node:test'
import assert from 'node:assert/strict'
import { formaDeTablas } from '../scripts/rfef-clasificacion.mjs'

// pos, equipo, Pts, [J G E P casa], [J G E P fuera], F, C
const fila = (pos, eq, pts, hj, aj, gf, gc) => [pos, eq, pts, hj, 0, 0, 0, aj, 0, 0, 0, gf, gc].join('\t')

test('formaDeTablas: marcadores por partido a partir de tablas acumuladas', () => {
  const t1 = [fila(1, 'A', 3, 1, 0, 4, 1), fila(2, 'B', 0, 0, 1, 1, 4)]
  const t2 = [fila(1, 'A', 4, 1, 1, 6, 3), fila(2, 'B', 3, 1, 1, 3, 6)]
  assert.deepEqual(formaDeTablas([t1, t2]), { A: ['4-1', '2-2'], B: ['1-4', '2-2'] })
})

test('formaDeTablas: una jornada de descanso no añade partido', () => {
  const t1 = [fila(1, 'A', 3, 1, 0, 4, 1), fila(2, 'B', 0, 0, 1, 1, 4)]
  const t2 = [fila(1, 'A', 3, 1, 0, 4, 1), fila(2, 'B', 0, 0, 1, 1, 4)]
  assert.deepEqual(formaDeTablas([t1, t2]), { A: ['4-1'], B: ['1-4'] })
})

test('formaDeTablas: sin tablas devuelve vacío', () => {
  assert.deepEqual(formaDeTablas([]), {})
})
