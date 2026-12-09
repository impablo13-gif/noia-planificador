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

// ---------- Tramos de partido ----------
import { listaTramos, statsJugadorTramos, filtroTiempo } from '../src/informesEngine.js'

const partidoTramos = {
  id: 'pt', date: '2026-11-20', rivalName: 'Rival T', teamGoals: 2, rivalScore: 1, halfLength: 20,
  players: [{ name: 'Ana', seconds: 1500 }, { name: 'Bea', seconds: 600 }],
  rotations: [
    { half: 1, playerName: 'Ana', startRemaining: 1200, endRemaining: 600 }, // 0'-10'
    { half: 2, playerName: 'Ana', startRemaining: 1200, endRemaining: 900 }, // 0'-5'
    { half: 1, playerName: 'Bea', startRemaining: 600, endRemaining: 0 }, // 10'-20'
  ],
  goalEvents: [
    { half: 1, remaining: 1000, type: 'for', authorName: 'Ana', assistName: '', onCourt: [{ name: 'Ana' }] }, // 3'20"
    { half: 1, remaining: 100, type: 'against', onCourt: [{ name: 'Bea' }] }, // 18'20"
    { half: 2, remaining: 1100, type: 'for', authorName: 'Ana', assistName: 'Bea', onCourt: [{ name: 'Ana' }] }, // 1'40"
  ],
}

test('tramos: lista, filtro y minutos/goles por jugador', () => {
  const t5 = listaTramos(5, 20)
  assert.equal(t5.length, 9)
  assert.equal(t5[0].label, "1ª 0-5'")
  const f = filtroTiempo([], { ids: ['1:0'], tamano: 5 })
  assert.equal(f(1, 299), true)
  assert.equal(f(1, 300), false)
  assert.equal(f(2, 10), false)
  const ana = statsJugadorTramos(partidoTramos, 'Ana', [], { ids: ['1:0', '2:0'], tamano: 5 })
  assert.equal(ana.seconds, 600)
  assert.equal(ana.goals, 2)
  assert.equal(ana.gfPista, 2)
  const bea = statsJugadorTramos(partidoTramos, 'Bea', [], { ids: ['1:3'], tamano: 5 })
  assert.equal(bea.seconds, 300)
  assert.equal(bea.gcPista, 1)
  assert.equal(statsJugadorTramos(partidoTramos, 'Nadie', [], { ids: ['1:0'], tamano: 5 }), null)
})

test('tramos: agrupar por tramo cuenta cada gol una vez y avisa de métricas sin minuto', () => {
  const players = [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }]
  const t = construirTabla({ partidos: [partidoTramos], analisis: [], players }, { agrupar: 'tramo', tramoMin: 10, metricas: ['minutos', 'goals', 'gfPista', 'gcPista', 'recoveries'] })
  assert.deepEqual(t.filas.map((f) => f.label), ["1ª 0-10'", "1ª 10-20'", "2ª 0-10'", "2ª 10-20'"])
  assert.deepEqual(t.filas.map((f) => f.valores.minutos), [10, 10, 5, 0])
  assert.deepEqual(t.filas.map((f) => f.valores.gfPista), [1, 0, 1, 0])
  assert.deepEqual(t.filas.map((f) => f.valores.gcPista), [0, 1, 0, 0])
  assert.equal(t.filas[0].valores.recoveries, null)
  assert.ok(t.notas.some((n) => /Recuperaciones/.test(n)))
  const j = construirTabla({ partidos: [partidoTramos], analisis: [], players }, { agrupar: 'jugador', tramos: ['1:0'], tramoMin: 5, metricas: ['minutos', 'goals'] })
  assert.deepEqual(j.filas.map((f) => [f.label, f.valores.minutos, f.valores.goals]), [['Ana', 5, 1], ['Bea', 0, 0]])
})

test('tramos: jugadas de Atalaya por minuto de la parte', () => {
  const analisis = [{ id: 'x', conPartes: true, eventos: [{ l: 'Robo', h: 1, o: 30, p: ['a'] }, { l: 'Robo', h: 1, o: 400, p: ['a'] }, { l: 'Robo', h: 2, o: 30, p: ['a'] }] }]
  const t = construirTabla({ partidos: [partidoTramos], analisis, players: [{ id: 'a', nombre: 'Ana' }] }, { agrupar: 'jugador', tramos: ['1:0', '2:0'], tramoMin: 5, metricas: ['at:Robo'] })
  assert.equal(t.filas[0].valores['at:Robo'], 2)
})
