import test from 'node:test'
import assert from 'node:assert/strict'
import { microciclo, mesociclo, tiposDeSesion, numeroMicrociclo, lunesDe } from '../src/planVisual.js'

const datos = {
  eventos: { '2026-11-16': { trainings: [{ time: '10:00' }] }, '2026-11-17': { trainings: [{ time: '10:00' }] }, '2026-11-19': { trainings: [{ time: '19:00', cancelled: true }] } },
  sesiones: [{ fecha: '2026-11-17', titulo: 'Fuerza + Tac-Tec', contenidos: ['AP'] }, { fecha: '2026-11-18', hora: '10:15', titulo: 'Psicólogo y táctica' }],
  partidos: [{ date: '2026-11-21', time: '13:00', opponentId: 'r', competition: 'Liga', isHome: true }],
  rivales: [{ id: 'r', name: 'Valdepeñas' }],
}

test('tipos de sesión desde lo escrito', () => {
  assert.deepEqual(tiposDeSesion({ titulo: 'Fuerza + Tac-Tec' }), ['tactica', 'fuerza'])
  assert.deepEqual(tiposDeSesion({ titulo: 'Recuperación' }), ['recuperacion'])
  assert.deepEqual(tiposDeSesion({ titulo: 'Rondo y partido' }), ['tactica'])
})

test('microciclo: mañana/tarde, partido, MD y descansos', () => {
  const m = microciclo('2026-11-16', { ...datos, pabellon: 'Pabellón' })
  assert.equal(m.dias[0].manana[0].label, 'Técnico-táctica')
  assert.deepEqual(m.dias[1].manana.map((x) => x.tipo), ['tactica', 'fuerza'])
  assert.deepEqual(m.dias[2].manana.map((x) => x.tipo), ['tactica', 'psico'])
  assert.equal(m.dias[3].descanso, true, 'entreno suspendido = descanso')
  assert.equal(m.dias[5].manana[0].tipo, 'partido')
  assert.equal(m.dias[5].manana[0].label, 'vs Valdepeñas')
  assert.equal(m.dias[5].manana[0].lugar, 'Pabellón')
  assert.equal(m.dias[5].md, 'MD')
  assert.equal(m.dias[4].md, 'MD-1')
  assert.equal(m.dias[6].md, 'MD+1')
  assert.equal(m.titulo, '16/11 – 22/11')
})

test('mesociclo y número de microciclo', () => {
  const ms = mesociclo('2026-11-16', 2, datos, { '2026-11-16': { objetivos: 'Presión alta' } })
  assert.equal(ms.length, 2)
  assert.equal(ms[0].sesiones, 5)
  assert.equal(ms[0].partidos, 1)
  assert.equal(ms[0].objetivos, 'Presión alta')
  assert.equal(numeroMicrociclo('2026-11-16', '2026-08-03'), 16)
  assert.equal(lunesDe('2026-11-22'), '2026-11-16')
})

test('microciclo: un día editado a mano sustituye a lo automático', () => {
  const m = microciclo('2026-11-16', { ...datos, ediciones: { '2026-11-16': [{ tipo: 'video', hora: '18:00', label: 'Vídeo rival' }], '2026-11-19': [] } })
  assert.equal(m.dias[0].editado, true)
  assert.deepEqual(m.dias[0].tarde.map((x) => x.label), ['Vídeo rival'])
  assert.equal(m.dias[0].manana.length, 0)
  assert.equal(m.dias[3].descanso, true)
  assert.equal(m.dias[1].editado, false)
})

test('microciclo tipo: referencia solo en días con entreno y UA = RPE × minutos', () => {
  const tipo = { 'MD-4': { objetivo: 'Fuerza', rpe: 7, duracion: 90 }, 'MD-3': { objetivo: 'Específica', rpe: 8, duracion: 60 }, 'MD-1': { objetivo: 'Activación', rpe: 3, duracion: 45 } }
  const m = microciclo('2026-11-16', { ...datos, tipo })
  assert.equal(m.dias[0].ref, null, 'MD-5 no está en el tipo')
  assert.equal(m.dias[1].ref.objetivo, 'Fuerza')
  assert.equal(m.dias[1].ua, 630)
  assert.equal(m.dias[2].ua, 480)
  assert.equal(m.dias[3].ref, null, 'día de descanso sin referencia')
  assert.equal(m.dias[4].ref, null, 'MD-1 sin entreno no lleva referencia')
  assert.equal(m.dias[5].ref, null, 'día de partido sin referencia')
  assert.equal(microciclo('2026-11-16', datos).dias[1].ref, null, 'sin tipo, comportamiento anterior')
})

test('ficha del microciclo enlaza sesiones, tareas, objetivo y carga real', async () => {
  const { fichaMicrociclo, microciclo } = await import('../src/planVisual.js')
  const micro = microciclo('2026-12-07', {})
  const f = fichaMicrociclo(micro, { sesiones: [{ fecha: '2026-12-08', duracion: 60, bloques: [{ tareaId: 'a' }, { tareaId: 'a' }, { tareaId: 'b' }] }, { fecha: '2027-01-01', bloques: [{ tareaId: 'z' }] }], objetivos: { '2026-12-07': { objetivos: 'Presión' } }, rpePorFecha: (d) => (d === '2026-12-08' ? 5 : null) })
  assert.deepEqual([f.sesiones, f.tareas, f.objetivo, f.uaReales], [1, 2, 'Presión', 300])
})
