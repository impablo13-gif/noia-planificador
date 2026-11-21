import test from 'node:test'
import assert from 'node:assert/strict'
import { cargasDiarias, acwr, semaforoCarga, sugerenciasCarga, vueltaProgresiva, patronesSalud, radarOlvidados, proponerSesion, adaptarTarea, clipsTema, fichaRival, PLANTILLAS_MENSAJE, cesiones, resumenHoy, temasDiario, diarioPorTemas, promptDiario } from '../src/staffVirtual.js'

const dia = (n) => new Date(Date.UTC(2026, 10, 21 - n)).toISOString().slice(0, 10)
const hoy = dia(0)

test('semáforo de carga: aguda vs crónica, otro equipo estimado', () => {
  const bienestar = []
  for (let i = 7; i < 28; i += 2) bienestar.push({ playerId: 'a', fecha: dia(i), rpe: 5 })
  for (let i = 0; i < 7; i++) bienestar.push({ playerId: 'a', fecha: dia(i), rpe: 8 })
  const sesiones = [{ fecha: dia(1), duracion: 90 }]
  const movs = [{ playerId: 'a', sentido: 'sale', fecha: dia(2), equipo: 'filial', minutos: 30 }]
  const d = cargasDiarias({ playerId: 'a', nombre: 'Ana', bienestar, sesiones, partidos: [], movs, hasta: hoy })
  assert.equal(d[dia(1)].carga, 8 * 90)
  assert.equal(d[dia(2)].otroEquipo, true)
  const r = acwr(d, hoy)
  assert.ok(r.ratio > 1.5)
  assert.equal(r.nivel, 'muy_alto')
  const f = semaforoCarga({ players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }], bienestar, sesiones, partidos: [], movs, hoy })
  assert.equal(f[1].nivel, 'sin_datos')
  assert.equal(sugerenciasCarga(f, hoy).length, 1)
})

test('vuelta progresiva y patrones de salud', () => {
  assert.equal(vueltaProgresiva({ estado: 'De alta', fechaAltaReal: dia(9) }, hoy).actual, 2)
  assert.equal(vueltaProgresiva({ estado: 'Activa', fechaAltaReal: dia(9) }, hoy), null)
  assert.equal(vueltaProgresiva({ estado: 'De alta', fechaAltaReal: dia(40) }, hoy), null)
  const s = patronesSalud({ players: [{ id: 'a', nombre: 'Ana' }], hoy, injuries: [{ playerId: 'a', zona: 'Aductor', fechaLesion: dia(10) }, { playerId: 'a', zona: 'Aductor', fechaLesion: dia(50) }], bienestar: [0, 1, 2].map((i) => ({ playerId: 'a', fecha: dia(i), sueno: 1, dolorMuscular: 4 })) })
  assert.equal(s.length, 2)
})

test('radar de olvidados', () => {
  const partidos = [0, 7, 14].map((i) => ({ date: dia(i), players: [{ name: 'Ana', seconds: 60 }, { name: 'Bea', seconds: 1200 }] }))
  const out = radarOlvidados({ players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea', observaciones: [{ creado: `${dia(3)}T10:00` }] }], partidos, hoy })
  assert.ok(out.some((x) => /Ana apenas/.test(x.texto)))
  assert.ok(out.some((x) => /ninguna observación ni objetivo de Ana/.test(x.texto)))
  assert.ok(!out.some((x) => /Bea/.test(x.texto)))
})

test('sesión en un minuto y adaptación', () => {
  const tareas = [
    { id: 't1', nombre: 'Rondo', momento: 'Calentamiento', contenido: 'TEC' },
    { id: 't2', nombre: 'Rondo 2', momento: 'Calentamiento', contenido: 'TEC' },
    { id: 't3', nombre: 'Defensa de saltos', momento: 'Principal', contenido: 'DP', jugadores: 8 },
    { id: 't4', nombre: 'Salida de presión', momento: 'Principal', contenido: 'AP', jugadores: 10 },
    { id: 't5', nombre: '6x6 enorme', momento: 'Principal', contenido: 'AP', jugadores: 14 },
    { id: 't6', nombre: 'Estiramientos', momento: 'Vuelta a la calma', contenido: 'FIS' },
  ]
  const r = proponerSesion({ tareas, sesiones: [], fecha: hoy, faseCarga: 'optimizacion', foco: 'salida de presión', disponibles: 10 })
  assert.equal(r.tareas.filter((t) => t.momento === 'Principal').length, 2)
  assert.ok(!r.tareas.some((t) => t.id === 't5'))
  assert.equal(r.tareas.find((t) => t.momento === 'Principal').id, 't4')
  assert.match(adaptarTarea({ jugadores: 10 }, { disponibles: 8, porteros: 2 })[0], /Faltan 2/)
  assert.match(adaptarTarea({ nombre: '3x3 + porteros', jugadores: 6 }, { disponibles: 6, porteros: 1 }).join(' '), /Un solo portero/)
})

test('clips, ficha del rival, mensajes, cesiones y resumen de hoy', () => {
  const clips = clipsTema([{ nombre: 'J5', eventos: [{ l: 'Pérdida', t: 100, h: 1, o: 40, p: ['a'] }, { l: 'Pérdida', t: 50, h: 1, o: 10, p: ['a', 'b'] }, { l: 'Robo', t: 5, p: [] }] }], 'Pérdida')
  assert.deepEqual(clips.map((c) => c.t), [50, 100])
  const f = fichaRival({ name: 'Rival' }, [{ rivalName: 'rival', date: dia(30), teamGoals: 2, rivalScore: 1, halfLength: 20, goalEvents: [{ type: 'against', phase: 'ABP', half: 1, remaining: 1150 }, { type: 'for', half: 2, remaining: 100 }] }])
  assert.deepEqual(f.balance, { g: 1, e: 0, p: 0, gf: 2, gc: 1 })
  assert.equal(f.tramos.primeros5.c, 1)
  assert.equal(f.tramos.ultimos5.f, 1)
  assert.match(PLANTILLAS_MENSAJE.find((m) => m.id === 'horario').texto({ fecha: 'martes', hora: '20:00' }), /pasa a las 20:00/)
  const c = cesiones({ players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }], semaforo: [{ player: { id: 'a' }, nivel: 'alto', ratio: 1.4 }], partidos: [{ date: dia(1), players: [{ name: 'Ana', seconds: 2000 }] }], hoy })
  assert.equal(c[0].player.id, 'b')
  assert.equal(c[1].recomendable, 'no')
  const h = resumenHoy({ hoy, entrenoHoy: { time: '19:00' }, partidoProximo: { date: dia(-1), rival: 'X' }, convocatoriaPendiente: true, dudas: ['Dani'] })
  assert.match(h[0].texto, /19:00 · sin sesión/)
  assert.match(h[1].texto, /Mañana partido contra X · falta la convocatoria/)
})

test('diario: temas y prompt', () => {
  assert.deepEqual(temasDiario('Hoy la tarea de salida de presión no funcionó, cambiaría el espacio'), ['Metodología', 'Táctica', 'Yo como entrenador'])
  const g = diarioPorTemas([{ dictado: 'charla con el grupo' }, { dictado: 'charla con un jugador' }, { dictado: 'el rival' }])
  assert.equal(g[0][0], 'Gestión del grupo')
  assert.match(promptDiario({ fecha: hoy, tipo: 'Sesión', dictado: 'bien' }), /Qué aprendí/)
})
