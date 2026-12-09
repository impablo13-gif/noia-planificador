import test from 'node:test'
import assert from 'node:assert/strict'
import { lesionesDeRegion, estadoRegion, zonasFrecuentes, ZONAS_LESION } from '../src/cuerpoLesiones.js'

const inj = [
  { id: 'a', zona: 'Isquios', lado: 'Derecho', estado: 'Activa' },
  { id: 'b', zona: 'Isquios', lado: 'Izquierdo', estado: 'De alta' },
  { id: 'c', zona: 'Tobillo', estado: 'En recuperación' },
  { id: 'd', zona: 'Espalda', estado: 'De alta' },
  { id: 'e', zona: 'Isquios', lado: 'Derecho', estado: 'De alta' },
]

test('una región solo recoge las lesiones de su lado; sin lado cuentan en ambos', () => {
  assert.deepEqual(lesionesDeRegion(inj, 'Isquios', 'Derecho').map((i) => i.id), ['a', 'e'])
  assert.deepEqual(lesionesDeRegion(inj, 'Isquios', 'Izquierdo').map((i) => i.id), ['b'])
  assert.equal(lesionesDeRegion(inj, 'Tobillo', 'Derecho').length, 1)
  assert.equal(lesionesDeRegion(inj, 'Tobillo', 'Izquierdo').length, 1)
  assert.equal(lesionesDeRegion(inj, 'Espalda').length, 1)
})

test('el estado de la región es el peor de sus lesiones', () => {
  assert.equal(estadoRegion(inj, 'Isquios', 'Derecho').estado, 'activa')
  assert.equal(estadoRegion(inj, 'Isquios', 'Derecho').altas, 1)
  assert.equal(estadoRegion(inj, 'Tobillo', 'Derecho').estado, 'recuperacion')
  assert.equal(estadoRegion(inj, 'Espalda').estado, 'alta')
  assert.equal(estadoRegion(inj, 'Cuello').estado, 'ninguna')
})

test('soloActuales ignora las altas', () => {
  assert.equal(estadoRegion(inj, 'Espalda', null, { soloActuales: true }).estado, 'ninguna')
  assert.equal(estadoRegion(inj, 'Isquios', 'Izquierdo', { soloActuales: true }).total, 0)
})

test('zonas frecuentes ordenadas por repeticiones', () => {
  assert.deepEqual(zonasFrecuentes(inj, 2), [{ zona: 'Isquios', n: 3 }, { zona: 'Espalda', n: 1 }])
})

test('las zonas antiguas siguen disponibles', () => {
  ;['Muslo', 'Isquios', 'Gemelo', 'Rodilla', 'Tobillo', 'Espalda', 'Hombro', 'Ingle', 'Otra'].forEach((z) => assert.ok(ZONAS_LESION.includes(z), z))
})
