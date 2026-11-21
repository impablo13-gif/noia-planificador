import test from 'node:test'
import assert from 'node:assert/strict'
import { nuevoCampo, normalizarValor, formatearValor, camposIncompletos } from '../src/camposPersonalizados.js'

test('normaliza según el tipo y descarta lo inválido', () => {
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'numero' }), '12,5'), 12.5)
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'numero' }), 'abc'), undefined)
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'escala', min: 1, max: 5 }), 7), undefined)
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'selector', opciones: ['Diestra', 'Zurda'] }), 'Zurda'), 'Zurda')
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'selector', opciones: ['Diestra'] }), 'Otra'), undefined)
  assert.deepEqual(normalizarValor(nuevoCampo({ tipo: 'etiquetas', opciones: ['a', 'b'] }), ['a', 'x']), ['a'])
  assert.equal(normalizarValor(nuevoCampo({ tipo: 'texto' }), ''), undefined)
})

test('formato legible y campos obligatorios sin rellenar', () => {
  const escala = nuevoCampo({ id: 'e', nombre: 'Concentración', tipo: 'escala', max: 10, obligatorio: true })
  const casilla = nuevoCampo({ id: 'k', nombre: 'Estudia', tipo: 'casilla', obligatorio: true })
  assert.equal(formatearValor(escala, 7), '7/10')
  assert.equal(formatearValor(casilla, false), 'No')
  assert.equal(formatearValor(nuevoCampo({ tipo: 'fecha' }), '2026-11-21'), '21/11/2026')
  assert.deepEqual(camposIncompletos([escala, casilla], {}).map((c) => c.id), ['e'])
  assert.deepEqual(camposIncompletos([escala], { e: 4 }), [])
})
