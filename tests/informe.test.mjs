import test from 'node:test'
import assert from 'node:assert/strict'
import { rangoPeriodo, construirInforme, informeATexto } from '../src/informe.js'

test('rangos de semana, mes y temporada', () => {
  assert.deepEqual(rangoPeriodo('semana', '2026-11-21'), { desde: '2026-11-16', hasta: '2026-11-22' })
  assert.deepEqual(rangoPeriodo('mes', '2026-02-10'), { desde: '2026-02-01', hasta: '2026-02-28' })
  assert.deepEqual(rangoPeriodo('temporada', '2027-03-01'), { desde: '2026-07-01', hasta: '2027-06-30' })
})

test('informe con resultados, asistencia sin contar otros equipos, sesiones y salud', () => {
  const inf = construirInforme({
    desde: '2026-11-16', hasta: '2026-11-22',
    partidosNpa: [{ date: '2026-11-21', rivalName: 'Rival', teamGoals: 3, rivalScore: 1 }, { date: '2026-10-01', rivalName: 'Viejo', teamGoals: 0, rivalScore: 5 }],
    asistencia: { '2026-11-16': { estados: { a: 'presente', b: 'falta', c: 'primer_equipo' } }, '2026-11-17': { estados: { a: 'presente', b: 'presente' } } },
    sesiones: [{ fecha: '2026-11-16', duracion: 90, contenidos: ['AP'] }],
    injuries: [{ fechaLesion: '2026-11-18', estado: 'Activa' }],
    players: [{}, {}, {}],
  })
  assert.deepEqual(inf.balance, { v: 1, e: 0, d: 0, gf: 3, gc: 1 })
  assert.equal(inf.asistencia.porcentaje, 75)
  assert.equal(inf.entrenamiento.minutos, 90)
  assert.equal(inf.entrenamiento.reparto[0].label, 'Ataque posicional')
  assert.equal(inf.salud.nuevas, 1)
  const txt = informeATexto(inf, { titulo: 'Informe semanal', equipo: 'Juvenil' })
  assert.match(txt, /1V 0E 0D · 3 GF \/ 1 GC/)
  assert.match(txt, /75% de media en 2 días/)
})
