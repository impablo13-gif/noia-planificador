import test from 'node:test'
import assert from 'node:assert/strict'
import { cadenaMotores, cadenaConLimite, conReserva, resumenUso, saleDelDispositivo } from '../src/ia.js'

test('cadena: motor elegido primero, reserva solo si está marcada, sin duplicados', () => {
  assert.deepEqual(cadenaMotores({ motor: 'api' }), ['api'])
  assert.deepEqual(cadenaMotores({ motor: 'api', reserva: ['local', 'api'] }), ['api', 'local'])
  assert.deepEqual(cadenaMotores({ motor: 'ninguno' }), [])
})

test('reserva: si el primero falla responde el segundo y se registran ambos', async () => {
  const reg = []
  const r = await conReserva(['api', 'local'], async (m) => { if (m === 'api') throw new Error('429 límite'); return 'ok local' }, { registrar: (e) => reg.push(e) })
  assert.equal(r, 'ok local')
  assert.deepEqual(reg.map((e) => [e.motor, e.ok]), [['api', false], ['local', true]])
  assert.match(reg[0].error, /429/)
})

test('sin reserva el error original se propaga; sin motores avisa; abortar no reintenta', async () => {
  await assert.rejects(conReserva(['api'], async () => { throw new Error('fallo') }), /fallo/)
  await assert.rejects(conReserva([], async () => 'x'), /No hay ninguna IA/)
  const ctrl = new AbortController(); ctrl.abort()
  let llamadas = 0
  await assert.rejects(conReserva(['api', 'local'], async () => { llamadas++; throw new Error('abortado') }, { signal: ctrl.signal }), /abortado/)
  assert.equal(llamadas, 1)
})

test('resumen de uso por motor (caracteres, no tokens)', () => {
  const s = resumenUso([{ t: 5, motor: 'api', ok: true, ms: 100, chars: 50 }, { t: 6, motor: 'api', ok: false, ms: 300, error: 'x' }, { t: 1, motor: 'local', ok: true, ms: 9 }], 2)
  assert.equal(s.local, undefined)
  assert.equal(s.api.n, 2); assert.equal(s.api.errores, 1); assert.equal(s.api.msMedio, 200); assert.equal(s.api.chars, 50)
})

test('privacidad: la API como reserva también cuenta como "sale del dispositivo"', () => {
  assert.equal(saleDelDispositivo({ motor: 'local', reserva: ['api'] }), true)
  assert.equal(saleDelDispositivo({ motor: 'local', reserva: ['chrome'] }), false)
  assert.equal(saleDelDispositivo({ motor: 'ninguno', reserva: ['api'] }), false)
})

test('límite diario: la API sale de la cadena al llegar al tope de hoy, el resto no', () => {
  const ahora = new Date('2026-12-07T15:00:00').getTime()
  const reg = [{ motor: 'api', t: ahora - 3600e3 }, { motor: 'api', t: ahora - 7200e3 }, { motor: 'api', t: ahora - 30 * 3600e3 }, { motor: 'local', t: ahora }]
  assert.deepEqual(cadenaConLimite(['api', 'local'], { limiteApiDia: 2 }, reg, ahora), ['local'])
  assert.deepEqual(cadenaConLimite(['api', 'local'], { limiteApiDia: 3 }, reg, ahora), ['api', 'local'])
  assert.deepEqual(cadenaConLimite(['api'], { limiteApiDia: 0 }, reg, ahora), ['api'])
})

test('extras: entran en la cadena solo con clave, con límite propio y modelo por tarea', async () => {
  const { cadenaParaTarea } = await import('../src/ia.js')
  const cfg = { motor: 'local', extras: [{ clave: 'k', limiteDia: 1 }, { clave: '' }, { clave: 'k2' }] }
  assert.deepEqual(cadenaMotores(cfg), ['local', 'extra:0', 'extra:2'])
  const ahora = Date.now()
  assert.deepEqual(cadenaConLimite(cadenaMotores(cfg), cfg, [{ motor: 'extra:0', t: ahora }], ahora), ['local', 'extra:2'])
  assert.deepEqual(cadenaParaTarea(['local', 'extra:2'], { porTarea: { asistente: 'extra:2' } }, 'asistente'), ['extra:2', 'local'])
  assert.equal(saleDelDispositivo(cfg), true)
})
