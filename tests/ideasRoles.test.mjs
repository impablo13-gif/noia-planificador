import test from 'node:test'
import assert from 'node:assert/strict'
import {
  vueltaPrevista, resumenPrevio, alertasCoherencia, cambioAsistencia, planSemanalPorteros, datosUltimoPartido, diasEntre,
} from '../src/ideasRoles.js'

const players = [{ id: 'p1', nombre: 'Ana' }, { id: 'p2', nombre: 'Luis' }]
const matches = [
  { id: 'm1', date: '2026-12-13', opponentId: 'oA' },
  { id: 'm2', date: '2026-12-20', opponentId: 'oB' },
  { id: 'm3', date: '2026-12-27', opponentId: 'oC' },
]
const opponents = [{ id: 'oB', name: 'Rival B', shieldFileId: 'f-b' }]

test('vuelta prevista: primer partido desde el alta, días y partidos que se pierde', () => {
  const injuries = [{ id: 'i1', playerId: 'p1', estado: 'Activa', fechaLesion: '2026-12-01', fechaAltaEstimada: '2026-12-20' }]
  const { filas, resumen } = vueltaPrevista({ injuries, players, matches, opponents, hoy: '2026-12-09' })
  assert.equal(filas.length, 1)
  assert.equal(filas[0].vuelta.id, 'm2')
  assert.equal(filas[0].rival.shieldFileId, 'f-b')
  assert.equal(filas[0].diasRestantes, 11)
  assert.equal(filas[0].partidosPerdidos, 1)
  assert.equal(Math.round(filas[0].progreso * 100), 42)
  assert.equal(resumen.bajas, 1)
})

test('vuelta prevista: sin alta estimada va aparte; las altas y los jugadores borrados no cuentan', () => {
  const injuries = [
    { id: 'i1', playerId: 'p1', estado: 'En recuperación' },
    { id: 'i2', playerId: 'p2', estado: 'De alta', fechaAltaEstimada: '2026-12-20' },
    { id: 'i3', playerId: 'nadie', estado: 'Activa', fechaAltaEstimada: '2026-12-20' },
  ]
  const r = vueltaPrevista({ injuries, players, matches, opponents, hoy: '2026-12-09' })
  assert.equal(r.filas.length, 0)
  assert.equal(r.sinFecha.length, 1)
})

test('vuelta prevista: alta vencida se marca retrasada y apunta al próximo partido', () => {
  const injuries = [{ id: 'i1', playerId: 'p1', estado: 'Activa', fechaLesion: '2026-11-20', fechaAltaEstimada: '2026-12-05' }]
  const [f] = vueltaPrevista({ injuries, players, matches, opponents, hoy: '2026-12-09' }).filas
  assert.equal(f.retrasada, true)
  assert.equal(f.vuelta.id, 'm1')
  assert.equal(f.partidosPerdidos, 0)
  assert.equal(f.progreso, 1)
})

test('vuelta prevista: sin partidos futuros no hay partido de vuelta', () => {
  const injuries = [{ id: 'i1', playerId: 'p1', estado: 'Activa', fechaAltaEstimada: '2027-02-01' }]
  const [f] = vueltaPrevista({ injuries, players, matches, opponents, hoy: '2026-12-09' }).filas
  assert.equal(f.vuelta, null)
  assert.equal(f.progreso, null)
})

test('resumen previo: forma de los últimos 5 y comparación con el anterior', () => {
  const resultados = [
    { fecha: '2026-11-01', rival: 'A', gf: 3, gc: 1 },
    { fecha: '2026-11-08', rival: 'B', gf: 1, gc: 1 },
    { fecha: '2026-11-15', rival: 'C', gf: 0, gc: 2 },
    { fecha: '2026-11-22', rival: 'D', gf: 4, gc: 2 },
    { fecha: '2026-11-29', rival: 'E', gf: 2, gc: 2 },
    { fecha: '2026-12-06', rival: 'F', gf: 5, gc: 0 },
    { fecha: '2026-12-10', rival: 'G', gf: null, gc: null },
  ]
  const r = resumenPrevio({ resultados, fecha: '2026-12-13' })
  assert.deepEqual(r.forma.map((x) => x.res), ['E', 'P', 'G', 'E', 'G'])
  assert.equal(r.puntos, 8)
  assert.deepEqual(r.vsAnterior, { dGf: 3, dGc: -2, dPts: 2 })
})

test('resumen previo: sin partidos jugados no inventa nada', () => {
  const r = resumenPrevio({ resultados: [], fecha: '2026-12-13' })
  assert.deepEqual(r.forma, [])
  assert.equal(r.vsAnterior, null)
  assert.equal(r.gfMedia, null)
})

const gol = (type, phase) => ({ type, phase })
const partido = (date, goalEvents) => ({ date, goalEvents })

test('coherencia: goles encajados de una fase sin trabajo reciente de su contenido', () => {
  const partidos = [
    partido('2026-12-06', [gol('against', 'ABP'), gol('against', 'ABP')]),
    partido('2026-11-29', [gol('against', 'ABP')]),
    partido('2026-11-22', [gol('for', 'ABP')]),
    partido('2026-11-15', [gol('for', 'Transición')]),
  ]
  const sesiones = [{ id: 's1', fecha: '2026-10-20', estado: 'hecha', bloques: [{ contenido: 'ABP', minutos: 20 }] }]
  const abp = alertasCoherencia({ sesiones, partidos, hoy: '2026-12-08' }).find((x) => x.contenido === 'ABP')
  assert.ok(abp)
  assert.match(abp.texto, /3 goles en contra a balón parado/)
  assert.match(abp.texto, /7 semanas sin trabajar ABP/)
})

test('coherencia: si se trabajó el contenido hace poco, no avisa; con pocos partidos tampoco', () => {
  const partidos = ['2026-12-06', '2026-11-29', '2026-11-22'].map((d) => partido(d, [gol('against', 'ABP'), gol('against', 'ABP')]))
  const sesiones = [{ id: 's1', fecha: '2026-12-01', estado: 'hecha', bloques: [{ contenido: 'ABP', minutos: 25 }] }]
  assert.equal(alertasCoherencia({ sesiones, partidos, hoy: '2026-12-08' }).length, 0)
  assert.equal(alertasCoherencia({ sesiones: [], partidos: partidos.slice(0, 2), hoy: '2026-12-08' }).length, 0)
})

test('asistencia: avisa de una caída fuerte y cuenta las faltas seguidas', () => {
  const asistencia = {}
  const dia = (d, e1) => { asistencia[`2026-${d}`] = { estados: { p1: e1, p2: 'presente' } } }
  ;['10-15', '10-17', '10-21', '10-24'].forEach((d) => dia(d, 'presente'))
  ;['11-18', '11-21', '11-25', '11-28'].forEach((d) => dia(d, 'falta'))
  dia('12-02', 'lesion')
  const r = cambioAsistencia({ asistencia, players, hoy: '2026-12-09' })
  assert.equal(r.length, 1)
  assert.equal(r[0].player.id, 'p1')
  assert.equal(r[0].antes, 100)
  assert.equal(r[0].ahora, 0)
  assert.equal(r[0].seguidas, 4)
})

test('asistencia: con pocas sesiones no hay aviso', () => {
  const asistencia = { '2026-12-01': { estados: { p1: 'falta' } }, '2026-12-03': { estados: { p1: 'falta' } } }
  assert.deepEqual(cambioAsistencia({ asistencia, players, hoy: '2026-12-09' }), [])
})

test('porteros: el foco depende de los días al partido y no repite tarea', () => {
  const tareas = [
    { nombre: 'Salidas 1x1', descripcion: '' },
    { nombre: 'Blocajes en 2 porterías', descripcion: '' },
    { nombre: 'Colocación en ABP', descripcion: '' },
  ]
  const plan = planSemanalPorteros({ entrenos: ['2026-12-10', '2026-12-11', '2026-12-12'], partidos: ['2026-12-13'], tareas })
  assert.deepEqual(plan.map((p) => p.md), [3, 2, 1])
  assert.equal(plan[0].foco, '1x1 y salidas')
  assert.equal(plan[0].tarea.nombre, 'Salidas 1x1')
  assert.equal(plan[2].foco, 'Lectura y colocación')
  assert.equal(plan[2].tarea.nombre, 'Colocación en ABP')
  assert.equal(plan[1].tarea, null)
})

test('porteros: el plan no menciona portero-jugador', () => {
  const plan = planSemanalPorteros({ entrenos: ['2026-12-10'], partidos: [], tareas: [] })
  assert.equal(plan[0].foco, 'Blocaje y desvíos')
  assert.doesNotMatch(JSON.stringify(plan), /portero.?jugador/i)
})

test('textos: datos del último partido con goleadores; sin resultado, vacío', () => {
  const resultados = [{ id: 'm1', fecha: '2026-12-06', rival: 'Rival A', gf: 4, gc: 2, local: true, jornada: 9 }]
  const partidosNpa = [{ id: 'n1', players: [{ name: 'Ana', goals: 2 }, { name: 'Luis', goals: 1 }, { name: 'Eva', goals: 0 }] }]
  const d = datosUltimoPartido({ resultados, partidosNpa, matches: [{ id: 'm1', npaMatchId: 'n1' }], hoy: '2026-12-09' })
  assert.equal(d.marcador_ultimo, '4-2')
  assert.equal(d.verbo_ultimo, 'victoria')
  assert.equal(d.lugar_ultimo, 'en casa')
  assert.equal(d.goleadores_ultimo, 'Ana (2), Luis')
  assert.deepEqual(datosUltimoPartido({ resultados: [], hoy: '2026-12-09' }), {})
})

test('diasEntre cuenta días naturales', () => {
  assert.equal(diasEntre('2026-12-01', '2026-12-09'), 8)
  assert.equal(diasEntre('2026-12-09', '2026-12-01'), -8)
})
