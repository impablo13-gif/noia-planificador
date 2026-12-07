import test from 'node:test'
import assert from 'node:assert/strict'
import { datosCartel, dibujarCartel } from '../src/cartel.js'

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

test('con plantilla no se redibujan título ni escudo', () => {
  const pintar = (opciones) => {
    const textos = []
    let imagenes = 0
    const ctx = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'fillText' ? (t) => textos.push(t) : k === 'drawImage' ? () => imagenes++ : k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: (o, k, v) => ((o[k] = v), true) })
    dibujarCartel({ getContext: () => ctx }, { partido: 'J1', cuando: 'x', columnas: [[], []] }, opciones)
    return { titulo: textos.includes('CONVOCATORIA'), imagenes }
  }
  const img = { width: 10, height: 10 }
  assert.deepEqual(pintar({ fondo: img, escudo: img, plantilla: true }), { titulo: false, imagenes: 1 })
  assert.deepEqual(pintar({ fondo: img, escudo: img }), { titulo: true, imagenes: 2 })
})
