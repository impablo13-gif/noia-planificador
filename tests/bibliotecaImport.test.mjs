import test from 'node:test'
import assert from 'node:assert/strict'
import { esBiblioteca, resumenBiblioteca, importarBiblioteca } from '../src/bibliotecaImport.js'

const json = {
  formato: 'nexo-biblioteca', version: 1,
  tareas: [
    { nombre: 'Rondo', contenido: 'TEC', momento: 'Calentamiento', pautas: ['A un toque'], imagen: 'data:image/jpeg;base64,AAEC' },
    { nombre: 'Ya existe', contenido: 'AP' },
  ],
  sesiones: [
    { titulo: 'S1', origen: 'S1.pdf', bloques: [{ nombre: 'rondo', duracion: 6, contenido: 'TEC', momento: 'Calentamiento', pautas: ['x'] }, { nombre: 'Partido', duracion: 10, contenido: 'RARO' }] },
    { titulo: 'S2', origen: 'repetida.pdf', bloques: [] },
  ],
}

test('detecta y resume la biblioteca', () => {
  assert.equal(esBiblioteca(json), true)
  assert.equal(esBiblioteca({ formato: 'otro' }), false)
  assert.deepEqual(resumenBiblioteca(json), { tareas: 2, conImagen: 1, sesiones: 2, bloques: 2, recursos: 0, origen: '' })
})

test('importa sin duplicar, guarda imágenes y enlaza bloques con tareas', async () => {
  const guardadas = []
  const r = await importarBiblioteca(json, {
    tareasExistentes: [{ id: 'e1', nombre: 'YA EXISTE' }],
    sesionesExistentes: [{ origen: 'repetida.pdf' }],
    guardarImagen: async (blob, nombre) => { guardadas.push([blob.size, nombre]); return `f${guardadas.length}` },
  })
  assert.equal(r.tareas.length, 1)
  assert.equal(r.tareas[0].fotoFileId, 'f1')
  assert.deepEqual(r.tareas[0].pautas, ['A un toque'])
  assert.equal(r.repetidas, 2)
  assert.equal(r.sesiones.length, 1)
  const s = r.sesiones[0]
  assert.equal(s.plantilla, true)
  assert.equal(s.bloques[0].tareaId, r.tareas[0].id)
  assert.equal(s.bloques[0].imagenFileId, 'f1')
  assert.equal(s.bloques[1].contenido, '')
  assert.deepEqual(s.contenidos, ['TEC'])
  assert.deepEqual(guardadas[0], [3, 'Rondo.jpg'])
})
