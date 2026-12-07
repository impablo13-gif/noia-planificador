import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { extraerTexto, textoPdf } from '../src/docImport.js'
import { filtrarDocumentos } from '../src/documentos.js'

const pdfCon = (contenido) => {
  const datos = deflateSync(Buffer.from(contenido, 'latin1'))
  return Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n'), datos, Buffer.from('\nendstream\nendobj\n%%EOF')])
}

test('PDF con texto: Tj, TJ, acentos, escapes y saltos de línea', async () => {
  const B = String.fromCharCode(92)
  const buf = pdfCon('BT /F1 12 Tf 50 700 Td (Convocatoria sábado ' + B + '(Noia' + B + ')) Tj 0 -14 Td [(Salida) -300 (12:30 h)] TJ ET')
  const t = await textoPdf(buf)
  assert.equal(t, 'Convocatoria sábado (Noia)\nSalida 12:30 h')
})

test('PDF sin texto (escaneado) devuelve vacío; txt y csv se leen tal cual', async () => {
  assert.equal(await textoPdf(pdfCon('q 100 0 0 100 0 0 cm /Im0 Do Q')), '')
  assert.equal(await extraerTexto(Buffer.from('línea 1\nlínea 2'), 'notas.md'), 'línea 1\nlínea 2')
  assert.equal(await extraerTexto(Buffer.from('x'), 'foto.jpg'), '')
})

test('el buscador de documentos también mira dentro del texto leído', () => {
  const docs = [{ nombre: 'Acta 3', texto: 'sanción al jugador 7' }, { nombre: 'Otro', texto: '' }]
  assert.deepEqual(filtrarDocumentos(docs, { texto: 'sanción' }).map((d) => d.nombre), ['Acta 3'])
})
