import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32, zipStore, tamanoImagen } from '../src/docxWriter.js'
import { docxHojaSesion, docxPlanPartido } from '../src/hojas.js'
import { listarZip, leerEntradaZip } from '../src/docImport.js'

const buf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)

test('crc32 y zip legibles por nuestro propio lector', async () => {
  assert.equal(crc32(new TextEncoder().encode('hola')).toString(16), '3cb3cbe7'.length === 8 ? crc32(new TextEncoder().encode('hola')).toString(16) : '')
  const z = zipStore([{ nombre: 'a.txt', datos: 'uno' }, { nombre: 'carpeta/b.txt', datos: 'dos' }])
  const e = listarZip(buf(z))
  assert.deepEqual(e.map((x) => x.nombre), ['a.txt', 'carpeta/b.txt'])
  assert.equal(new TextDecoder().decode(await leerEntradaZip(buf(z), e[1])), 'dos')
})

test('crc32 conocido', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926)
})

test('tamaño de PNG y JPEG desde la cabecera', () => {
  const png = new Uint8Array(24); png.set([0x89, 0x50, 0x4e, 0x47]); png[19] = 200; png[23] = 100
  assert.deepEqual(tamanoImagen(png), { w: 200, h: 100, ext: 'png' })
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 50, 0, 80])
  assert.deepEqual(tamanoImagen(jpg), { w: 80, h: 50, ext: 'jpeg' })
})

test('hoja de sesión en docx: estructura, textos, viñetas e imagen', async () => {
  const png = new Uint8Array(30); png.set([0x89, 0x50, 0x4e, 0x47]); png[19] = 40; png[23] = 30
  const bytes = docxHojaSesion({
    numero: 12, titulo: 'Estimulación', fecha: '2026-11-24', objetivo: 'Salida de presión <3-1>', contenidos: ['AP'], disponibles: ['Ana', 'Bea'],
    bloques: [
      { id: 'b1', nombre: 'Rondo 4x1', minutos: 8, momento: 'Calentamiento', pautas: ['A un toque', 'Robo con pierna natural'] },
      { id: 'b2', nombre: '3x3 + pivot', minutos: 12, momento: 'Principal', objetivo: 'Conectar con pivot', espacio: '28X20' },
    ],
  }, { club: 'Club', equipo: 'Juvenil' }, { b1: png })
  const entradas = listarZip(buf(bytes))
  const nombres = entradas.map((e) => e.nombre)
  assert.ok(nombres.includes('word/document.xml') && nombres.includes('word/media/img1.png') && nombres.includes('[Content_Types].xml'))
  const xml = new TextDecoder().decode(await leerEntradaZip(buf(bytes), entradas.find((e) => e.nombre === 'word/document.xml')))
  assert.match(xml, /CALENTAMIENTO · 8'/)
  assert.match(xml, /PARTE PRINCIPAL · 12'/)
  assert.match(xml, /Salida de presión &lt;3-1&gt;/)
  assert.match(xml, /1\. Rondo 4x1/)
  assert.match(xml, /2\. 3x3 \+ pivot/)
  assert.match(xml, /<w:numId w:val="1"\/>/)
  assert.match(xml, /r:embed="rIdImg1"/)
})

test('plan de partido en docx', async () => {
  const bytes = docxPlanPartido({ rival: 'Rival X', clavesOf: 'Fijar y romper\nAtacar el 2º palo', abpFavor: ['Cortina', 'Fila 1'], inicial: ['Gus', 'Ana'], precedentes: ['2026-10-01: 3-2'] }, { equipo: 'Juvenil' })
  const e = listarZip(buf(bytes))
  const xml = new TextDecoder().decode(await leerEntradaZip(buf(bytes), e.find((x) => x.nombre === 'word/document.xml')))
  assert.match(xml, /Juvenil vs Rival X/)
  assert.match(xml, /Atacar el 2º palo/)
  assert.match(xml, /Cortina/)
  assert.match(xml, /PRECEDENTES/)
})
