import test from 'node:test'
import assert from 'node:assert/strict'
import { situacionTarjetas, repartoMinutos, mensajeConvocatoria, fechaLarga, debriefCompleto } from '../src/matchday.js'

test('ciclo de amarillas configurable', () => {
  assert.equal(situacionTarjetas(4, 0, 5).aUnaDeSancion, true)
  assert.equal(situacionTarjetas(5, 0, 5).cicloCumplido, true)
  assert.equal(situacionTarjetas(6, 0, 5).enCiclo, 1)
  assert.equal(situacionTarjetas(2, 0, 3).aUnaDeSancion, true)
  assert.equal(situacionTarjetas(0, 0, 5).cicloCumplido, false)
})

test('reparto de minutos marca a quien juega menos de la mitad de la media', () => {
  const r = repartoMinutos([{ id: 'a', minutos: 300 }, { id: 'b', minutos: 280 }, { id: 'c', minutos: 100 }, { id: 'd', minutos: 0 }])
  assert.equal(Math.round(r.media), 227)
  assert.deepEqual(r.filas.filter((f) => f.pocos).map((f) => f.id), ['c', 'd'], 'también quien no ha jugado nada')
  assert.equal(r.filas[0].id, 'a')
})

test('mensaje de convocatoria con citación, sede y lista', () => {
  const m = mensajeConvocatoria({
    match: { date: '2026-11-21', time: '18:00', horaCitacion: '16:45', competition: 'Liga', jornada: 7, isHome: false },
    rival: 'Rival FS', convocados: [{ nombre: 'Uno', dorsal: 1 }, { nombre: 'Dos', dorsal: '' }],
    sede: { nombre: 'Pabellón X', direccion: 'Calle 1' }, equipacion: 'Blanca', notas: '', equipo: 'Juvenil',
  })
  assert.match(m, /Sábado 21 de noviembre · partido a las 18:00/)
  assert.match(m, /Citación: 16:45/)
  assert.match(m, /Pabellón X — Calle 1/)
  assert.match(m, /Convocados \(2\)/)
  assert.match(m, /\n1\. Uno\n• Dos/)
  assert.equal(fechaLarga('2026-11-23'), 'lunes 23 de noviembre')
})

test('debrief vacío no cuenta como hecho', () => {
  assert.equal(debriefCompleto({ bien: ['', ''], mejorar: [''], foco: ' ' }), false)
  assert.equal(debriefCompleto({ bien: ['Presión alta'], mejorar: [], foco: '' }), true)
})

test('ciclo 0 = sin ciclo: registra amarillas pero no avisa ni sanciona', () => {
  const t = situacionTarjetas(7, 0, 0)
  assert.equal(t.amarillas, 7)
  assert.equal(t.aUnaDeSancion, false)
  assert.equal(t.cicloCumplido, false)
})
