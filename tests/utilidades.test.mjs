import test from 'node:test'
import assert from 'node:assert/strict'
import { focoActual, semanaEnUnClic, clasificarCaptura, datosRevision, textoRevision, repartoTemporada, sugerenciasReparto, guionConversacion, compararMinutos, ideasDescanso, materialBajo, totalGastos, promptAutoevaluacion } from '../src/utilidades.js'

test('foco actual: el más reciente entre post-partido y revisión', () => {
  const matches = [{ date: '2026-11-14', debrief: { foco: 'Transición defensiva' } }]
  assert.equal(focoActual(matches, []), 'Transición defensiva')
  assert.equal(focoActual(matches, [{ tipo: 'Revisión semanal', fecha: '2026-11-15', foco: 'ABP' }]), 'ABP')
  assert.equal(focoActual(matches, [{ tipo: 'Revisión semanal', fecha: '2026-11-10', foco: 'ABP' }]), 'Transición defensiva')
})

test('semana en un clic: fases según el partido y sin repetir tareas', () => {
  const tareas = ['Rondo A', 'Rondo B', 'Rondo C', 'Rondo D'].map((n, i) => ({ id: `c${i}`, nombre: n, momento: 'Calentamiento' }))
    .concat(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'].map((n, i) => ({ id: `p${i}`, nombre: n, momento: 'Principal', contenido: 'AP' })))
  const r = semanaEnUnClic({ entrenos: [{ fecha: '2026-11-23' }, { fecha: '2026-11-25' }, { fecha: '2026-11-27' }], fechasPartido: ['2026-11-21', '2026-11-28'], sesiones: [{ fecha: '2026-11-25', bloques: [] }], tareas })
  assert.deepEqual(r.map((d) => d.fecha), ['2026-11-23', '2026-11-27'])
  assert.equal(r[1].fase, 'optimizacion')
  const ids0 = r[0].tareas.map((t) => t.id)
  assert.ok(r[1].tareas.every((t) => !ids0.includes(t.id) || t.momento === 'Calentamiento'))
})

test('captura rápida: destino y jugador', () => {
  const players = [{ id: 'h', nombre: 'Hugo Pérez' }, { id: 'a', nombre: 'Ana' }]
  assert.deepEqual(clasificarCaptura('Hugo se ha resentido del aductor', players), { destino: 'salud', playerId: 'h' })
  assert.equal(clasificarCaptura('Tengo que pedir balones nuevos', players).destino, 'tarea')
  assert.equal(clasificarCaptura('En el descanso cambiar a defensa mixta', players).destino, 'partido')
  assert.equal(clasificarCaptura('Ana muy bien hoy, líder', players).destino, 'jugador')
  assert.equal(clasificarCaptura('Me ha gustado el ambiente', players).destino, 'diario')
})

test('revisión semanal', () => {
  const d = datosRevision({ hoy: '2026-11-22', players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }], partidos: [{ date: '2026-11-21', rivalName: 'X', teamGoals: 2, rivalScore: 1, players: [{ name: 'Ana', seconds: 1200 }] }], sesiones: [{ fecha: '2026-11-17' }, { fecha: '2026-11-19', estado: 'planificada' }], asistencia: { '2026-11-17': { estados: { a: 'presente', b: 'falta' } } } })
  assert.equal(d.sesionesHechas, 1)
  assert.deepEqual(d.sinMinutos, ['Bea'])
  assert.equal(d.asistenciaPct, 50)
  assert.match(textoRevision(d, ['', '', 'ABP']), /foco de la semana que viene\? ABP/)
})

test('reparto de minutos y sugerencias', () => {
  const partidos = [1, 2, 3].map((i) => ({ date: `2026-10-0${i}`, halfLength: 20, players: [{ name: 'Ana', seconds: 2400 }, { name: 'Bea', seconds: i === 1 ? 600 : 0 }] }))
  const r = repartoTemporada({ players: [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }], partidos, minimoPct: 20 })
  assert.equal(r.filas[0].pct, 100)
  assert.equal(r.filas[1].rachaSinJugar, 2)
  assert.equal(r.porDebajo.length, 1)
  assert.equal(sugerenciasReparto(r, 20, '2026-10-05').length, 1)
})

test('guion de conversación, minutos previstos y descanso', () => {
  const g = guionConversacion({ nombre: 'Ana', minutos: 10, objetivos: [{ texto: 'Perfilarse', estado: 'en_curso' }] })
  assert.equal(g.preguntas.length, 3)
  assert.match(g.preguntas[1], /Perfilarse/)
  assert.match(g.preguntas[2], /pocos minutos/)
  const c = compararMinutos({ a: 20, b: 10 }, { players: [{ name: 'Ana', seconds: 1500 }] }, [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Bea' }])
  assert.deepEqual(c.filas.map((f) => [f.nombre, f.diff]), [['Bea', -10], ['Ana', 5]])
  assert.equal(c.cumplimiento, 50)
  assert.equal(compararMinutos({ a: 1 }, null), null)
  const i = ideasDescanso({ faltas: 4, notas: [{ parte: 1, texto: 'Pívot rival gira fácil' }], marcador: { f: 0, c: 1 } })
  assert.match(i.join(' '), /Pívot rival/)
  assert.match(i.join(' '), /4 faltas/)
  assert.match(i.join(' '), /por detrás/)
})

test('material, gastos y autoevaluación', () => {
  assert.deepEqual(materialBajo([{ nombre: 'Balones', cantidad: 3, minimo: 4 }, { nombre: 'Petos', cantidad: 10, minimo: 4 }, { nombre: 'Conos', cantidad: 0 }]).map((x) => x.nombre), ['Balones'])
  assert.equal(totalGastos([{ fecha: '2026-11-01', importe: '12.5' }, { fecha: '2026-10-01', importe: 5 }], { desde: '2026-11-01' }), 12.5)
  assert.match(promptAutoevaluacion({ datos: 'x', notas: { Planificación: 4 } }), /Planificación 4/)
})

import { usoPlaybook, sugerenciasPlaybook } from '../src/utilidades.js'
import { docxScouting, docxPlanPartido } from '../src/hojas.js'
import { listarZip, leerEntradaZip } from '../src/docImport.js'

test('uso del playbook y avisos de ABP olvidadas', () => {
  const jugadas = [{ id: 'j1', nombre: 'Cortina' }, { id: 'j2', nombre: 'Fila 1' }]
  const sesiones = [{ fecha: '2026-10-01', bloques: [{ nombre: 'ABP: cortina y fila', accionId: '' }] }, { fecha: '2026-11-15', bloques: [{ accionId: 'j2', nombre: 'x' }] }]
  const matches = [{ plan: { abp: ['j1'] } }]
  const u = usoPlaybook({ jugadas, sesiones, matches, hoy: '2026-11-21' })
  assert.equal(u.find((x) => x.jugada.id === 'j1').entrenada, 1)
  assert.equal(u.find((x) => x.jugada.id === 'j1').partidos, 1)
  assert.equal(u.find((x) => x.jugada.id === 'j2').dias, 6)
  assert.equal(sugerenciasPlaybook(u, '2026-11-21').length, 1)
})

test('scouting y plan por zonas en Word', async () => {
  const leer = async (bytes) => { const b = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); const e = listarZip(b); return new TextDecoder().decode(await leerEntradaZip(b, e.find((x) => x.nombre === 'word/document.xml'))) }
  assert.match(await leer(docxScouting({ rival: 'Rival X', salidaPresion: 'Salen en 3-1\nPortero juega', conclusiones: 'Presionar al cierre' })), /Salen en 3-1[\s\S]*Presionar al cierre/)
  assert.match(await leer(docxPlanPartido({ rival: 'R', zonas: { 'Banda corta (B.C.)': { rival: 'Pegada al 2º palo', nuestra: 'Cerrar 2º palo' } } })), /PLAN POR ZONAS[\s\S]*Cerrar 2º palo/)
})
