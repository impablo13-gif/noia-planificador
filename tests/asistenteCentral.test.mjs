import test from 'node:test'
import assert from 'node:assert/strict'
import { detectarIntencion, parsearAcciones, encontrarJugador, construirPrompt } from '../src/asistenteCentral.js'

test('intenciones habituales sin IA; las de creación van a la IA', () => {
  assert.equal(detectarIntencion('¿Qué me falta para preparar el partido?'), 'falta_partido')
  assert.equal(detectarIntencion('¿Quién no está disponible?'), 'disponibilidad')
  assert.equal(detectarIntencion('Resume todo lo que hemos trabajado esta semana'), 'resumen_semana')
  assert.equal(detectarIntencion('Organiza mis pendientes'), 'pendientes')
  assert.equal(detectarIntencion('Prepara una sesión de defensa'), null)
  assert.equal(detectarIntencion('Explícame el 4-0'), null)
})

test('extrae acciones válidas y deja el resto del texto', () => {
  const r = parsearAcciones('Te propongo esto.\nACCION: {"tipo":"crear_tarea","titulo":"Ver vídeo","fecha":"2026-11-23"}\n- ACCIÓN: {"tipo":"borrar_todo"}\nACCION: {roto}\nFin.')
  assert.equal(r.acciones.length, 1)
  assert.equal(r.acciones[0].titulo, 'Ver vídeo')
  assert.match(r.texto, /Te propongo esto\./)
  assert.match(r.texto, /ACCION: \{roto\}/)
  assert.doesNotMatch(r.texto, /crear_tarea/)
})

test('encuentra jugadores sin acentos y parcial', () => {
  const ps = [{ nombre: 'Íker Pérez' }, { nombre: 'Hugo Ala' }]
  assert.equal(encontrarJugador(ps, 'iker perez').nombre, 'Íker Pérez')
  assert.equal(encontrarJugador(ps, 'Hugo').nombre, 'Hugo Ala')
  assert.equal(encontrarJugador(ps, 'Nadie'), null)
})

test('el prompt incluye perspectivas, memoria, decisiones, reglas de origen y protocolo de acciones', () => {
  const p = construirPrompt({ perspectivas: ['fisico', 'analista'], pregunta: '¿Cómo vamos?', contexto: '- 12 jugadores', memoria: [{ texto: 'Entrenamos 3 días' }], decisiones: [{ creado: '2026-11-01', texto: 'Salida en 4-0' }], hoyISO: '2026-11-21' })
  assert.match(p, /Analista.*Preparador físico/s)
  assert.match(p, /Entrenamos 3 días/)
  assert.match(p, /2026-11-01: Salida en 4-0/)
  assert.match(p, /\[Datos de Nexo\], \[Conocimiento general\] o \[Hipótesis\]/)
  assert.match(p, /ACCION: \{"tipo":"crear_tarea"/)
})
