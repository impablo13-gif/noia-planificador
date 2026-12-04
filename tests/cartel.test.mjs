import test from 'node:test'
import assert from 'node:assert/strict'
import { datosCartel } from '../src/cartel.js'

test('datos del cartel: orden por dorsal, dos columnas, capitán y portero', () => {
  const d = datosCartel({
    match: { date: '2026-12-06', time: '14:30', jornada: 12 },
    rival: 'Rival Ficticio',
    sede: { nombre: 'Pabellón Prueba' },
    capitan: 'b',
    convocados: [
      { id: 'c', dorsal: '', nombre: 'Sin Dorsal' },
      { id: 'b', dorsal: '10', nombre: 'Diez' },
      { id: 'a', dorsal: '1', nombre: 'Uno', posicion: 'Portero' },
    ],
  })
  assert.equal(d.partido, 'J12 Rival Ficticio')
  assert.equal(d.cuando, 'Domingo 06/12   14:30. Pabellón Prueba')
  assert.deepEqual(d.columnas.map((c) => c.map((j) => j.texto)), [['#1 Uno', '#10 Diez'], ['Sin Dorsal']])
  assert.equal(d.columnas[0][0].portero, true)
  assert.equal(d.columnas[0][1].capitan, true)
})
