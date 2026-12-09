import test from 'node:test'
import assert from 'node:assert/strict'
import { fusionarValor, fusionarAlmacen } from '../src/sincronizar.js'
import { calcularAvisos, avisosIcs } from '../src/avisosProgramados.js'

test('fusión: listas por id con la versión más reciente, objetos y listas simples', () => {
  const local = [{ id: 'a', n: 1, updatedAt: '2026-11-20T10:00' }, { id: 'b', n: 1 }]
  const remoto = [{ id: 'a', n: 2, updatedAt: '2026-11-21T10:00' }, { id: 'b', n: 2 }, { id: 'c', n: 1 }]
  const st = { nuevos: 0, actualizados: 0 }
  const r = fusionarValor(local, remoto, st)
  assert.deepEqual(r.map((x) => [x.id, x.n]), [['a', 2], ['b', 1], ['c', 1]])
  assert.deepEqual(st, { nuevos: 1, actualizados: 1 })
  assert.deepEqual(fusionarValor({ '2026-11-01': { estados: { p: 'presente' } } }, { '2026-11-02': { estados: { p: 'falta' } }, '2026-11-01': { estados: { q: 'falta' } } }), { '2026-11-01': { estados: { p: 'presente', q: 'falta' } }, '2026-11-02': { estados: { p: 'falta' } } })
  assert.deepEqual(fusionarValor(['x'], ['x', 'y']), ['x', 'y'])
  assert.equal(fusionarValor({ nombre: 'Local' }, { nombre: 'Remoto' }).nombre, 'Local')
})

test('fusión de almacén completo', () => {
  const { almacen, stats } = fusionarAlmacen({ k1: JSON.stringify([{ id: 'a' }]), k2: '"x"' }, { k1: JSON.stringify([{ id: 'b' }]), k3: '[1]', k4: 'roto{' })
  assert.equal(JSON.parse(almacen.k1).length, 2)
  assert.equal(almacen.k3, '[1]')
  assert.equal(almacen.k4, undefined)
  assert.equal(stats.claves, 2)
})

test('avisos programados y .ics con alarma', () => {
  const av = calcularAvisos({ hoy: '2026-11-20', partidos: [{ id: 'p1', date: '2026-11-22', rival: 'X', convocado: false }], entrenos: ['2026-11-20', '2026-11-30'], pendientes: [{ id: 't', titulo: 'Llamar', fecha: '2026-11-21' }] }, { rpe: { activo: true, hora: '22:00' } }, 7)
  const ids = av.map((a) => a.id)
  assert.ok(ids.includes('conv-p1') && ids.includes('part-p1') && ids.includes('rpe-2026-11-20') && ids.includes('pend-t') && ids.includes('rev-2026-11-22'))
  assert.ok(!ids.includes('rpe-2026-11-30'))
  assert.equal(av.find((a) => a.id === 'rpe-2026-11-20').cuando, '2026-11-20T22:00:00')
  const sinConv = calcularAvisos({ hoy: '2026-11-20', partidos: [{ id: 'p1', date: '2026-11-22', rival: 'X', convocado: true }] }, {}, 7)
  assert.ok(!sinConv.some((a) => a.id === 'conv-p1'))
  const ics = avisosIcs(av.slice(0, 2))
  assert.match(ics, /BEGIN:VALARM\r\nACTION:DISPLAY/)
  assert.match(ics, /DTSTART:20261120T220000/)
})
