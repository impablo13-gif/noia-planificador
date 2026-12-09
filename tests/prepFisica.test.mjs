import test from 'node:test'
import assert from 'node:assert/strict'
import { avisoTest, asimetria, madurez, hidratacion, cargaPartido, dobleCompeticion, tendenciasBienestar, molestiasRecurrentes, periodosRiesgo, cargaSesionEstimada, compararConObjetivo, leerCsvCarga, faseCiclo, estadoReadaptacion, FASES_READAPTACION, informeMedico, sesionGimnasio, activarSuplentes, materialSesion, comparativaTemporada } from '../src/prepFisica.js'

test('tests frente a su referencia, asimetrías, madurez e hidratación', () => {
  const cmj = { id: 'cmj', mejor: 'mayor' }
  assert.equal(avisoTest(cmj, [{ valor: 40 }, { valor: 41 }, { valor: 40 }, { valor: 35 }]).nivel, 'baja')
  assert.equal(avisoTest(cmj, [{ valor: 40 }, { valor: 40.5 }]).nivel, 'estable')
  assert.deepEqual(asimetria(30, 36), { pct: 16.7, debil: 'izquierda', nivel: 'alta' })
  const m = madurez({ fechaNacimiento: '2012-06-01', alturaCm: 160, fecha: '2026-06-01' })
  assert.ok(m.offset > -1 && m.offset < 1, `offset ${m.offset}`)
  assert.equal(hidratacion(70, 68.4).perdidaPct, 2.3)
  assert.ok(hidratacion(70, 68.4).aviso)
})

test('partido, doble competición, bienestar, molestias y parones', () => {
  const c = cargaPartido({ players: [{ name: 'Ana', seconds: 1800 }, { name: 'Bea', seconds: 300 }] }, [{ id: 'a', nombre: 'Ana' }])
  assert.deepEqual(c.map((x) => x.grupo), ['recuperacion', 'compensatorio'])
  const players = [{ id: 'a', nombre: 'Ana' }]
  assert.equal(dobleCompeticion({ matches: [{ date: '2026-11-29' }], movs: [{ playerId: 'a', fecha: '2026-11-28', tipo: 'partido' }], players, hoy: '2026-11-27' }).length, 1)
  const b = [{ playerId: 'a', fecha: '2026-11-24', sueno: 5, fatiga: 1 }, { playerId: 'a', fecha: '2026-11-25', sueno: 4, fatiga: 2 }, { playerId: 'a', fecha: '2026-11-26', sueno: 3, fatiga: 3 }]
  assert.equal(tendenciasBienestar(b, players, '2026-11-27').length, 1)
  const dolor = [1, 2, 3].map((d) => ({ playerId: 'a', fecha: `2026-11-0${d}`, dolorZona: 'Aductor' }))
  assert.equal(molestiasRecurrentes({ bienestar: dolor, players, hoy: '2026-11-27' })[0].zona, 'Aductor')
  assert.equal(periodosRiesgo(['2026-12-18', '2027-01-08'], '2027-01-01')[0].dias, 21)
})

test('carga planificada frente al objetivo del día y CSV de GPS', () => {
  const analisis = new Map([['t1', { fisico: { nivel: 'alta' }, extraccion: {} }], ['t2', { fisico: { nivel: 'alta' }, extraccion: {} }]])
  const est = cargaSesionEstimada([{ tareaId: 't1', minutos: 20 }, { tareaId: 't2', minutos: 20 }], analisis)
  assert.equal(est.nivel, 3)
  assert.equal(compararConObjetivo('MD-1', est).dif, 2)
  const csv = leerCsvCarga('Jugador;Fecha;Distancia;Sprints\nAna;27/11/2026;3200,5;14')
  assert.deepEqual(csv, [{ nombre: 'Ana', fecha: '2026-11-27', metricas: { distancia: 3200.5, sprints: 14 } }])
})

test('readaptación, informe médico, gimnasio, suplentes, material y comparativa', () => {
  assert.equal(estadoReadaptacion({}).faseActual.id, 'f1')
  const todos = Object.fromEntries(FASES_READAPTACION.flatMap((f) => f.criterios.map((c) => [`${f.id}:${c}`, true])))
  assert.equal(estadoReadaptacion(todos).alta, true)
  const inf = informeMedico({ player: { id: 'a', nombre: 'Ana' }, lesion: { fechaLesion: '2026-11-20', zona: 'Aductor' }, bienestar: [{ playerId: 'a', fecha: '2026-11-10', rpe: 7 }] })
  assert.match(inf, /RPE medio: 7/)
  const g = sesionGimnasio({ objetivo: 'prevencion', md: 'MD-1', duracionMin: 30 })
  assert.ok(g.ejercicios.length >= 3 && g.ejercicios.every((e) => e.rir))
  assert.equal(sesionGimnasio({ md: 'MD' }).ejercicios.length, 0)
  assert.ok(g.avisos.some((a) => /RIR/.test(a)))
  assert.deepEqual(activarSuplentes({ banco: ['x', 'y'], salida: { x: 100, y: 500 }, reloj: 700 }), [{ id: 'x', minutos: 10 }])
  assert.deepEqual(materialSesion([{ extraccion: { material: ['conos', 'petos'] } }], [{ nombre: 'Conos naranjas' }]).map((m) => m.enInventario), [true, false])
  assert.equal(comparativaTemporada(120, 100).pct, 20)
  assert.equal(faseCiclo('2026-11-01', '2026-11-03').fase, 'Menstrual')
})
