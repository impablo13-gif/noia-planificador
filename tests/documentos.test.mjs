import test from 'node:test'
import assert from 'node:assert/strict'
import { adjuntosDeLaApp, filtrarDocumentos, documentosPorCaducar } from '../src/documentos.js'

test('índice de adjuntos repartidos por la app', () => {
  const a = adjuntosDeLaApp({
    opponents: [{ id: 'r', name: 'Rival', scoutingFileIds: ['f1', 'f2'] }],
    matches: [{ date: '2026-11-21', opponentId: 'r', reportFileIds: ['f3'] }, { date: '2026-10-01', opponentId: 'r', reportFileId: 'f4' }],
    players: [{ nombre: 'A', fichaFederativaFileId: 'f5' }, { nombre: 'B' }],
    overrides: { '2026-11-23': { sessionFileId: 'f6' }, '2026-11-24': { note: 'x' } },
    tareas: [{ nombre: 'Rondo', fotoFileId: 'f7' }],
  })
  assert.deepEqual(a.map((x) => x.fileId).sort(), ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'])
  assert.equal(a.find((x) => x.fileId === 'f3').donde, '2026-11-21 vs Rival')
})

test('filtro y caducidades', () => {
  const docs = [
    { id: 1, nombre: 'Seguro desplazamientos', carpeta: 'Club', etiquetas: ['seguro'], fecha: '2026-09-01', caduca: '2026-12-01' },
    { id: 2, nombre: 'Acta J10', carpeta: 'Federación y actas', etiquetas: [], fecha: '2026-11-21' },
  ]
  assert.equal(filtrarDocumentos(docs, { texto: 'acta' }).length, 1)
  assert.equal(filtrarDocumentos(docs, { etiqueta: 'seguro' })[0].id, 1)
  assert.equal(filtrarDocumentos(docs, {})[0].id, 2)
  assert.deepEqual(documentosPorCaducar(docs, '2026-11-21').map((d) => [d.id, d.dias]), [[1, 10]])
})
