import test from 'node:test'
import assert from 'node:assert/strict'
import { agruparPorVencimiento, interpretarFecha, limpiarTitulo, prioridadDeTexto, buscarNotas, ordenarPendientes } from '../src/pendientes.js'

test('agrupa por vencimiento y deja las hechas al final', () => {
  const g = agruparPorVencimiento([
    { id: 1, fecha: '2026-11-20' }, { id: 2, fecha: '2026-11-21' }, { id: 3, fecha: '2026-11-25' },
    { id: 4, fecha: '2026-12-20' }, { id: 5 }, { id: 6, fecha: '2026-11-21', estado: 'hecha' },
  ], '2026-11-21')
  assert.deepEqual(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((x) => x.id)])), { vencidas: [1], hoy: [2], semana: [3], despues: [4], sinFecha: [5], hechas: [6] })
})

test('a igual fecha manda la prioridad', () => {
  assert.deepEqual(ordenarPendientes([{ id: 'b', fecha: '2026-11-22', prioridad: 'baja' }, { id: 'a', fecha: '2026-11-22', prioridad: 'alta' }]).map((t) => t.id), ['a', 'b'])
})

test('fechas y prioridad escritas deprisa (sábado 21/11/2026)', () => {
  assert.equal(interpretarFecha('revisar vídeo mañana', '2026-11-21'), '2026-11-22')
  assert.equal(interpretarFecha('llamar el lunes', '2026-11-21'), '2026-11-23')
  assert.equal(interpretarFecha('test físico el sábado', '2026-11-21'), '2026-11-28')
  assert.equal(interpretarFecha('en 3 días', '2026-11-21'), '2026-11-24')
  assert.equal(interpretarFecha('sin fecha', '2026-11-21'), '')
  assert.equal(limpiarTitulo('Revisar vídeo del Coruxo mañana !alta'), 'Revisar vídeo del Coruxo')
  assert.equal(prioridadDeTexto('algo !alta'), 'alta')
})

test('búsqueda de notas por texto y etiquetas, fijadas primero', () => {
  const n = [
    { id: 1, titulo: 'Salida de presión', texto: 'Ante presión alta, 4-0', etiquetas: ['salida'], tipo: 'decision', actualizado: '2026-10-01' },
    { id: 2, titulo: 'Idea ABP', texto: 'Banda corta', etiquetas: [], tipo: 'idea', actualizado: '2026-11-01', fijada: true },
  ]
  assert.deepEqual(buscarNotas(n, 'presión').map((x) => x.id), [1])
  assert.deepEqual(buscarNotas(n, '', 'decision').map((x) => x.id), [1])
  assert.deepEqual(buscarNotas(n, '').map((x) => x.id), [2, 1])
})
