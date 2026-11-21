import test from 'node:test'
import assert from 'node:assert/strict'
import { construirTabla, statsJugadorPartido, catalogoMetricas, tablaACsv, formatear } from '../src/informesEngine.js'

const p1 = {
  id: 'm1', date: '2026-11-07', rivalName: 'Coruxo', teamGoals: 3, rivalScore: 1, competition: 'Liga',
  players: [{ name: 'Hugo', seconds: 1800, goals: 2, shotsOn: 4, shotsOff: 2, recoveries: 5, turnovers: 2 }, { name: 'Íker', seconds: 2400, saves: 6 }],
  halves: [
    { half: 1, players: [{ name: 'Hugo', seconds: 900, goals: 1, shotsOn: 2 }, { name: 'Íker', seconds: 1200, saves: 2 }] },
    { half: 2, players: [{ name: 'Hugo', seconds: 900, goals: 1, shotsOn: 2, shotsOff: 2 }, { name: 'Íker', seconds: 1200, saves: 4 }] },
  ],
  goalEvents: [
    { half: 1, type: 'for', onCourt: [{ name: 'Hugo' }, { name: 'Íker' }] },
    { half: 2, type: 'against', onCourt: [{ name: 'Íker' }] },
    { half: 2, type: 'for', onCourt: [{ name: 'Hugo' }] },
  ],
}
const p2 = { id: 'm2', date: '2026-11-14', rivalName: 'Lugo', teamGoals: 1, rivalScore: 2, players: [{ name: 'Hugo', seconds: 1200, goals: 1, shotsOn: 1 }], goalEvents: [] }
const players = [{ id: 'h', nombre: 'Hugo', posicion: 'Ala' }, { id: 'i', nombre: 'Iker', posicion: 'Portero' }]
const analisis = [{ id: 'a1', partidoId: 'm1', conPartes: true, eventos: [{ l: 'Robo', h: 1, p: ['h'] }, { l: 'Robo', h: 2, p: ['h'] }, { l: 'Robo', h: 2, p: ['i'] }] }]

test('estadísticas por parte y +/− en pista', () => {
  const t = statsJugadorPartido(p1, 'Hugo')
  assert.deepEqual([t.goals, t.gfPista, t.gcPista], [2, 2, 0])
  const h2 = statsJugadorPartido(p1, 'iker', [2])
  assert.deepEqual([h2.saves, h2.gfPista, h2.gcPista], [4, 0, 1])
  assert.equal(statsJugadorPartido(p2, 'Hugo', [1]), null, 'sin desglose por parte = sin datos')
})

test('agrupar por jugador con métricas derivadas, Atalaya y por 40 minutos', () => {
  const r = construirTabla({ partidos: [p1, p2], analisis, players }, { metricas: ['minutos', 'goals', 'tiros', 'pctPuerta', 'balanceRec', 'masMenos', 'at:Robo'], agrupar: 'jugador' })
  const hugo = r.filas.find((f) => f.id === 'h').valores
  assert.deepEqual([hugo.minutos, hugo.goals, hugo.tiros, Math.round(hugo.pctPuerta), hugo.balanceRec, hugo.masMenos, hugo['at:Robo']], [50, 3, 7, 71, 3, 2, 2])
  const por40 = construirTabla({ partidos: [p1, p2], analisis, players }, { metricas: ['goals'], agrupar: 'jugador', por40: true })
  assert.equal(por40.filas.find((f) => f.id === 'h').valores.goals, 3 * 2400 / 3000)
})

test('filtrar por partes excluye partidos sin desglose y lo avisa', () => {
  const r = construirTabla({ partidos: [p1, p2], analisis, players }, { metricas: ['goals', 'at:Robo'], partes: [2], agrupar: 'jugador' })
  assert.equal(r.partidos, 1)
  assert.match(r.notas[0], /sin desglose por parte/)
  const hugo = r.filas.find((f) => f.id === 'h').valores
  assert.deepEqual([hugo.goals, hugo['at:Robo']], [1, 1])
})

test('agrupar por partido, por parte y matriz', () => {
  const pp = construirTabla({ partidos: [p1, p2], players }, { metricas: ['goals'], agrupar: 'partido' })
  assert.deepEqual(pp.filas.map((f) => f.valores.goals), [2, 1])
  const pt = construirTabla({ partidos: [p1], players }, { metricas: ['saves'], agrupar: 'parte' })
  assert.deepEqual(pt.filas.map((f) => f.valores.saves), [2, 4, 0])
  const mx = construirTabla({ partidos: [p1, p2], players }, { agrupar: 'matriz', metricaMatriz: 'goals' })
  assert.deepEqual(mx.columnas.map((c) => c.id), ['m1', 'm2'])
  assert.equal(mx.filas.find((f) => f.id === 'h').total, 3)
  assert.equal(mx.filas.find((f) => f.id === 'i').valores.m2, null)
})

test('orden, mínimo de minutos, catálogo dinámico y CSV', () => {
  const r = construirTabla({ partidos: [p1, p2], players }, { metricas: ['minutos'], agrupar: 'jugador', orden: { id: 'minutos', dir: 'desc' }, minMinutos: 45 })
  assert.deepEqual(r.filas.map((f) => f.id), ['h'])
  assert.ok(catalogoMetricas(analisis).some((m) => m.id === 'at:Robo'))
  assert.match(tablaACsv(r, 'Minutos'), /"Hugo";"50"/)
  assert.equal(formatear(71.4, 'pct'), '71%')
})
