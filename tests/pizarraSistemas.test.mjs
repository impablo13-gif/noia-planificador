import test from 'node:test'
import assert from 'node:assert/strict'
import { PLANTILLAS_PIZARRA, accionDesdePlantilla, espejar, lineasDePase, sombras, bloqueDefensivo, poseedor, accionDesdeTracking } from '../src/pizarraSistemas.js'
import { validarAccion, posicionesFase } from '../src/pizarraEngine.js'

test('plantillas: sistemas, defensas y ABP (SE y SBC a favor y en contra) cargan como acciones válidas', () => {
  for (const id of ['3-1', '4-0', '2-2', '5x4', 'individual', 'zona-121', 'presion-112', 'presion-121', 'SE', 'SBC', 'SE-defensivo', 'SBC-defensivo']) {
    const a = accionDesdePlantilla(id)
    assert.ok(validarAccion(a), id)
    assert.equal(a.nombre, PLANTILLAS_PIZARRA[id].nombre)
  }
  const se = accionDesdePlantilla('SE')
  assert.ok(se.fases[0].flechas.length > 0, 'flechas automáticas entre fases')
  assert.ok(se.fases[0].flechas.every((f) => ['pase', 'desplazamiento'].includes(f.tipo)))
  assert.equal(accionDesdePlantilla('no-existe'), null)
})

test('espejar: cambia papeles y refleja la pista', () => {
  assert.deepEqual(espejar({ a2: { x: 39.7, y: 19.6 }, b0: { x: 38.5, y: 10 }, ball: { x: 39, y: 19 } }), { b2: { x: 0.3, y: 19.6 }, a0: { x: 1.5, y: 10 }, ball: { x: 1, y: 19 } })
  const sed = accionDesdePlantilla('SE-defensivo')
  const pos = posicionesFase(sed, 0)
  assert.ok(pos.ball.x < 2, 'el córner en contra se saca en nuestra portería')
})

test('ayudas visuales: poseedor, líneas abiertas/cerradas, sombras y bloque', () => {
  const a = accionDesdePlantilla('3-1')
  const pos = posicionesFase(a, 0)
  assert.equal(poseedor(a, pos).id, 'a1')
  const lineas = lineasDePase(a, pos)
  assert.equal(lineas.length, 3)
  const alPivot = lineas.find((l) => l.a === 'a4')
  assert.equal(alPivot.abierta, false, 'el pase al pívot lo tapa el rival del centro')
  assert.ok(lineas.some((l) => l.abierta))
  assert.equal(sombras(a, pos).length, 4)
  const bloque = bloqueDefensivo(a, pos)
  assert.equal(bloque.profundidad, 10)
  assert.equal(bloque.anchura, 9)
  assert.equal(bloque.avisos.length, 0, 'rombo compacto: sin huecos de más de 8 m')
  assert.equal(bloqueDefensivo(a, pos, { huecoMax: 6 }).avisos.length, 4)
})

test('tracking de Atalaya: tramo, 5 por equipo, una fase por segundo', () => {
  const frames = []
  for (let t = 0; t <= 4; t += 0.2) frames.push({ t: Math.round(t * 10) / 10, p: [[1, 10 + t, 5], [2, 12, 8], [7, 30, 10 + t], [9, null, null]] })
  const identity = { tracks: { 1: { player_id: 'p7', team: 'propio' }, 2: { player_id: 'p10', team: 'propio' }, 7: { player_id: 'r5', team: 'rival' } } }
  const a = accionDesdeTracking({ frames }, identity, { desde: 1, hasta: 3, cada: 1 })
  assert.ok(validarAccion(a))
  assert.deepEqual(a.piezas.map((p) => `${p.id}:${p.etiqueta}`), ['a0:7', 'a1:10', 'b0:5'])
  assert.deepEqual(a.fases.map((f) => f.nombre), ['1 s', '2 s', '3 s'])
  assert.deepEqual(a.fases[2].posiciones.a0, { x: 13, y: 5 })
  assert.equal(accionDesdeTracking({ frames }, identity, { desde: 50 }), null)
})
