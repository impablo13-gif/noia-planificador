import test from 'node:test'
import assert from 'node:assert/strict'
import { profundidad, avisosDocumentos, proximaTemporada, edadEn } from '../src/plantillaGestion.js'

const players = [
  { id: 'g1', nombre: 'G1', posicion: 'Portero', fechaNacimiento: '2008-03-10', licenciaCaduca: '2026-11-10' },
  { id: 'c1', nombre: 'C1', posicion: 'Ala-Cierre', fechaNacimiento: '2009-12-31', reconocimientoCaduca: '2026-12-05', autorizacionMenor: true },
  { id: 'a1', nombre: 'A1', posicion: 'Ala', fechaNacimiento: '2010-06-01' },
  { id: 'p1', nombre: 'P1', posicion: 'Pívot' },
]

test('profundidad cuenta puestos mixtos y descuenta no disponibles', () => {
  const r = profundidad(players, { g1: 'no_disponible' })
  const por = Object.fromEntries(r.map((x) => [x.puesto, x]))
  assert.deepEqual([por.Portero.total, por.Portero.disponibles, por.Portero.faltan], [1, 0, 2])
  assert.equal(por.Cierre.total, 1)
  assert.equal(por.Ala.faltan, 3)
})

test('avisos de documentos: caducado, a punto de caducar y menor sin autorización', () => {
  const a = avisosDocumentos(players, '2026-11-21')
  assert.equal(a.find((x) => x.playerId === 'g1').estado, 'caducado')
  assert.equal(a.find((x) => x.playerId === 'c1').estado, 'pronto')
  assert.ok(a.some((x) => x.playerId === 'a1' && x.estado === 'falta'))
  assert.ok(!a.some((x) => x.playerId === 'c1' && x.estado === 'falta'))
})

test('próxima temporada con año mínimo configurable', () => {
  const r = proximaTemporada(players, 2009, '2027-07-01')
  assert.equal(r[0].player.id, 'g1')
  assert.equal(r[0].sale, true)
  assert.equal(r.find((x) => x.player.id === 'c1').sale, false)
  assert.equal(edadEn('2009-12-31', '2027-07-01'), 17)
})
