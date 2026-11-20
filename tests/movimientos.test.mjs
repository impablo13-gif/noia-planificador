import test from 'node:test'
import assert from 'node:assert/strict'
import { listaMovimientos, contadores, cargaExtraSemana } from '../src/movimientos.js'

const asistencia = {
  '2026-11-16': { estados: { p1: 'primer_equipo', p2: 'presente' } },
  '2026-11-17': { estados: { p1: 'primer_equipo', p3: 'juvenil_b' } },
  '2026-11-21': { estados: { p1: 'filial' } },
  '2026-08-01': { estados: { p1: 'primer_equipo' } },
}
const matches = [
  { id: 'm1', date: '2026-11-21', convocatoria: { externos: ['x1'] } },
]
const manuales = [{ id: 'k1', sentido: 'entra', externoId: 'x1', equipo: 'juvb', actividad: 'entreno', fecha: '2026-11-19' }]

test('une asistencia, convocatorias y registros manuales sin duplicar y respeta el inicio de temporada', () => {
  const movs = listaMovimientos({ asistencia, manuales, matches, desde: '2026-09-01' })
  assert.equal(movs.length, 6)
  assert.equal(movs[0].fecha, '2026-11-21')
  assert.ok(movs.some((m) => m.origen === 'asistencia' && m.playerId === 'p1' && m.actividad === 'partido' && m.equipo === 'filial'))
  assert.ok(!movs.some((m) => m.fecha === '2026-08-01'))
})

test('contadores por jugador propio y de fuera', () => {
  const { salidas, entradas } = contadores(listaMovimientos({ asistencia, manuales, matches, desde: '2026-09-01' }))
  assert.equal(salidas.p1.total, 3)
  assert.equal(salidas.p1.porEquipo.primer, 2)
  assert.equal(salidas.p1.partido, 1)
  assert.equal(salidas.p3.porEquipo.juvb, 1)
  assert.deepEqual({ t: entradas.x1.total, e: entradas.x1.entreno, p: entradas.x1.partido }, { t: 2, e: 1, p: 1 })
})

test('aviso de carga extra con 2 o más salidas en 7 días', () => {
  const movs = listaMovimientos({ asistencia, manuales, matches, desde: '2026-09-01' })
  assert.deepEqual(cargaExtraSemana(movs, '2026-11-21'), [{ playerId: 'p1', veces: 3 }])
})

import { cargaSemanalJugadores } from '../src/movimientos.js'

test('carga semanal: sábado con nosotros y domingo con el primer equipo = dos partidos en el finde', () => {
  const asis = {
    '2026-11-16': { estados: { p1: 'presente' } },
    '2026-11-17': { estados: { p1: 'presente' } },
    '2026-11-19': { estados: { p1: 'primer_equipo' } },
    '2026-11-21': { estados: { p1: 'presente' } },
  }
  const manual = [{ id: 'k', sentido: 'sale', playerId: 'p1', equipo: 'primer', actividad: 'partido', fecha: '2026-11-22' }]
  const movs = listaMovimientos({ asistencia: asis, manuales: manual, matches: [{ id: 'm', date: '2026-11-21' }], desde: '2026-09-01' })
  const [r] = cargaSemanalJugadores({ asistencia: asis, movs, fechasPartidoPropias: ['2026-11-21'], playerIds: ['p1'], diaISO: '2026-11-20', maxSesiones: 4 })
  assert.deepEqual([r.sesionesPropias, r.partidosPropios, r.sesionesFuera, r.partidosFuera], [2, 1, 1, 1])
  assert.equal(r.total, 5)
  assert.equal(r.dosPartidosFinde, true)
  assert.equal(r.partidosConsecutivos, true)
  assert.equal(r.excesoSesiones, true)
})
