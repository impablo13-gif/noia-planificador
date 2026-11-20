import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularAvisos, rutinaDelDia, configAsistente, promptAsistente, ASISTENTES } from '../src/asistentesEngine.js'

function snap(over = {}) {
  return {
    hoy: '2026-11-20', players: [], riesgo: [], ultimaFechaBienestar: null, bienestarUltimaFecha: [], dolorRepetido: [],
    lesionesActivas: [], disponibilidades: [], proximoPartido: null, diasAlPartido: null, diasDesdePartido: null,
    proximosEntrenos: [], entrenosSinAsistencia: [], partidosSinDatos: [], ultimosResultados: [], ultimoTest: null,
    objetivosSemana: true, modeloJuegoDefinido: true, numTareas: 10, ...over,
  }
}
const players = [
  { id: 'g1', nombre: 'Portero Uno', posicion: 'Portero' },
  { id: 'g2', nombre: 'Portero Dos', posicion: 'Portero' },
  { id: 'p1', nombre: 'Ala', posicion: 'Ala' },
]

test('sin datos de equipo no hay avisos inventados', () => {
  assert.deepEqual(calcularAvisos(snap(), {}), [])
})

test('entreno de mañana sin sesión es urgente y apunta al generador', () => {
  const av = calcularAvisos(snap({ proximosEntrenos: [{ fecha: '2026-11-21', dias: 1, time: '19:00', preparada: false }] }), {})
  assert.equal(av[0].nivel, 'alta')
  assert.equal(av[0].asistente, 'segundo')
  assert.equal(av[0].accion.section, 'generador')
})

test('un departamento desactivado no avisa y los umbrales son personalizables', () => {
  const s = snap({ players, disponibilidades: [{ playerId: 'g1', estado: 'no_disponible' }, { playerId: 'g2', estado: 'disponible' }] })
  assert.ok(calcularAvisos(s, {}).some((a) => a.asistente === 'porteros' && /Solo 1 portero/.test(a.titulo)))
  assert.ok(!calcularAvisos(s, { asistentes: { porteros: { modo: 'off' } } }).some((a) => a.asistente === 'porteros'))
  assert.ok(!calcularAvisos(s, { asistentes: { porteros: { umbrales: { minPorteros: 1 } } } }).some((a) => /Solo 1 portero/.test(a.titulo)))
})

test('scouting pendiente solo dentro de la antelación configurada', () => {
  const s = snap({ proximoPartido: { fecha: '2026-11-28', rival: 'Rival', tieneScouting: false }, diasAlPartido: 8 })
  assert.ok(!calcularAvisos(s, {}).some((a) => a.asistente === 'analista'))
  assert.ok(calcularAvisos(s, { asistentes: { analista: { umbrales: { diasScouting: 10 } } } }).some((a) => a.asistente === 'analista'))
})

test('la rutina sigue el microciclo', () => {
  assert.ok(rutinaDelDia(snap({ diasDesdePartido: 1, diasAlPartido: 6 })).some((r) => r.asistente === 'fisio'))
  assert.ok(rutinaDelDia(snap({ diasAlPartido: 1 })).some((r) => /optimización/.test(r.texto)))
})

test('el prompt incluye las indicaciones propias del equipo', () => {
  const a = ASISTENTES.find((x) => x.id === 'fisico')
  const cfg = configAsistente({ asistentes: { fisico: { instrucciones: 'Entrenamos 3 días y no hay gimnasio.' } } }, 'fisico')
  const p = promptAsistente({ asistente: a, cfg, org: { equipo: 'Juvenil' }, contexto: '- Plantilla: 12', avisos: [], pregunta: '' })
  assert.match(p, /no hay gimnasio/)
  assert.match(p, /preparador físico de Juvenil/)
  assert.equal(cfg.umbrales.diasSinTest, 42)
})
