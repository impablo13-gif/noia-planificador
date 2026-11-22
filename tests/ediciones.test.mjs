import test from 'node:test'
import assert from 'node:assert/strict'
import { EDICIONES, GRUPOS, disponible, edicionMinima, filtrarNavegacion, filtrarSubsecciones, tieneFuncion } from '../src/ediciones.js'
import { ALL_SECTIONS, NAV_GROUPS, SUBSECCIONES } from '../src/navigation.js'

const ed = (id) => EDICIONES.find((e) => e.id === id)

test('cada pantalla pertenece a un solo grupo', () => {
  const vistos = Object.values(GRUPOS).flat()
  assert.equal(new Set(vistos).size, vistos.length)
  const sinGrupo = ALL_SECTIONS.map((s) => s.id).filter((id) => !vistos.includes(id))
  assert.deepEqual(sinGrupo, [])
})

test('ediciones: qué incluye cada una', () => {
  assert.equal(disponible('juego', ed('esencial')), false)
  assert.equal(disponible('juego', ed('completo')), true)
  assert.equal(disponible('juego', ed('completo-sin-quinteto')), false)
  assert.equal(disponible('clips', ed('completo-sin-atalaya')), false)
  assert.equal(disponible('diario', ed('completo')), false)
  assert.equal(disponible('diario', ed('pack')), true)
  assert.equal(tieneFuncion('atalaya', ed('completo-sin-quinteto')), true)
  assert.equal(edicionMinima('diario').id, 'pack')
  assert.equal(edicionMinima('plantilla').id, 'esencial')
})

test('filtrado de menú y pestañas', () => {
  const nav = filtrarNavegacion(NAV_GROUPS, ed('esencial'))
  assert.ok(!nav.flatMap((g) => g.items).some((i) => i.id === 'estadisticas'))
  const subs = filtrarSubsecciones(SUBSECCIONES, ed('esencial'))
  assert.ok(!subs.plantilla.some((s) => s.id === 'comparar'))
  assert.ok(subs.plantilla.some((s) => s.id === 'plantilla'))
})
