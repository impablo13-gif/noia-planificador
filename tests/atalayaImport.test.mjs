import test from 'node:test'
import assert from 'node:assert/strict'
import { esAnalisisAtalaya, emparejar, resumirAnalisis } from '../src/atalayaImport.js'

const plantilla = [{ id: 'n1', nombre: 'Íker Pérez', dorsal: 1 }, { id: 'n7', nombre: 'Hugo Martínez', dorsal: 7 }, { id: 'n10', nombre: 'Leo', dorsal: 10 }]
const json = {
  formato: 'longonoia-proyecto',
  proyecto: {
    name: 'J10 vs Coruxo',
    teams: { a: 'Juvenil', b: 'Coruxo' },
    players: [{ id: 'a1', name: 'Iker', number: '1' }, { id: 'a7', name: 'Hugo', number: '7' }, { id: 'ax', name: 'Desconocido', number: '99' }],
    events: [
      { label: 'Tiro', time: 10, playerIds: ['a7'] },
      { label: 'Tiro', time: 20, playerId: 'a7' },
      { label: 'Perdida', time: 30, playerIds: ['a7', 'a1'] },
      { label: 'Parada', time: 40, playerIds: ['a1'] },
      { label: 'Robo', time: 50, playerIds: ['ax'] },
      { label: 'Corner', time: 60 },
    ],
  },
}

test('reconoce el formato de Atalaya', () => {
  assert.equal(esAnalisisAtalaya(json), true)
  assert.equal(esAnalisisAtalaya({ formato: 'otro' }), false)
})

test('empareja por dorsal y nombre parecido, o por nombre exacto', () => {
  assert.equal(emparejar({ name: 'Hugo', number: '7' }, plantilla), 'n7')
  assert.equal(emparejar({ name: 'iker perez', number: '' }, plantilla), 'n1')
  assert.equal(emparejar({ name: 'Otro', number: '10' }, plantilla), 'n10')
  assert.equal(emparejar({ name: 'Nadie', number: '55' }, plantilla), null)
})

test('resume jugadas por jugador emparejado y lista los que no se encuentran', () => {
  const r = resumirAnalisis(json, plantilla)
  assert.equal(r.jugadas, 6)
  assert.deepEqual(r.porJugador.n7, { Tiro: 2, Perdida: 1 })
  assert.deepEqual(r.porJugador.n1, { Perdida: 1, Parada: 1 })
  assert.equal(r.totales.Corner, 1)
  assert.deepEqual(r.sinEmparejar, ['99 Desconocido'])
})

test('guarda jugadas compactas con parte cuando están marcados los inicios', () => {
  const conPartes = { ...json, proyecto: { ...json.proyecto, npaSync: { halves: { 1: { start: 0 }, 2: { start: 35 } } } } }
  const r = resumirAnalisis(conPartes, plantilla)
  assert.equal(r.conPartes, true)
  assert.deepEqual(r.eventos.map((e) => e.h), [1, 1, 1, 2, 2, 2])
  assert.deepEqual(r.eventos[2].p, ['n7', 'n1'])
  assert.equal(resumirAnalisis(json, plantilla).eventos[0].h, null)
})
