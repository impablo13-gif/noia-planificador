import test from 'node:test'
import assert from 'node:assert/strict'
import { statsPortero } from '../src/porteros.js'

const partidos = [
  { date: '2026-11-01', rivalName: 'A', rivalScore: 2, players: [{ name: 'Iker', seconds: 2400, saves: 8 }, { name: 'Pedro', seconds: 0 }] },
  { date: '2026-11-08', rivalName: 'B', rivalScore: 4, players: [{ name: 'Iker', seconds: 1200, saves: 3 }, { name: 'Pedro', seconds: 1200, saves: 5 }] },
  { date: '2026-11-15', rivalName: 'C', rivalScore: 1, players: [{ name: 'Pedro', seconds: 2400, saves: 6 }] },
]

test('encajados solo cuentan en partidos en los que jugó un único portero', () => {
  const s = statsPortero(partidos, { nombre: 'Iker' }, ['Iker', 'Pedro'])
  assert.equal(s.partidos, 2)
  assert.equal(s.paradas, 11)
  assert.equal(s.partidosSolo, 1)
  assert.equal(s.pctParadas, 80)
  assert.equal(s.porPartido[0].encajados, null)
  assert.equal(s.minutos, 60)
})

test('sin partidos no inventa porcentaje', () => {
  assert.equal(statsPortero([], { nombre: 'X' }, ['X']).pctParadas, null)
})
