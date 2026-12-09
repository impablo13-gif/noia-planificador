import test from 'node:test'
import assert from 'node:assert/strict'
import { detectarProblema, planDesdeProblema, evolucionTrimestral, leerActas, tablaLiga, golesPorTramo, codigoRespuesta, leerRespuestasJugadores, respuestasABienestar, portalJugadorHtml, interpretarDictado, rellenarPlantilla, acumularTiempo, resumenTiempo } from '../src/ayudasEntrenador.js'
import { proponerSesion } from '../src/staffVirtual.js'

test('del problema a la sesión: detecta el problema y busca tareas del banco', () => {
  assert.equal(detectarProblema('nos cuesta salir ante presión 1-2-1').id, 'salida-presion')
  assert.equal(detectarProblema('nos meten muchos goles de saque de esquina').id, 'abp-se')
  assert.equal(detectarProblema('defender el 5x4 del rival').id, '5x4-defensa')
  assert.equal(detectarProblema('hola'), null)
  const tareas = [
    { id: 't1', nombre: 'Rondo de salida', descripcion: 'salida ante presión alta', momento: 'Principal', contenido: 'AP' },
    { id: 't2', nombre: 'Finalización 2x1', descripcion: 'tiro', momento: 'Principal', contenido: 'TO' },
    { id: 't3', nombre: 'Movilidad', momento: 'Calentamiento' },
  ]
  const plan = planDesdeProblema({ texto: 'nos cuesta salir ante presión 1-2-1', tareas, fecha: '2026-12-01' })
  assert.equal(plan.problema.pizarra, 'presion-121')
  assert.equal(plan.tareas[0].id, 't1')
  assert.ok(plan.sesion.tareas.length > 0)
})

test('sesiones que funcionaron: sus tareas se proponen antes', () => {
  const tareas = [{ id: 'a', nombre: 'A', momento: 'Principal' }, { id: 'b', nombre: 'B', momento: 'Principal' }, { id: 'c', nombre: 'C', momento: 'Principal' }, { id: 'd', nombre: 'D', momento: 'Principal' }]
  const sesiones = [{ fecha: '2026-09-01', valoracion: 'Muy bien', bloques: [{ tareaId: 'd' }] }]
  const r = proponerSesion({ tareas, sesiones, fecha: '2026-12-01', faseCarga: 'activacion' })
  assert.equal(r.tareas.filter((t) => t.momento === 'Principal')[0].id, 'd')
})

test('competencias por trimestre (temporada de julio a junio)', () => {
  const ev = evolucionTrimestral([
    { fecha: '2026-09-10', notas: { Pase: 2 } }, { fecha: '2026-09-30', notas: { Pase: 4 } }, { fecha: '2027-01-15', notas: { Pase: 5 } },
  ])
  assert.deepEqual(ev, [{ trimestre: '2026-27 T1', notas: { Pase: 3 } }, { trimestre: '2026-27 T3', notas: { Pase: 5 } }])
})

test('actas: resultados, tabla con racha, goles por tramo y tarjetas', () => {
  const a = leerActas(`Jornada 1
Equipo Uno 3 - 1 Equipo Dos
Equipo Tres 2 - 2 Equipo Uno
12' Fulano (Equipo Uno)
Gol de Mengano (Equipo Dos) min 38
Tarjeta amarilla Zutano (Equipo Dos)
Roja directa Perengano (Equipo Uno)`)
  assert.equal(a.partidos.length, 2)
  assert.deepEqual(a.goles, [{ minuto: 12, equipo: 'Equipo Uno' }, { minuto: 38, equipo: 'Equipo Dos' }])
  assert.deepEqual(a.tarjetas.map((t) => t.tipo), ['amarilla', 'roja'])
  const t = tablaLiga(a.partidos)
  assert.equal(t[0].equipo, 'Equipo Uno')
  assert.equal(t[0].pts, 4)
  assert.deepEqual(t[0].racha, ['G', 'E'])
  const tramos = golesPorTramo(a.goles, 'Equipo Dos')
  assert.equal(tramos.length, 8)
  assert.equal(tramos[7].goles, 1)
})

test('respuestas de jugadores por WhatsApp → bienestar', () => {
  const c = codigoRespuesta({ playerId: 'p1', fecha: '2026-11-27', rpe: 7, sueno: 4, viene: 'si' })
  assert.equal(c, 'NEXO|p1|2026-11-27|rpe=7|sueno=4|viene=si')
  const chat = `[27/11 21:03] Jugador: Hola míster, así estoy: ${c}\n[27/11 21:05] Otro: Hola míster, así estoy: NEXO|p2|2026-11-27|rpe=15|dolor=3\n[27/11 21:09] Jugador: Hola míster, así estoy: NEXO|p1|2026-11-27|rpe=6`
  const r = leerRespuestasJugadores(chat)
  assert.equal(r.length, 2)
  assert.equal(r.find((x) => x.playerId === 'p1').rpe, 6, 'vale la última del día')
  assert.equal(r.find((x) => x.playerId === 'p2').rpe, 10, 'se limita a 10')
  const b = respuestasABienestar(r, [{ id: 'p2__2026-11-27', playerId: 'p2', fecha: '2026-11-27', sueno: 3 }])
  assert.deepEqual(b.find((x) => x.playerId === 'p2'), { id: 'p2__2026-11-27', playerId: 'p2', fecha: '2026-11-27', sueno: 3, rpe: 10, dolorMuscular: 3, origen: 'portal' })
  const html = portalJugadorHtml({ player: { id: 'p1', nombre: 'Prueba <Uno>', dorsal: 7 }, equipo: 'Juvenil', fecha: '2026-11-27', objetivos: [{ texto: 'Perfil orientado' }], telefono: '+34 600 00 00 00' })
  assert.ok(html.includes('Prueba &lt;Uno&gt;'))
  assert.ok(html.includes('wa.me/34600000000'))
})

test('dictado: cambios de entreno y lo demás como la captura rápida', () => {
  const clasificar = () => ({ destino: 'diario' })
  assert.deepEqual(interpretarDictado('Mañana entreno a las 20:00', clasificar, '2026-11-27'), { destino: 'calendario', fecha: '2026-11-28', hora: '20:00', cancelar: false })
  assert.deepEqual(interpretarDictado('el lunes no hay entreno', clasificar, '2026-11-27'), { destino: 'calendario', fecha: '2026-11-30', hora: '', cancelar: true })
  assert.deepEqual(interpretarDictado('buen partido de Juan', clasificar, '2026-11-27'), { destino: 'diario' })
})

test('textos listos y tiempo de uso', () => {
  assert.equal(rellenarPlantilla('Rival: {{rival}} · {{lugar}}', { rival: 'X' }), 'Rival: X · [lugar]')
  let d = acumularTiempo({}, '2026-11-27', 'tareas', 120)
  d = acumularTiempo(d, '2026-11-27', 'tareas', 60)
  d = acumularTiempo(d, '2026-11-20', 'pizarra', 300)
  assert.deepEqual(resumenTiempo(d, { desde: '2026-11-21', hasta: '2026-11-27' }), [{ seccion: 'tareas', seg: 180 }])
})
