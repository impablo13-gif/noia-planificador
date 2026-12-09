import test from 'node:test'
import assert from 'node:assert/strict'
import { segmentosPista, quintetos, turnos, golesConContexto, superioridades, faltas, mapaZonas, patronesGol, patronesOcasiones, sugerenciasPatrones, tiemposVideo, monotonia, diaMicrociclo, faseReadaptacion, rutinaPreventiva, proyeccionLiga, parsearClasificacion, listosParaSubir, zonaGruesa } from '../src/futsalPro.js'

const Q = ['Gus', 'Ana', 'Bea', 'Cris', 'Dani']
const rot = (n, h, s, e) => ({ half: h, playerName: n, startRemaining: s, endRemaining: e })
const partido = {
  id: 'm1', date: '2026-11-14', halfLength: 20, teamGoals: 2, rivalScore: 1, occAgainst: 10,
  players: [{ name: 'Ana', seconds: 1200, fouls: 3, shotsOn: 2, shotsOff: 1, goals: 1 }, { name: 'Edu', seconds: 600, fouls: 1, goals: 1 }],
  rotations: [...Q.map((n) => rot(n, 1, 1200, 600)), ...['Gus', 'Ana', 'Bea', 'Cris'].map((n) => rot(n, 1, 600, 0)), rot('Edu', 1, 600, 0)],
  goalEvents: [
    { type: 'for', half: 1, remaining: 1000, phase: 'ABP', authorName: 'Ana', zone: 'f5-centro', onCourt: Q.map((name) => ({ name })) },
    { type: 'against', half: 1, remaining: 300, phase: 'Transición', onCourt: ['Gus', 'Ana', 'Bea', 'Cris', 'Edu'].map((name) => ({ name })) },
    { type: 'for', half: 2, remaining: 100, phase: '5x4', authorName: 'Edu', zone: 'f6-der', onCourt: [] },
  ],
  zonedEvents: [{ key: 'shotsOn', zone: 'f5-centro', half: 1, remaining: 900, playerName: 'Ana' }, { key: 'shotsOff', zone: 'f4-izq', half: 1, remaining: 800, playerName: 'Ana' }],
  disciplineEvents: [1100, 1000, 900, 800, 700].map((r) => ({ type: 'fouls', half: 1, remaining: r, playerName: 'Ana', zone: 'f2-centro' })),
}

test('segmentos y quintetos', () => {
  const s = segmentosPista(partido)
  assert.equal(s.length, 2)
  assert.deepEqual(s[0].jugadores, [...Q].sort())
  const q = quintetos([partido])
  assert.equal(q.length, 2)
  const a = q.find((x) => x.jugadores.includes('Dani'))
  assert.equal(a.minutos, 10)
  assert.equal(a.gf, 1)
  assert.equal(q.find((x) => x.jugadores.includes('Edu')).gc, 1)
})

test('turnos y contexto de los goles', () => {
  const t = turnos([partido], [{ id: 'a', nombre: 'Ana' }, { id: 'e', nombre: 'Edu' }])
  const ana = t.find((x) => x.player.id === 'a')
  assert.equal(ana.turnos, 2)
  assert.equal(ana.mediaSeg, 600)
  assert.equal(ana.porTramo[2].gc, 1)
  const g = golesConContexto(partido)
  assert.deepEqual(g.map((x) => x.estado), ['empate', 'ganando', 'empate'])
  assert.equal(g[2].final, true)
})

test('superioridades y faltas', () => {
  const s = superioridades([partido])
  assert.equal(s.fases['5x4'].favor, 1)
  assert.equal(s.fases['5x4'].finales.f, 1)
  assert.equal(s.fases['5x4'].porEstado.empate.f, 1)
  const f = faltas([partido], [{ id: 'a', nombre: 'Ana' }, { id: 'e', nombre: 'Edu' }])
  assert.equal(f.porJugador[0].player.id, 'a')
  assert.equal(f.quintas.length, 1)
  assert.equal(f.minutoQuinta1, 8)
})

test('zonas, patrones de gol y de ocasiones', () => {
  assert.equal(zonaGruesa('f5-centro'), 'ataque-centro')
  const mz = mapaZonas([partido], { accion: 'finalizaciones' })
  assert.equal(mz.total, 4)
  assert.equal(mz.cuenta['ataque-centro'], 2)
  const g = patronesGol([partido])
  assert.equal(g.favor.total, 2)
  assert.equal(g.contra.fases['Transición'], 1)
  assert.equal(g.contra.tramos[1][3], 1)
  assert.equal(g.contra.enPista.Edu, 1)
  const o = patronesOcasiones([partido], [{ id: 'a', nombre: 'Ana' }])
  assert.equal(o.porZona['ataque-centro'].conversion, 50)
  assert.equal(o.jugadores[0].ocasiones, 4)
  assert.equal(o.contra.ocasiones, 10)
  assert.ok(Array.isArray(sugerenciasPatrones(g, o)))
})

test('vídeo, monotonía, microciclo y readaptación', () => {
  const v = tiemposVideo(partido, { 1: 60, 2: 1500 })
  assert.equal(v[0].video, 60 + 200)
  assert.equal(v.find((x) => x.tipo === 'Gol a favor' && x.half === 2).video, 1500 + 1100)
  const d = { '2026-11-20': { carga: 500 }, '2026-11-19': { carga: 500 }, '2026-11-18': { carga: 500 }, '2026-11-17': { carga: 400 } }
  assert.ok(monotonia(d, '2026-11-20').monotonia > 0)
  assert.equal(diaMicrociclo('2026-11-15', ['2026-11-14', '2026-11-21']), 'MD+1')
  assert.equal(diaMicrociclo('2026-11-19', ['2026-11-14', '2026-11-21']), 'MD-2')
  assert.equal(faseReadaptacion({}), 1)
  assert.equal(faseReadaptacion({ '1:Sin dolor en reposo ni en la vida diaria': true, '1:Movilidad completa': true, '1:Fuerza ≥ 80% del lado sano': true }), 2)
  assert.ok(rutinaPreventiva(['Aductor']).includes('Copenhagen plank 3×20"'))
})

test('liga y listos para subir', () => {
  const p = proyeccionLiga({ partidos: [{ teamGoals: 2, rivalScore: 1 }, { teamGoals: 1, rivalScore: 1 }], objetivo: 30, totalJornadas: 20 })
  assert.deepEqual([p.puntos, p.restantes, p.proyectados, p.faltan], [4, 18, 40, 26])
  assert.deepEqual(parsearClasificacion('1. Burela 30\n2. Noia 25 pts\nXota 20')[1], { pos: 2, equipo: 'Noia', puntos: 25 })
  const l = listosParaSubir({ players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }], reparto: [{ player: { id: 'a' }, pct: 80 }, { player: { id: 'b' }, pct: 20 }], evaluaciones: { b: [{ notas: { x: 5 } }] }, hoy: '2026-11-22' })
  assert.equal(l[0].player.id, 'b')
})
