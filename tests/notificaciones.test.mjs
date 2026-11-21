import test from 'node:test'
import assert from 'node:assert/strict'
import { enSilencio, construirNotificaciones, pendientesDeAvisar, NOTIF_DEFECTO } from '../src/notificaciones.js'

test('horario de silencio, incluido el que cruza medianoche', () => {
  assert.equal(enSilencio({ silencioDesde: '22:00', silencioHasta: '08:00' }, '23:30'), true)
  assert.equal(enSilencio({ silencioDesde: '22:00', silencioHasta: '08:00' }, '07:59'), true)
  assert.equal(enSilencio({ silencioDesde: '22:00', silencioHasta: '08:00' }, '12:00'), false)
  assert.equal(enSilencio({ silencioDesde: '14:00', silencioHasta: '16:00' }, '15:00'), true)
})

test('reúne tareas vencidas/hoy, avisos según preferencia y automatizaciones de hoy', () => {
  const datos = {
    hoy: '2026-11-21',
    pendientes: [{ id: 'a', titulo: 'Vieja', fecha: '2026-11-20' }, { id: 'b', titulo: 'Hoy', fecha: '2026-11-21' }, { id: 'c', titulo: 'Mañana', fecha: '2026-11-22' }, { id: 'd', titulo: 'Hecha', fecha: '2026-11-20', estado: 'hecha' }],
    avisos: [{ asistente: 'x', titulo: 'Urgente', nivel: 'alta' }, { asistente: 'x', titulo: 'Info', nivel: 'info' }],
    historialAuto: [{ at: '2026-11-21T08:00:00Z', titulo: 'Scouting' }, { at: '2026-11-19T08:00:00Z', titulo: 'Viejo' }],
  }
  const n = construirNotificaciones({ ...datos, prefs: NOTIF_DEFECTO })
  assert.deepEqual(n.map((x) => x.titulo), ['Vieja', 'Urgente', 'Hoy', 'Nueva tarea: Scouting'])
  assert.equal(construirNotificaciones({ ...datos, prefs: { ...NOTIF_DEFECTO, asistentes: 'todos' } }).length, 5)
  assert.equal(construirNotificaciones({ ...datos, prefs: { ...NOTIF_DEFECTO, tareas: false, asistentes: 'ninguno', automatizaciones: false } }).length, 0)
  assert.equal(pendientesDeAvisar(n, ['tarea:a:vencida']).length, 2)
})
