import test from 'node:test'
import assert from 'node:assert/strict'
import { progresoProyecto, diasRestantes } from '../src/proyectos.js'

test('progreso a partir de las tareas relacionadas con el proyecto', () => {
  const p = [
    { id: 1, estado: 'hecha', relacion: { tipo: 'proyecto', id: 'x' } },
    { id: 2, estado: 'pendiente', fecha: '2026-11-01', relacion: { tipo: 'proyecto', id: 'x' } },
    { id: 3, estado: 'pendiente', relacion: { tipo: 'proyecto', id: 'x' } },
    { id: 4, estado: 'hecha', relacion: { tipo: 'jugador', id: 'x' } },
    { id: 5, estado: 'hecha' },
  ]
  const r = progresoProyecto('x', p, '2026-11-21')
  assert.deepEqual([r.total, r.hechas, r.vencidas, r.pct], [3, 1, 1, 33])
  assert.equal(progresoProyecto('vacio', p, '2026-11-21').pct, 0)
})

test('días restantes hasta el plazo', () => {
  assert.equal(diasRestantes('2026-12-01', '2026-11-21'), 10)
  assert.equal(diasRestantes('2026-11-20', '2026-11-21'), -1)
  assert.equal(diasRestantes('', '2026-11-21'), null)
})
