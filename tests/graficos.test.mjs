import test from 'node:test'
import assert from 'node:assert/strict'
import { lunesDe, ultimasSemanas, serieAsistencia, serieRpe, resumenResultados } from '../src/graficos.js'

test('lunes y semanas', () => {
  assert.equal(lunesDe('2026-12-08'), '2026-12-07')
  assert.equal(lunesDe('2026-12-06'), '2026-11-30')
  assert.deepEqual(ultimasSemanas('2026-12-08', 3), ['2026-11-23', '2026-11-30', '2026-12-07'])
})

test('asistencia: solo cuenta presentes y ausencias; sin datos = null', () => {
  const a = { '2026-12-01': { estados: { 1: 'presente', 2: 'falta', 3: 'filial', 4: 'lesion_presente' } } }
  const s = serieAsistencia(a, '2026-12-08', 2)
  assert.equal(s[0].y, 67) // 2 de 3; el filial no cuenta
  assert.equal(s[1].y, null)
})

test('RPE medio semanal ignora registros sin RPE', () => {
  const s = serieRpe([{ fecha: '2026-12-08', rpe: 6 }, { fecha: '2026-12-09', rpe: 7 }, { fecha: '2026-12-09', rpe: null }], '2026-12-08', 1)
  assert.equal(s[0].y, 6.5)
  assert.equal(s[0].n, 2)
})

test('resultados: liga con marcador, amistosos y sin marcador fuera', () => {
  const r = resumenResultados([
    { fecha: '2026-10-01', jornada: 1, competicion: 'Liga', gf: 3, gc: 1 },
    { fecha: '2026-10-08', jornada: 2, competicion: 'Liga', gf: 2, gc: 2 },
    { fecha: '2026-10-15', competicion: 'Amistoso', gf: 9, gc: 0 },
    { fecha: '2026-10-22', jornada: 3, competicion: 'Liga', gf: null, gc: null },
  ])
  assert.deepEqual([r.g, r.e, r.p, r.gf, r.gc], [1, 1, 0, 5, 3])
  assert.deepEqual(r.puntos.map((p) => p.y), [3, 4])
})

import { contarPor, topBarras } from '../src/graficos.js'
test('contarPor agrupa, ordena y junta el resto en Otros', () => {
  const l = ['a', 'a', 'b', 'c', 'c', 'c', '', null, 'd'].map((contenido) => ({ contenido }))
  assert.deepEqual(contarPor(l, 'contenido', { max: 3 }).map((b) => [b.label, b.v]), [['c', 3], ['a', 2], ['Otros', 4]])
  assert.equal(contarPor([], 'x').length, 0)
})
test('topBarras descarta ceros y limita', () => {
  assert.deepEqual(topBarras([{ label: 'a', v: 0 }, { label: 'b', v: 2 }, { label: 'c', v: 5 }], 1).map((b) => b.label), ['c'])
})

import { lesionesPorMes, mediaDiasBaja } from '../src/graficos.js'
test('lesiones por mes y baja media', () => {
  const l = [{ fechaLesion: '2026-12-02' }, { fechaLesion: '2026-12-20' }, { fechaLesion: '2026-10-05' }, { fechaLesion: '2025-01-01' }, {}]
  const m = lesionesPorMes(l, '2026-12-09', 3)
  assert.deepEqual(m.map((b) => [b.label, b.v]), [['10/26', 1], ['11/26', 0], ['12/26', 2]])
  assert.equal(mediaDiasBaja([{ fechaLesion: '2026-11-01', fechaAltaReal: '2026-11-11' }, { fechaLesion: '2026-11-01', fechaAltaReal: '2026-11-21' }, { fechaLesion: '2026-11-01' }]).media, 15)
  assert.equal(mediaDiasBaja([{ fechaLesion: '2026-11-01' }]), null)
})

test('convocatoriasPorJugador cuenta convocados y titulares solo con convocatoria guardada', async () => {
  const { convocatoriasPorJugador } = await import('../src/graficos.js')
  const ps = [
    { date: '2026-10-01', convocatoria: { jugadores: ['a', 'b'], inicial: ['a'] } },
    { date: '2026-10-08', convocatoria: { jugadores: ['a'], inicial: [] } },
    { date: '2026-10-15' },
    { date: '2027-01-01', convocatoria: { jugadores: ['b'] } },
  ]
  const js = [{ id: 'a', nombre: 'Ana Ruiz' }, { id: 'b', nombre: 'Beto' }, { id: 'c', nombre: 'Cris' }]
  const r = convocatoriasPorJugador(ps, js, '2026-12-09')
  assert.equal(r.partidos, 2)
  assert.deepEqual(r.convocados, [{ label: 'Ana', v: 2 }, { label: 'Beto', v: 1 }])
  assert.deepEqual(r.titulares, [{ label: 'Ana', v: 1 }])
  assert.deepEqual(convocatoriasPorJugador([], js).convocados, [])
})
