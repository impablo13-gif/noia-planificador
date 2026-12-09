import test from 'node:test'
import assert from 'node:assert/strict'
import { resumenAsistencia, puedeVer } from '../src/playerProfile.js'

test('la presencia no penaliza los días con otro equipo ni los no convocados', () => {
  const asis = {
    '2026-11-02': { estados: { p1: 'presente' } },
    '2026-11-03': { estados: { p1: 'falta' } },
    '2026-11-05': { estados: { p1: 'primer_equipo' } },
    '2026-11-07': { estados: { p1: 'no_convocado' } },
    '2026-11-09': { estados: { p1: 'lesion_presente', p2: 'falta' } },
  }
  const r = resumenAsistencia(asis, 'p1')
  assert.equal(r.registradas, 5)
  assert.equal(r.otroEquipo, 2)
  assert.equal(r.porcentaje, 67)
  assert.equal(r.ultimas[0].fecha, '2026-11-09')
  assert.equal(resumenAsistencia(asis, 'nadie').porcentaje, null)
})

test('visibilidad de observaciones por perfil', () => {
  const sanit = ['fisio', 'fisico', 'entrenador']
  const priv = { visibilidad: 'privada', autorRol: 'analista', autorStaffId: 's1' }
  assert.equal(puedeVer(priv, { rol: 'analista', staffId: 's1' }, sanit), true)
  assert.equal(puedeVer(priv, { rol: 'analista', staffId: 's2' }, sanit), false)
  assert.equal(puedeVer({ visibilidad: 'sanitaria' }, { rol: 'analista' }, sanit), false)
  assert.equal(puedeVer({ visibilidad: 'sanitaria' }, { rol: 'fisio' }, sanit), true)
  assert.equal(puedeVer({ visibilidad: 'cuerpo_tecnico' }, { rol: 'director' }, sanit), true)
})

test('visibilidad sanitaria con varias funciones: basta con una sanitaria', () => {
  const sanit = ['fisio', 'fisico', 'entrenador']
  assert.equal(puedeVer({ visibilidad: 'sanitaria' }, { rol: 'analista', roles: ['analista', 'fisio'] }, sanit), true)
  assert.equal(puedeVer({ visibilidad: 'sanitaria' }, { rol: 'analista', roles: ['analista', 'scouting'] }, sanit), false)
})
