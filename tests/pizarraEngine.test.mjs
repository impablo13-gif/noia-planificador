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

test('orientación corporal: al balón, al ataque con balón propio, o fijada a mano', async () => {
  const { orientacionPieza, nuevaAccion } = await import('../src/pizarraEngine.js')
  const a = nuevaAccion()
  const pos = { a1: { x: 10, y: 10 }, b1: { x: 30, y: 10 }, ball: { x: 20, y: 10 } }
  const pz = (id) => a.piezas.find((p) => p.id === id)
  assert.equal(orientacionPieza(a, pz('a1'), pos), 0)
  assert.ok(Math.abs(orientacionPieza(a, pz('b1'), pos) - Math.PI) < 1e-9)
  assert.ok(Math.abs(orientacionPieza(a, pz('b1'), { ...pos, ball: { x: 30.5, y: 10 } }) - Math.PI) < 1e-9)
  assert.ok(Math.abs(orientacionPieza(a, { ...pz('a1'), orientacion: 90 }, pos) - Math.PI / 2) < 1e-9)
})

test('vídeo: MP4 si el navegador lo graba, si no WebM', async () => {
  const { formatoVideo } = await import('../src/pizarraVideo.js')
  assert.deepEqual(formatoVideo((t) => t.startsWith('video/mp4')), { mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' })
  assert.deepEqual(formatoVideo((t) => t === 'video/webm'), { mimeType: 'video/webm', ext: 'webm' })
  assert.equal(formatoVideo((t) => t.includes('mp4a'), { audio: true }).ext, 'mp4')
})

test('estilos de ficha: normal sin brazos, orientada con brazos en diagonal, muñequito', async () => {
  const { siluetaFicha, figuraMuneco, estiloFichas } = await import('../src/pizarraEngine.js')
  assert.equal(siluetaFicha(1, 'normal').brazos.length, 0)
  const s = siluetaFicha(1)
  assert.equal(s.cuerpo, 'M 1 0 A 1 1 0 1 0 -1 0 A 1 1 0 1 0 1 0 Z')
  assert.equal(s.brazos.length, 2)
  assert.match(s.brazos[1], / 40 1 0 /)
  assert.match(s.brazos[0], / -40 1 0 /)
  assert.ok(figuraMuneco(1).cabeza.cy < 0)
  assert.equal(estiloFichas({}), 'orientada')
  assert.equal(estiloFichas({ estiloFichas: 'muneco' }), 'muneco')
})

test('colores: porteros con color propio y fichas con color personalizado', async () => {
  const { colorPieza, nuevaAccion, COLOR_PORTERO } = await import('../src/pizarraEngine.js')
  const a = nuevaAccion()
  const pz = (id) => a.piezas.find((p) => p.id === id)
  assert.equal(colorPieza(a, pz('a1')), a.colores.A)
  assert.equal(colorPieza(a, pz('a0')), COLOR_PORTERO.A)
  assert.equal(colorPieza({ ...a, colores: { ...a.colores, PB: '#000000' } }, pz('b0')), '#000000')
  assert.equal(colorPieza(a, { ...pz('b2'), color: '#123456' }), '#123456')
})

test('fondos de pista: parquet claro por defecto y trazos claros en fondos oscuros', async () => {
  const { fondoPista, coloresTrazo } = await import('../src/pizarraEngine.js')
  assert.equal(fondoPista({}).id, 'parquet')
  assert.equal(fondoPista({ fondo: 'azul' }).id, 'azul')
  assert.equal(coloresTrazo(fondoPista({ fondo: 'azul' })).flechas.desplazamiento, '#ffffff')
  assert.equal(coloresTrazo(fondoPista({})).flechas.desplazamiento, '#1f2937')
})
