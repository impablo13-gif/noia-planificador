import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildTaskPrompt, rankCatalog, orderLibrary } from '../src/taskPromptBuilder.js'
import { BIBLIOTECA_POR_DEFECTO } from '../src/bibliotecaLocal.js'
import { normalize, searchItems } from '../src/searchIndex.js'

const catalog = JSON.parse(readFileSync(new URL('../src/tareasCatalogoRfef.json', import.meta.url), 'utf8'))

test('las fichas de referencia salen del catálogo real y coinciden con el objetivo', () => {
  const refs = rankCatalog({ objetivo: 'superioridad 2x1 y repliegue', fase: 'TO' }, catalog)
  assert.ok(refs.length > 0)
  assert.ok(refs.every((t) => catalog.includes(t)), 'nunca inventa fichas')
  assert.ok(refs.some((t) => /2X1/i.test(t.nombre)))
})

test('el prompt cita rutas reales, las fichas con su PDF y las 9 instrucciones', () => {
  const config = { objetivo: 'Atacar defensa zonal', fase: 'AP', numTareas: 2 }
  const refs = rankCatalog(config, catalog)
  const p = buildTaskPrompt(config, BIBLIOTECA_POR_DEFECTO, refs, { equipo: 'Juvenil' })
  assert.ok(p.includes('E:\\METODOLOGÍA\\TAREAS'))
  assert.match(p, /diseñar 2 tareas/)
  for (let i = 1; i <= 9; i++) assert.ok(p.includes(`\n${i}. `), `instrucción ${i}`)
  refs.forEach((t) => assert.ok(p.includes(t.pdfFilename)))
  assert.match(p, /Original.*Adaptación.*Nueva/s)
})

test('para porteros la carpeta del curso de porteros va antes que el resto', () => {
  const ordered = orderLibrary({ fase: 'POR' }, BIBLIOTECA_POR_DEFECTO)
  assert.equal(ordered[0].id, 'porteros')
})

test('la búsqueda ignora acentos y mayúsculas y exige todas las palabras', () => {
  const idx = [
    { kind: 'Jugador', title: 'Iván Pérez', haystack: normalize('Iván Pérez Ala'), titleNorm: normalize('Iván Pérez') },
    { kind: 'Rival', title: 'Pérez FS', haystack: normalize('Pérez FS'), titleNorm: normalize('Pérez FS') },
  ]
  assert.equal(searchItems(idx, 'perez ala').length, 1)
  assert.equal(searchItems(idx, 'PEREZ').length, 2)
  assert.equal(searchItems(idx, 'perez fs')[0].title, 'Pérez FS')
})

import { dividirTareas } from '../src/taskPromptBuilder.js'

test('divide una respuesta con varias tareas por encabezados', () => {
  const r = dividirTareas('Intro breve.\n## Tarea 1: Rondo 4x1 con pivot\nOrganización: 5 jugadores en 10x10, dos toques.\n## Tarea 2: 3x2 con repliegue\nDesarrollo: salen tres atacantes contra dos y repliega uno más.\n')
  assert.deepEqual(r.map((t) => t.nombre), ['Rondo 4x1 con pivot', '3x2 con repliegue'])
  assert.match(r[1].texto, /repliega/)
})

test('sin encabezados guarda una sola tarea con la primera línea como nombre', () => {
  const r = dividirTareas('Juego de posesión 4x4+2\nCon dos comodines exteriores y gol tras 6 pases.')
  assert.equal(r.length, 1)
  assert.equal(r[0].nombre, 'Juego de posesión 4x4+2')
})
