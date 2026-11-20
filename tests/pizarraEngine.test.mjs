import test from 'node:test'
import assert from 'node:assert/strict'
import { nuevaAccion, posicionEn, posicionesEnTiempo, avanzar, faseDesdeFlechas, duracionTotal, easeInOut } from '../src/pizarraEngine.js'

function conDosFases() {
  const a = nuevaAccion()
  a.fases.push({ id: 'f2', nombre: 'Fase 2', duracion: 2, posiciones: { a2: { x: 30, y: 3.5 } }, flechas: [], notas: [] })
  return a
}

test('una pieza sin posición en una fase hereda la de la fase anterior', () => {
  const a = conDosFases()
  assert.deepEqual(posicionEn(a, 1, 'a1'), posicionEn(a, 0, 'a1'))
  assert.deepEqual(posicionEn(a, 1, 'a2'), { x: 30, y: 3.5 })
})

test('la interpolación pasa por el punto medio a mitad de camino y respeta los extremos', () => {
  const a = conDosFases()
  assert.equal(posicionesEnTiempo(a, 0).a2.x, 24)
  assert.equal(posicionesEnTiempo(a, 1).a2.x, 30)
  assert.equal(posicionesEnTiempo(a, 0.5).a2.x, 27)
  assert.equal(easeInOut(0), 0)
  assert.equal(easeInOut(1), 1)
})

test('avanzar usa la duración del paso y no se pasa de la última fase', () => {
  const a = conDosFases()
  assert.equal(duracionTotal(a), 2)
  assert.equal(avanzar(a, 0, 1, 1), 0.5)
  assert.equal(avanzar(a, 0, 1, 2), 1)
  assert.equal(avanzar(a, 0, 10, 1), 1)
})

test('siguiente fase desde flechas mueve al jugador y el balón a la punta de su flecha', () => {
  const a = nuevaAccion()
  const ini = posicionEn(a, 0, 'a2')
  a.fases[0].flechas.push({ id: 'l1', tipo: 'desplazamiento', x1: ini.x + 0.5, y1: ini.y, x2: 33, y2: 4 })
  const bola = posicionEn(a, 0, 'ball')
  a.fases[0].flechas.push({ id: 'l2', tipo: 'pase', x1: bola.x, y1: bola.y, x2: 33, y2: 4 })
  const f = faseDesdeFlechas(a, 0)
  assert.deepEqual(f.posiciones.a2, { x: 33, y: 4 })
  assert.deepEqual(f.posiciones.ball, { x: 33, y: 4 })
  assert.equal(f.posiciones.a1, undefined, 'quien no tiene flecha no se mueve')
})

test('el balón solo se eleva (z) en desplazamientos largos', () => {
  const a = nuevaAccion()
  a.fases.push({ id: 'f2', nombre: '2', duracion: 1, posiciones: { ball: { x: 35, y: 10 } }, flechas: [], notas: [] })
  assert.ok(posicionesEnTiempo(a, 0.5).ball.z > 0)
  const b = nuevaAccion()
  b.fases.push({ id: 'f2', nombre: '2', duracion: 1, posiciones: { ball: { x: 20, y: 10 } }, flechas: [], notas: [] })
  assert.equal(posicionesEnTiempo(b, 0.5).ball.z, 0)
})
