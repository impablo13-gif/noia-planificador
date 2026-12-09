import test from 'node:test'
import assert from 'node:assert/strict'
import { estadoEn, duracionTotal, formatoReloj } from '../src/cronometro.js'

const cfg = { series: 3, trabajo: 30, pausa: 10 }

test('fases del intervalo y sin pausa tras la última serie', () => {
  assert.equal(estadoEn(cfg, 0).fase, 'preparacion')
  assert.deepEqual(estadoEn(cfg, 5), { fase: 'trabajo', serie: 1, series: 3, restante: 30 })
  assert.equal(estadoEn(cfg, 35).fase, 'pausa')
  assert.equal(estadoEn(cfg, 45).serie, 2)
  assert.equal(estadoEn(cfg, 5 + 30 * 3 + 10 * 2 - 1).fase, 'trabajo')
  assert.equal(estadoEn(cfg, duracionTotal(cfg)).fase, 'fin')
  assert.equal(duracionTotal(cfg), 115)
})

test('formato de reloj', () => {
  assert.equal(formatoReloj(185), '3:05')
  assert.equal(formatoReloj(0.4), '0:01')
  assert.equal(formatoReloj(-2), '0:00')
})
