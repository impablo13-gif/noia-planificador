import test from 'node:test'
import assert from 'node:assert/strict'
import { entradaDe, buscar, fragmento, esTexto, extension } from '../src/indiceCarpetas.js'

const e = (o) => entradaDe(o)
const lista = [
  e({ ruta: 'Docs/Actas/Acta jornada 3.pdf', nombre: 'Acta jornada 3.pdf', modificado: 10 }),
  e({ ruta: 'Docs/Notas/rival.md', nombre: 'rival.md', modificado: 20, texto: 'El Pívot rival juega con presión alta tras pérdida' }),
  e({ ruta: 'Docs/Seguro.docx', nombre: 'Seguro.docx', modificado: 30 }),
]

test('extensión y tipo texto', () => {
  assert.equal(extension('a.b.PDF'), 'pdf')
  assert.equal(extension('sinext'), '')
  assert.ok(esTexto('x.MD'))
  assert.ok(!esTexto('x.pdf'))
})

test('buscar sin acentos ni mayúsculas, todas las palabras', () => {
  assert.equal(buscar(lista, 'ACTA jornada').length, 1)
  assert.equal(buscar(lista, 'pivot presion')[0].nombre, 'rival.md')
  assert.equal(buscar(lista, 'pivot zzz').length, 0)
})

test('buscar vacío no devuelve todo; filtro por extensión sí', () => {
  assert.deepEqual(buscar(lista, ''), [])
  assert.equal(buscar(lista, '', { ext: 'docx' }).length, 1)
})

test('coincidencia en nombre va primero y luego lo más reciente', () => {
  const l = [e({ ruta: 'a/rival/x.pdf', nombre: 'x.pdf', modificado: 99 }), e({ ruta: 'a/rival.md', nombre: 'rival.md', modificado: 1 })]
  assert.equal(buscar(l, 'rival')[0].nombre, 'rival.md')
})

test('fragmento rodea la palabra', () => {
  assert.match(fragmento(lista[1], 'presion'), /presión alta/)
  assert.equal(fragmento(lista[0], 'acta'), '')
})
