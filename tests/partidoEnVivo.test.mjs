import test from 'node:test'
import assert from 'node:assert/strict'
import { consejosPartido } from '../src/partidoEnVivo.js'

const ids = (e) => consejosPartido(e).map((c) => c.id)

test('faltas acumuladas propias y del rival', () => {
  assert.deepEqual(ids({ parte: 1, seg: 100, faltasNos: 4 }), ['faltas-4'])
  assert.deepEqual(ids({ parte: 1, seg: 100, faltasNos: 5, faltasEllos: 5 }), ['faltas-5', 'faltas-rival'])
  assert.deepEqual(ids({ parte: 1, seg: 100 }), [])
})

test('tiempo muerto: racha rival o final igualado, solo si no se ha pedido', () => {
  const goles = [{ quien: 'ellos', parte: 1, seg: 500 }, { quien: 'ellos', parte: 1, seg: 650 }]
  assert.ok(ids({ parte: 1, seg: 700, ellos: 2, goles }).includes('tm-racha'))
  assert.ok(!ids({ parte: 1, seg: 700, ellos: 2, goles, tmNos: true }).includes('tm-racha'))
  assert.ok(ids({ parte: 2, seg: 1150, nos: 2, ellos: 2 }).includes('tm-final'))
})

test('portero-jugador: perdiendo de 1 con 3 minutos o de 2 con 5', () => {
  assert.ok(ids({ parte: 2, seg: 1020, nos: 1, ellos: 2 }).includes('5x4'))
  assert.ok(!ids({ parte: 2, seg: 900, nos: 1, ellos: 2 }).includes('5x4'))
  assert.ok(ids({ parte: 2, seg: 900, nos: 1, ellos: 3 }).includes('5x4'))
  assert.ok(!ids({ parte: 1, seg: 1100, nos: 1, ellos: 2 }).includes('5x4'))
  assert.ok(ids({ parte: 2, seg: 1000, nos: 3, ellos: 2 }).includes('defender-5x4'))
})
