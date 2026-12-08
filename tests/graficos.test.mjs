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
