import test from 'node:test'
import assert from 'node:assert/strict'
import { partir, unir, huella, decidir, idDoc } from '../src/nubeLogica.js'

test('trocear y recomponer valores grandes', () => {
  const s = 'x'.repeat(2500)
  const t = partir(s, 1000)
  assert.equal(t.length, 3)
  assert.equal(unir(t), s)
  assert.deepEqual(partir('corto', 1000), ['corto'])
})

test('huella cambia con el contenido', () => {
  assert.equal(huella('[1,2]'), huella('[1,2]'))
  assert.notEqual(huella('[1,2]'), huella('[1,3]'))
})

test('decidir subir, bajar, fusionar o igual', () => {
  const base = huella('a')
  assert.equal(decidir({ local: 'a', remoto: null }), 'subir')
  assert.equal(decidir({ local: null, remoto: 'a' }), 'bajar')
  assert.equal(decidir({ local: 'a', remoto: 'a' }), 'igual')
  assert.equal(decidir({ local: 'a', remoto: 'b', base }), 'bajar')
  assert.equal(decidir({ local: 'b', remoto: 'a', base }), 'subir')
  assert.equal(decidir({ local: 'b', remoto: 'c', base }), 'fusionar')
  assert.equal(decidir({ local: 'a', remoto: 'b' }), 'fusionar')
  assert.equal(idDoc('noia-plan:x/y'), 'noia-plan:x_y')
})
