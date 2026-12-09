import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NAV_GROUPS, SUBSECCIONES, ALL_SECTIONS, PADRE } from '../src/navigation.js'

const principales = NAV_GROUPS.flatMap((g) => g.items)
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('ids de navegación sin duplicados', () => {
  const ids = ALL_SECTIONS.map((s) => s.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('cada pestaña pertenece a una sola sección y la primera es la propia', () => {
  const vistos = new Map()
  for (const [padre, hijos] of Object.entries(SUBSECCIONES)) {
    assert.equal(hijos[0].id, padre, `la primera pestaña de ${padre} debe ser ella misma`)
    for (const h of hijos) {
      if (vistos.has(h.id)) assert.fail(`${h.id} está en ${vistos.get(h.id)} y en ${padre}`)
      vistos.set(h.id, padre)
    }
  }
  assert.equal(Object.keys(PADRE).length, vistos.size)
})

test('todas las secciones de menú existen como ruta y viceversa', () => {
  const rutas = new Set([...app.matchAll(/tab === '([^']+)'/g)].map((m) => m[1]))
  for (const s of ALL_SECTIONS) assert.ok(rutas.has(s.id), `${s.id} está en el menú pero App.jsx no la pinta`)
  const ids = new Set(ALL_SECTIONS.map((s) => s.id))
  for (const r of rutas) assert.ok(ids.has(r), `${r} se pinta pero no está en la navegación`)
})

test('el menú lateral se mantiene corto', () => {
  assert.ok(principales.length <= 18, `hay ${principales.length} entradas en el menú`)
})
