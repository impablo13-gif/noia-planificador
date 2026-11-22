import test from 'node:test'
import assert from 'node:assert/strict'
import { menuEsencial, pestanasEsenciales, usadoReciente } from '../src/menuAdaptativo.js'

const grupos = [{ label: 'A', items: [{ id: 'minexo' }, { id: 'mercado' }, { id: 'mesociclos' }] }, { label: 'B', items: [{ id: 'modelo' }] }]

test('menú esencial: esenciales, usados en el último mes, actual y fijadas', () => {
  const uso = { mercado: { n: 3, ultimo: '2026-11-10' }, modelo: { n: 1, ultimo: '2026-09-01' } }
  const r = menuEsencial(grupos, { uso, hoy: '2026-11-22' })
  assert.deepEqual(r.visibles[0].items.map((i) => i.id), ['minexo', 'mercado'])
  assert.deepEqual(r.mas.map((i) => i.id), ['mesociclos', 'modelo'])
  assert.equal(r.visibles.length, 1)
  const r2 = menuEsencial(grupos, { uso, hoy: '2026-11-22', actual: 'modelo', fijadas: ['mesociclos'] })
  assert.equal(r2.mas.length, 0)
  assert.equal(usadoReciente(uso, 'modelo', '2026-11-22'), false)
})

test('pestañas: la principal siempre y el resto según uso', () => {
  const subs = [{ id: 'plantilla' }, { id: 'comparar' }, { id: 'movimientos' }, { id: 'reparto' }]
  const r = pestanasEsenciales(subs, { uso: { reparto: { n: 1, ultimo: '2026-11-20' } }, hoy: '2026-11-22' })
  assert.deepEqual(r.visibles.map((s) => s.id), ['plantilla', 'movimientos', 'reparto'])
  assert.deepEqual(r.mas.map((s) => s.id), ['comparar'])
})
