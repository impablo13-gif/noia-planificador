import test from 'node:test'
import assert from 'node:assert/strict'
import { extraer, analizarTarea, analizarBanco, buscarTareas, conceptosDeConsulta, relacionadas, carenciasBanco, quitarDuplicados } from '../src/tareasConocimiento.js'

const rondo = { id: 'r', nombre: 'Rondo 4 vs 1', descripcion: 'Rondo 4 vs 1 a un toque en 8 x 8 m. 3 series de 2 minutos', momento: 'Calentamiento' }
const partido = { id: 'p', nombre: 'TJ 5 vs 5 + porteros en 40 x 20 m', objetivo: 'presión alta y transición defensiva', descripcion: 'Al robar en campo rival, gol vale doble. Si pierde, repliegue.' }
const posesion = { id: 'x', nombre: '4 vs 4 + 2 comodines en 20 x 20', objetivo: 'finalización', descripcion: 'Posesión sin porterías' }
const analitica = { id: 'a', nombre: 'Pase y control 2 vs 0', descripcion: 'Pases por parejas', objetivo: 'pase' }

test('extracción: número, comodines, espacio, duración y lo que no consta', () => {
  const e = extraer(posesion)
  assert.deepEqual(e.enfrentamiento, { a: 4, b: 4 })
  assert.equal(e.comodines, 2)
  assert.deepEqual(e.espacio, { largo: 20, ancho: 20 })
  assert.ok(e.noConsta.includes('duración'))
  assert.equal(extraer(rondo).duracionMin, 2)
  assert.deepEqual(extraer({ nombre: 'Algo' }).noConsta, ['número de jugadores', 'dimensiones del espacio', 'duración', 'objetivo declarado'])
})

test('mecanismos: los condicionantes explican qué se trabaja', () => {
  const a = analizarTarea(rondo)
  const ids = a.condicionantes.map((c) => c.id)
  assert.ok(ids.includes('superioridad') && ids.includes('espacio-reducido') && ids.includes('toques'))
  assert.ok(a.provocados.includes('conservacion'))
  assert.equal(a.metodologia.tipo, 'Juego de posición o posesión')
  const p = analizarTarea(partido)
  assert.ok(p.condicionantes.some((c) => c.id === 'transiciones') && p.condicionantes.some((c) => c.id === 'premio'))
  assert.equal(p.metodologia.transferencia, 'Alta')
})

test('evaluación: distingue lo que pretende de lo que provoca', () => {
  const a = analizarTarea(posesion)
  assert.ok(a.evaluacion.riesgos.some((r) => /finalizaci/.test(r)), 'dice finalización pero no hay portería')
  assert.ok(a.evaluacion.limitaciones.some((l) => /Sin portería/.test(l)))
  assert.equal(analizarTarea(analitica).metodologia.tipo, 'Analítica (sin oposición)')
  assert.ok(analizarTarea(rondo).variantes.some((v) => v.tipo === 'Más compleja'))
})

test('búsqueda por conceptos aunque no se usen las palabras de la ficha', () => {
  assert.ok(conceptosDeConsulta('mejorar la agresividad defensiva en la trayectoria').includes('presion'))
  const r = buscarTareas([rondo, partido, posesion, analitica], 'agresividad defensiva al recuperar')
  assert.equal(r[0].tarea.id, 'p')
  assert.ok(r[0].razones.length > 0)
})

test('relaciones, progresión y carencias del banco', () => {
  const mapa = analizarBanco([rondo, partido, posesion, analitica, { id: 'q', nombre: '3 vs 3 + porteros 20 x 20', objetivo: 'presión', descripcion: 'al robar ataca' }])
  const todas = [...mapa.values()]
  const rel = relacionadas(mapa.get('p'), todas)
  assert.equal(rel.principal, 'presion')
  assert.ok(rel.progresion.length >= 2)
  assert.ok(rel.progresion[0].metodologia.representatividad <= rel.progresion[rel.progresion.length - 1].metodologia.representatividad)
  const c = carenciasBanco(todas)
  assert.equal(c.total, 5)
  assert.ok(Array.isArray(c.avisos))
})

test('salir ante presión es atacar, no presionar; las medidas no son jugadores', async () => {
  const { conceptosDeConsulta, extraer } = await import('../src/tareasConocimiento.js')
  const c = conceptosDeConsulta('qué tareas para salir ante presión 1-2-1')
  assert.ok(c.includes('salida-presion'))
  assert.ok(!c.includes('presion'))
  assert.equal(extraer({ nombre: '40X20 trabajo pivot-cierre zona delimitada' }).enfrentamiento, null)
  assert.deepEqual(extraer({ nombre: '40X20 4 vs 4 + porteros' }).enfrentamiento, { a: 4, b: 4 })
})

test('búsqueda: manda lo escrito por el entrenador, prefijos del club y sin repetidas', () => {
  const t = [
    { id: 'a', nombre: '1X1 en eje pierna dominante', descripcion: 'Situaciones de 1X1 en banda' },
    { id: 'b', nombre: 'TJ 5 vs 5 + porteros en 28 x 20 m', descripcion: 'duelos y marcaje individual' },
    { id: 'c', nombre: 'PJ 5x4', descripcion: 'posesión con portero-jugador' },
    { id: 'd', nombre: 'SP y metemos 4', descripcion: 'iniciamos desde el portero' },
    { id: 'e', nombre: 'Salidas de presión con oposición pasiva', descripcion: 'iniciar el juego' },
    { id: 'f', nombre: 'Salidas de presión con oposición pasiva', descripcion: 'iniciar el juego' },
  ]
  assert.equal(buscarTareas(t, '1x1')[0].tarea.id, 'a')
  assert.equal(buscarTareas(t, '5x4')[0].tarea.id, 'c')
  const sp = buscarTareas(t, 'salir ante presión').map((x) => x.tarea.id)
  assert.ok(sp.includes('d') && sp.includes('e') && !sp.includes('f'))
  assert.ok(!analizarTarea(t[4]).declarados.includes('presion'))
  assert.equal(quitarDuplicados(t).length, 5)
  assert.equal(extraer({ nombre: 'AT Partido real en 40 x 20 m.' }).enfrentamiento.a, 5)
})
