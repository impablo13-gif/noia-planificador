import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluarReglas } from '../src/automatizaciones.js'

const ctx = {
  hoy: '2026-11-23', // lunes
  partidos: [
    { id: 'p1', fecha: '2026-11-28', rival: 'Coruxo', conPostPartido: false },
    { id: 'p0', fecha: '2026-11-21', rival: 'Trepalio', conPostPartido: false },
    { id: 'pv', fecha: '2026-10-01', rival: 'Viejo', conPostPartido: false },
  ],
  entrenos: [{ fecha: '2026-11-24', preparada: false }, { fecha: '2026-11-26', preparada: true }],
  ultimoTest: '2026-09-01',
}
const r = (patch) => ({ id: 'r', activa: true, titulo: 'T', prioridad: 'media', ...patch })

test('antes del partido: dentro de la ventana, con relación al partido', () => {
  const a = evaluarReglas([r({ disparador: 'antes_partido', valor: 6, titulo: 'Scouting de {rival}' })], ctx)
  assert.equal(a.length, 1)
  assert.equal(a[0].titulo, 'Scouting de Coruxo')
  assert.equal(a[0].relacion.id, 'p1')
  assert.equal(a[0].fecha, '2026-11-23')
  assert.equal(evaluarReglas([r({ disparador: 'antes_partido', valor: 2 })], ctx).length, 0)
})

test('no se repite si la clave ya se ejecutó; desactivada no hace nada', () => {
  const regla = r({ disparador: 'antes_partido', valor: 6 })
  assert.equal(evaluarReglas([regla], ctx, new Set(['r|p1'])).length, 0)
  assert.equal(evaluarReglas([{ ...regla, activa: false }], ctx).length, 0)
})

test('post-partido solo para partidos de la última semana sin post-partido', () => {
  const a = evaluarReglas([r({ disparador: 'despues_partido', titulo: 'Post vs {rival}' })], ctx)
  assert.deepEqual(a.map((x) => x.titulo), ['Post vs Trepalio'])
})

test('entreno sin sesión, semanal, mensual y test físico', () => {
  assert.deepEqual(evaluarReglas([r({ disparador: 'entreno_sin_sesion', valor: 1, titulo: 'Sesión {fecha}' })], ctx).map((x) => [x.titulo, x.fecha]), [['Sesión 2026-11-24', '2026-11-23']])
  assert.equal(evaluarReglas([r({ disparador: 'semanal', valor: 1 })], ctx).length, 1)
  assert.equal(evaluarReglas([r({ disparador: 'semanal', valor: 3 })], ctx).length, 0)
  assert.equal(evaluarReglas([r({ disparador: 'mensual', valor: 23 })], ctx)[0].clave, 'r|2026-11')
  const t = evaluarReglas([r({ disparador: 'test_fisico', valor: 42, titulo: 'Test (último {fecha})' })], ctx)
  assert.equal(t[0].titulo, 'Test (último 2026-09-01)')
  assert.equal(evaluarReglas([r({ disparador: 'test_fisico', valor: 42 })], { ...ctx, ultimoTest: '2026-11-10' }).length, 0)
})
