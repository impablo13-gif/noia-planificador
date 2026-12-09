import test from 'node:test'
import assert from 'node:assert/strict'
import { planB, sesionExplicada, repartirDictado, pasosCierre, feedbackPendiente, citasProximas, gruposAviso } from '../src/ayudasUsuario.js'

test('grupos de aviso: por puesto, convocados y lesionados; solo los que tienen gente', () => {
  const ps = [{ id: '1', nombre: 'Iker', posicion: 'Portero' }, { id: '2', nombre: 'Rai', posicion: 'Ala-Pívot' }, { id: '3', nombre: 'Ana', posicion: 'Ala' }]
  const g = gruposAviso({ players: ps, convocados: ['1', '3'], lesionados: [] })
  assert.deepEqual(g.map((x) => x.id), ['todos', 'porteros', 'alas', 'pivots', 'convocados'])
  assert.deepEqual(g.find((x) => x.id === 'pivots').nombres, ['Rai'])
  assert.deepEqual(g.find((x) => x.id === 'convocados').nombres, ['Iker', 'Ana'])
  assert.equal(g.find((x) => x.id === 'lesionados'), undefined)
  assert.equal(g[0].id, 'todos')
})

const P = (id, nombre, posicion) => ({ id, nombre, posicion })
const fila = (p, estado = 'disponible') => ({ player: p, disp: { estado } })

test('plan B: avisa de huecos por puesto y propone quién puede cubrir', () => {
  const filas = [
    fila(P('1', 'Iker', 'Portero')), fila(P('2', 'Luis', 'Cierre')), fila(P('3', 'Ana', 'Ala')), fila(P('4', 'Eva', 'Ala')),
    fila(P('5', 'Pau', 'Ala')), fila(P('6', 'Rai', 'Ala-Pívot')), fila(P('7', 'Hugo', 'Pívot'), 'no_disponible'), fila(P('8', 'Dani', 'Cierre'), 'no_disponible'),
  ]
  const r = planB({ filas })
  assert.equal(r.disponibles, 6)
  assert.deepEqual(r.bajas, ['Hugo', 'Dani'])
  const pivot = r.huecos.find((h) => h.puesto === 'Pívot')
  assert.equal(pivot.faltan, 2)
  assert.deepEqual(pivot.cubren, ['Rai'])
  assert.ok(r.huecos.find((h) => h.puesto === 'Portero'))
  assert.equal(r.nivel, 'alto')
  assert.ok(r.sesion.some((s) => /situaciones reducidas/.test(s)))
})

test('plan B: los sancionados cuentan como baja y con plantilla completa no hay avisos', () => {
  const full = [
    ...['a', 'b'].map((i) => fila(P(i, i, 'Portero'))), ...['c', 'd'].map((i) => fila(P(i, i, 'Cierre'))),
    ...['e', 'f', 'g', 'h'].map((i) => fila(P(i, i, 'Ala'))), ...['i', 'j'].map((i) => fila(P(i, i, 'Pívot'))),
  ]
  assert.equal(planB({ filas: full }).nivel, 'ok')
  assert.equal(planB({ filas: full, sancionados: ['i'] }).huecos[0].puesto, 'Pívot')
})

test('sesión explicada: el foco sigue los días al partido y suma los motivos', () => {
  const r = sesionExplicada({ hoy: '2026-12-10', proximoPartido: '2026-12-13', cargaAlta: ['Ana', 'Luis'], coherencia: [{ texto: '3 goles en contra a balón parado.' }], bajas: ['a', 'b', 'c'], rival: 'Rival' })
  assert.equal(r.md, 3)
  assert.equal(r.foco, 'Bloque exigente de la semana')
  assert.equal(r.motivos.length, 4)
  assert.match(sesionExplicada({ hoy: '2026-12-12', proximoPartido: '2026-12-13' }).foco, /Víspera/)
  assert.equal(sesionExplicada({ hoy: '2026-12-10' }).md, null)
})

const players = [P('1', 'Iker Souto', 'Portero'), P('2', 'Marcos Vila', 'Cierre'), P('3', 'Hugo Lema', 'Pívot')]

test('dictado: una nota por frase y por jugador, cada una con su destino', () => {
  const r = repartirDictado('Iker flojo en el 1x1. Marcos molestia en el tobillo y Hugo muy bien en la fijación', players)
  assert.equal(r.length, 3)
  assert.deepEqual(r.map((x) => x.playerId), ['1', '2', '3'])
  assert.equal(r[1].destino, 'salud')
  assert.equal(r[0].destino, 'jugador')
})

test('dictado: texto vacío o de una sola frase', () => {
  assert.deepEqual(repartirDictado('   ', players), [])
  assert.equal(repartirDictado('Hay que pedir balones', players).length, 1)
})

test('cierre del partido: cuenta los pasos hechos', () => {
  const r = pasosCierre({ resultado: true, presentes: 10, conRpe: 10, debrief: false, asistencia: true })
  assert.equal(r.hechos, 3)
  assert.equal(r.total, 4)
  assert.equal(r.pasos.find((p) => p.id === 'rpe').hecho, true)
  assert.equal(pasosCierre({ presentes: 10, conRpe: 4 }).pasos.find((p) => p.id === 'rpe').hecho, false)
})

test('feedback pendiente: quien lleva semanas sin devolución o nunca; las notas de salud no cuentan', () => {
  const ps = [
    { ...players[0], observaciones: [{ texto: 'x', area: 'General', fecha: '2026-11-01T10:00:00Z' }] },
    { ...players[1], observaciones: [{ texto: 'x', area: 'General', fecha: '2026-12-08T10:00:00Z' }] },
    { ...players[2], observaciones: [{ texto: 'molestia', area: 'Salud', visibilidad: 'sanitaria', fecha: '2026-12-09T10:00:00Z' }] },
  ]
  const r = feedbackPendiente({ players: ps, hoy: '2026-12-10', dias: 21 })
  assert.deepEqual(r.map((x) => x.player.id), ['3', '1'])
  assert.equal(r[0].dias, null)
  assert.equal(r[1].dias, 39)
})

test('citas: próximas y no hechas de lesiones sin alta', () => {
  const injuries = [
    { id: 'a', playerId: '1', estado: 'Activa', citas: [{ id: 'c1', fecha: '2026-12-12', texto: 'Ecografía' }, { id: 'c2', fecha: '2026-12-11', texto: 'Fisio', hecha: true }, { id: 'c3', fecha: '2027-02-01', texto: 'lejos' }] },
    { id: 'b', playerId: '2', estado: 'De alta', citas: [{ id: 'c4', fecha: '2026-12-11', texto: 'no cuenta' }] },
  ]
  const r = citasProximas({ injuries, players, hoy: '2026-12-10' })
  assert.deepEqual(r.map((c) => c.id), ['c1'])
  assert.equal(r[0].falta, 2)
  assert.equal(r[0].player.nombre, 'Iker Souto')
})
