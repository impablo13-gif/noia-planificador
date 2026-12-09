import test from 'node:test'
import assert from 'node:assert/strict'
import { temaEfectivo, aplicarMenu, bloquesPanel } from '../src/uiPrefs.js'

test('tema automático sigue al sistema', () => {
  assert.equal(temaEfectivo({ tema: 'auto' }, true), 'oscuro')
  assert.equal(temaEfectivo({ tema: 'auto' }, false), 'claro')
  assert.equal(temaEfectivo({ tema: 'claro' }, true), 'claro')
})

test('menú: oculta, reordena y conserva secciones nuevas', () => {
  const grupos = [{ label: 'A', items: [{ id: 'x' }, { id: 'y' }, { id: 'z' }] }, { label: 'B', items: [{ id: 'w' }] }]
  const r = aplicarMenu(grupos, { ocultas: ['w'], orden: ['z', 'x'] })
  assert.deepEqual(r.map((g) => g.label), ['A'])
  assert.deepEqual(r[0].items.map((i) => i.id), ['z', 'x', 'y'])
})

test('panel: añade bloques nuevos y descarta los que ya no existen', () => {
  const cat = [{ id: 'a' }, { id: 'b', porDefecto: false }, { id: 'c' }]
  assert.deepEqual(bloquesPanel(cat, [{ id: 'c', visible: false }, { id: 'viejo', visible: true }]), [{ id: 'c', visible: false }, { id: 'a', visible: true }, { id: 'b', visible: false }])
})
