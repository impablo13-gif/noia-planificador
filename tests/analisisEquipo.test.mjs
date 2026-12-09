import test from 'node:test'
import assert from 'node:assert/strict'
import { planVsReal, sugerenciasPlanReal, trabajoVsResultados, sugerenciasRelaciones, avisosConvocatoria, memoriaTemporada, memoriaATexto, vinculosPrincipio, estadoReal } from '../src/analisisEquipo.js'

test('plan vs hecho: estados, contenidos, RPE fuera de rango y entrenos sin sesión', () => {
  const hoy = '2026-11-20' // viernes
  const sesiones = [
    { id: 's1', fecha: '2026-11-16', estado: 'hecha', faseCarga: 'optimizacion', duracion: 60, contenidos: ['DP'] },
    { id: 's2', fecha: '2026-11-17', estado: 'planificada', faseCarga: 'estimulacion', duracion: 60, contenidos: ['TD'] },
    { id: 's3', fecha: '2026-11-18', estado: 'planificada', duracion: 40, contenidos: ['ABP'] },
    { id: 's4', fecha: '2026-11-21', estado: 'planificada', duracion: 50, contenidos: ['AP'] },
  ]
  const asistencia = { '2026-11-17': { estados: { a: 'presente' } }, '2026-11-19': { estados: { a: 'presente' } } }
  const rpe = (f) => (f === '2026-11-16' ? 7 : null)
  const [sem] = planVsReal({ sesiones, asistencia, rpePorFecha: rpe, hoyISO: hoy, semanas: 1 })
  assert.deepEqual(sem.filas.map((f) => f.estado), ['hecha', 'probable', 'sin_confirmar', 'prevista'])
  assert.equal(sem.filas[0].desvio, 'alto')
  assert.equal(sem.plan.ABP, 40)
  assert.equal(sem.hecho.ABP, undefined)
  assert.deepEqual(sem.entrenosSinSesion, ['2026-11-19'])
  const sug = sugerenciasPlanReal([sem])
  assert.ok(sug.some((s) => s.clave === 'pr-conf-s3'))
  assert.ok(sug.some((s) => s.clave === 'pr-rpe-s1'))
  assert.ok(sug.some((s) => /ABP planificado 40' y hecho 0'/.test(s.texto)))
  assert.ok(!sug.some((s) => /Ataque posicional/.test(s.texto)), 'lo previsto a futuro no se reprocha')
  assert.equal(estadoReal({ fecha: '2026-01-01' }, hoy, {}), 'hecha')
})

test('trabajo vs resultados: compara mitades y exige muestra mínima', () => {
  const partidos = []
  const sesiones = []
  for (let i = 0; i < 8; i++) {
    const dia = (n) => new Date(Date.UTC(2026, 8, 1 + n)).toISOString().slice(0, 10)
    const date = dia(i * 8 + 7)
    const mucho = i % 2 === 0
    partidos.push({ id: `p${i}`, date, goalEvents: [{ type: 'against', phase: 'Transición' }, ...(mucho ? [] : [{ type: 'against', phase: 'Recuperación' }])] })
    sesiones.push({ id: `s${i}`, fecha: dia(i * 8 + 6), duracion: mucho ? 40 : 5, contenidos: ['TD'] })
  }
  const rels = trabajoVsResultados(sesiones, partidos)
  const td = rels.find((r) => r.contenido === 'TD')
  assert.equal(td.fiable, true)
  assert.equal(td.alto.goles < td.bajo.goles, true)
  assert.equal(td.mejor, true)
  const sug = sugerenciasRelaciones(rels)
  assert.ok(sug.some((s) => /Transición defensiva/.test(s.texto) && /indicio/.test(s.detalle)))
  assert.equal(trabajoVsResultados(sesiones.slice(0, 2), partidos.slice(0, 2)).every((r) => !r.fiable), true)
})

test('avisos de convocatoria', () => {
  const players = [
    { id: 'g', nombre: 'Gus', posicion: 'Portero' }, { id: 'a', nombre: 'Ana', posicion: 'Ala' }, { id: 'b', nombre: 'Bea', posicion: 'Ala' },
    { id: 'c', nombre: 'Cris', posicion: 'Ala' }, { id: 'd', nombre: 'Dani', posicion: 'Ala' }, { id: 'e', nombre: 'Edu', posicion: 'Ala' },
    { id: 'f', nombre: 'Fer', posicion: 'Ala' }, { id: 'h', nombre: 'Hugo', posicion: 'Ala-Pívot' },
  ]
  const partidosNpa = [{ id: 'm1', date: '2026-11-19', rivalName: 'X', halfLength: 20, players: [{ name: 'Ana', seconds: 2100 }], rotations: [{ half: 1, playerName: 'Ana', startRemaining: 300, endRemaining: 0 }, { half: 2, playerName: 'Ana', startRemaining: 300, endRemaining: 0 }, { half: 2, playerName: 'Ana', startRemaining: 600, endRemaining: 300 }], goalEvents: [{ half: 2, remaining: 100, type: 'for', onCourt: [{ name: 'Ana' }] }] }]
  const out = avisosConvocatoria({
    fecha: '2026-11-21', convocados: players.map((p) => p.id), players, partidosNpa,
    movs: [{ playerId: 'b', sentido: 'sale', fecha: '2026-11-20', equipo: 'filial', actividad: 'partido', minutos: 25 }],
    tarjetasPorId: { c: { aUnaDeSancion: true } }, dispPorId: { d: { estado: 'restricciones', restriccion: 'sin saltos' } },
  })
  const txt = out.map((x) => x.texto).join('\n')
  assert.match(txt, /Bea: jugó con el filial ayer \(25'\)/)
  assert.match(txt, /Ana: 35' hace 2 días/)
  assert.match(txt, /Cris está a una amarilla/)
  assert.match(txt, /Dani va convocado con restricciones: sin saltos/)
  assert.match(txt, /Solo 1 portero/)
  assert.match(txt, /ningún cierre/)
  assert.doesNotMatch(txt, /ningún pívot/)
  assert.match(txt, /finales de parte.*Ana \(\+1\)/)
})

test('memoria de temporada', () => {
  const partidos = [
    { id: 'p1', date: '2026-10-01', teamGoals: 3, rivalScore: 1, players: [{ name: 'Ana', seconds: 1200, goals: 2 }], goalEvents: [{ type: 'for', phase: 'ABP' }] },
    { id: 'p2', date: '2026-10-08', teamGoals: 2, rivalScore: 2, players: [{ name: 'Ana', seconds: 600, goals: 1 }], goalEvents: [] },
  ]
  const m = memoriaTemporada({ partidos, players: [{ id: 'a', nombre: 'Ana' }], sesiones: [{ fecha: '2026-10-02', duracion: 60, contenidos: ['AP'] }], asistencia: { '2026-10-02': { estados: { a: 'presente', b: 'falta' } } } })
  assert.deepEqual([m.rec.g, m.rec.e, m.rec.p, m.rec.gf, m.rec.gc], [1, 1, 0, 5, 3])
  assert.equal(m.lideres.goles[0].nombre, 'Ana')
  assert.equal(m.lideres.goles[0].valor, 3)
  assert.equal(m.asistenciaPct, 50)
  assert.equal(m.contenidos[0].min, 60)
  assert.match(memoriaATexto(m, { equipo: 'Juvenil' }), /Partidos: 2 \(1G 1E 0P\)/)
})

test('vínculos de un principio por nombre y palabras clave', () => {
  const v = vinculosPrincipio({ nombre: 'Fijar y romper', palabras: 'fijación, superioridad' }, {
    sesiones: [{ fecha: '2026-11-01', titulo: 'Fijación en ala' }, { fecha: '2026-11-02', titulo: 'Físico' }],
    tareas: [{ nombre: '3x2 superioridad' }],
    jugadas: [{ nombre: 'Fijar y romper por banda' }],
    etiquetas: ['Fijación', 'Robo'],
  })
  assert.equal(v.sesiones.length, 1)
  assert.equal(v.tareas.length, 1)
  assert.equal(v.jugadas.length, 1)
  assert.deepEqual(v.etiquetas, ['Fijación'])
})

import { objetivosSugeridos } from '../src/analisisEquipo.js'
test('objetivos sugeridos solo con diferencia clara y sin repetir', () => {
  const equipo = { turnovers: 4, recoveries: 5, pctPuerta: 50 }
  const jugador = { id: 'a', minutos: 120, turnovers: 6, recoveries: 2, tiros: 10, pctPuerta: 30, masMenos: -4 }
  const s = objetivosSugeridos({ jugador, equipo, asistenciaPct: 60 })
  assert.equal(s.length, 5)
  const s2 = objetivosSugeridos({ jugador, equipo, existentes: [{ texto: 'Reducir pérdidas de balón en zonas de riesgo' }] })
  assert.equal(s2.some((x) => x.clave.endsWith('perd')), false)
  assert.equal(objetivosSugeridos({ jugador: { ...jugador, minutos: 20, tiros: 2, masMenos: 0 }, equipo }).length, 0)
})
