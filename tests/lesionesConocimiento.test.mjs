import test from 'node:test'
import assert from 'node:assert/strict'
import { interpretarNombre, buscarLesiones, detectarLado, puntoDeZona, promptLesion, CATALOGO } from '../src/lesionesConocimiento.js'
import { FRENTE, ESPALDA } from '../src/cuerpoGeometria.js'
import { ZONAS_CUERPO } from '../src/cuerpoLesiones.js'

test('nombre escrito → zona, lado, tipo y punto', () => {
  const r = interpretarNombre('rotura de isquios izquierdo')
  assert.equal(r.zona, 'Isquios'); assert.equal(r.lado, 'Izquierdo'); assert.equal(r.tipo, 'Rotura fibrilar'); assert.equal(r.punto.v, 'E')
  assert.equal(interpretarNombre('esguince de tobillo derecho').zona, 'Tobillo')
  assert.equal(interpretarNombre('me duele el gemelo').zona, 'Gemelo')
  assert.equal(interpretarNombre('xyz'), null)
})
test('lado y búsqueda', () => {
  assert.equal(detectarLado('rodilla dcha'), 'Derecho')
  assert.equal(buscarLesiones('pubalgia')[0].id, 'pubalgia')
  assert.equal(buscarLesiones('calle').length, 0) // sin falsos positivos por subcadena
})
test('toda zona tiene región con centro y todas las fichas apuntan a zonas del mapa', () => {
  for (const z of ZONAS_CUERPO) assert.ok(puntoDeZona(z, 'Derecho'), z)
  for (const r of [...FRENTE, ...ESPALDA]) assert.ok(Array.isArray(r.c) && r.d, r.zona)
  for (const x of CATALOGO) assert.ok(ZONAS_CUERPO.includes(x.zona), x.id)
})
test('el prompt incluye la lesión y pide lenguaje sencillo', () => {
  const p = promptLesion({ lesion: { nombre: 'Rotura de isquiotibiales', zona: 'Isquios', lado: 'Izquierdo', estado: 'Activa' }, jugador: { nombre: 'Ana' } })
  assert.match(p, /Ana/); assert.match(p, /Rotura fibrilar|rotura/i); assert.doesNotMatch(p, /sin rotura clara/); assert.match(p, /formación sanitaria/)
})
