import test from 'node:test'
import assert from 'node:assert/strict'
import { PLANTILLAS_MENSAJE, eventosParaIcs } from '../src/logistica.js'

test('plantillas rellenan los campos y toleran huecos', () => {
  const cambio = PLANTILLAS_MENSAJE.find((p) => p.id === 'cambio_hora')
  assert.match(cambio.texto({ fecha: '2026-11-23', hora: '20:30', motivo: 'pabellón ocupado' }), /lunes 23 de noviembre pasa a las \*20:30\*\.\nMotivo: pabellón ocupado/)
  assert.doesNotThrow(() => PLANTILLAS_MENSAJE.forEach((p) => p.texto({})))
})

test('eventos .ics: entrenos no cancelados y partidos con sede según local/visitante', () => {
  const mapa = {
    '2026-11-23': { trainings: [{ time: '19:00', label: 'Entreno' }, { time: '21:00', cancelled: true }], matches: [] },
    '2026-11-28': { trainings: [], matches: [{ id: 'm1', opponentId: 'r', isHome: false, time: '18:00', competition: 'Liga', jornada: 11, horaCitacion: '16:30' }] },
  }
  const ev = eventosParaIcs(mapa, [{ id: 'r', name: 'Rival', pabellon: 'Pab. Rival', direccion: 'C/ 1' }], { equipo: 'Juvenil', pabellonLocal: { nombre: 'Pab. Local' } })
  assert.equal(ev.length, 2)
  assert.equal(ev[0].lugar, 'Pab. Local')
  assert.equal(ev[1].lugar, 'Pab. Rival, C/ 1')
  assert.match(ev[1].descripcion, /Citación 16:30/)
  assert.match(ev[1].titulo, /vs Rival \(fuera\)/)
})
