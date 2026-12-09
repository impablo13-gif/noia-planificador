import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cuentaAtras, semaforo, cobertura, propuestaConvocatoria, afinidades, cargaTorneo, resumenPartido,
  trayectoria, devolucionPorClub, traspasoSiguienteCategoria, siguienteCategoria, ideasVistas,
} from '../src/seleccion.js'

const J = (id, posicion, extra = {}) => ({ id, nombre: id, posicion, club: 'A', valoracion: 3, minutos: 300, estado: 'ok', amarillas: 0, ...extra })

test('cuenta atrás nacional: de T-30 a T+3 y ordenada', () => {
  const t = cuentaAtras({ modo: 'nacional', inicio: '2027-03-10', fin: '2027-03-13' })
  assert.equal(t[0].fecha, '2027-02-08')
  assert.equal(t.at(-1).fecha, '2027-03-16')
})

test('cuenta atrás autonómica: 8 sesiones semanales antes de la competición', () => {
  const t = cuentaAtras({ modo: 'autonomica', competicion: '2027-05-01', sesiones: 8 })
  const ses = t.filter((x) => x.titulo.startsWith('Sesión'))
  assert.equal(ses.length, 8)
  assert.equal(ses[0].fecha, '2027-03-06')
  assert.equal(ses[7].fecha, '2027-04-24')
  assert.deepEqual(t.map((x) => x.fecha), [...t.map((x) => x.fecha)].sort())
})

test('semáforo: lesión y sanción en rojo, duda o pocos minutos en ámbar', () => {
  assert.equal(semaforo(J('a', 'Ala', { estado: 'lesion' })), 'rojo')
  assert.equal(semaforo(J('a', 'Ala', { amarillas: 3 })), 'rojo')
  assert.equal(semaforo(J('a', 'Ala', { minutos: 40 })), 'ambar')
  assert.equal(semaforo(J('a', 'Ala')), 'verde')
})

test('cobertura avisa de falta de portero y de lesionados', () => {
  const pool = [J('p', 'Portero'), J('l', 'Ala', { estado: 'lesion' })]
  const c = cobertura(['p', 'l'], pool)
  assert.ok(c.avisos.some((a) => a.includes('portero')))
  assert.ok(c.avisos.some((a) => a.includes('lesionado')))
})

test('propuesta: cubre puestos, no incluye rojos y no pasa del máximo', () => {
  const pool = [J('g1', 'Portero'), J('g2', 'Portero'), J('c1', 'Cierre'), J('c2', 'Cierre'), J('a1', 'Ala'), J('a2', 'Ala'), J('a3', 'Ala'), J('a4', 'Ala'), J('a5', 'Ala', { estado: 'lesion' }), J('x1', 'Pívot'), J('x2', 'Pívot')]
  const p = propuestaConvocatoria(pool)
  assert.equal(p.length, 10)
  assert.ok(!p.some((x) => x.id === 'a5'))
  assert.equal(cobertura(p.map((x) => x.id), pool).avisos.length, 0)
})

test('afinidades: mismo club y ventanas compartidas', () => {
  const pool = [J('a', 'Ala'), J('b', 'Ala', { club: 'B' }), J('c', 'Ala', { club: 'B' })]
  const r = afinidades(['a', 'b', 'c'], pool, [{ convocatoria: [{ id: 'a' }, { id: 'b' }] }])
  assert.equal(r.length, 2)
})

test('carga de torneo marca a quien pasa 1,4× la media', () => {
  const pool = [J('a', 'Ala'), J('b', 'Ala'), J('c', 'Ala')]
  const r = cargaTorneo({ a: { minutos: 100 }, b: { minutos: 20 }, c: { minutos: 20 } }, pool)
  assert.equal(r[0].alta, true)
  assert.equal(r[1].alta, false)
})

test('resumen del partido, ideas y trayectoria', () => {
  const r = resumenPartido([{ tipo: 'falta', parte: 1 }, { tipo: 'falta', parte: 2 }, { tipo: 'tiempo' }, { tipo: 'nota', texto: 'x' }])
  assert.deepEqual([r.faltas1, r.faltas2, r.tiemposMuertos, r.notas.length], [1, 1, 1, 1])
  const v = [{ nombre: 'V1', inicio: '2027-01-01', convocatoria: [{ id: 'a', motivo: 'm' }], descartes: [] }, { nombre: 'V2', convocatoria: [], descartes: [{ id: 'a', motivo: 'forma', reentrada: 'minutos' }] }]
  assert.equal(trayectoria('a', v).length, 2)
  assert.deepEqual(ideasVistas([{ visto: true }, { visto: false }, { visto: null }]), { total: 3, vistas: 1, pendientes: 1 })
})

test('devolución por club y traspaso a la categoría siguiente', () => {
  const pool = [J('a', 'Ala', { nombre: 'Ana', club: 'Noia' }), J('b', 'Ala', { nombre: 'Bea', club: 'Lugo' })]
  const v = { nombre: 'V1', convocatoria: [{ id: 'a' }, { id: 'b' }], informe: { a: { minutos: 30, bien: 'presión' } } }
  const d = devolucionPorClub(v, pool)
  assert.equal(d.length, 2)
  assert.ok(d.find((x) => x.club === 'Noia').texto.includes('30 min'))
  assert.equal(siguienteCategoria('Sub-14'), 'Sub-16')
  assert.equal(siguienteCategoria('Absoluta'), null)
  const t = traspasoSiguienteCategoria({ jugador: pool[0], categoria: 'Sub-14', ventanas: [v] })
  assert.equal(t.destino, 'Sub-16')
  assert.equal(traspasoSiguienteCategoria({ jugador: pool[0], categoria: 'Absoluta' }), null)
})
