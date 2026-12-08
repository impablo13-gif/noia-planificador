import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/informeGrupal/manual.js'

test('editar conserva el valor anterior, la fecha y deja el dato sin validar', () => {
  let e = M.setTexto(M.estadoVacio(), 'resumen', 'Primera versión', { fecha: '2026-12-01' })
  e = { ...e, textos: { resumen: M.validar(e.textos.resumen) } }
  assert.equal(e.textos.resumen.validado, true)
  e = M.setTexto(e, 'resumen', 'Segunda', { fecha: '2026-12-05' })
  assert.equal(e.textos.resumen.valor, 'Segunda')
  assert.equal(e.textos.resumen.validado, false)
  assert.deepEqual(e.textos.resumen.previo, { valor: 'Primera versión', fecha: '2026-12-01' })
})

test('editar sin cambios no toca la procedencia', () => {
  const e = M.setTexto(M.estadoVacio(), 'balance', 'x', { fecha: '2026-12-01' })
  const e2 = M.setTexto(e, 'balance', 'x', { fecha: '2026-12-09' })
  assert.equal(e2.textos.balance.fecha, '2026-12-01')
})

test('rúbrica: nivel inválido falla; casilla sin comportamiento observado no cuenta', () => {
  assert.throws(() => M.setRubrica(M.estadoVacio(), 'of-salida', { nivel: 'genial' }))
  let e = M.setRubrica(M.estadoVacio(), 'of-salida', { nivel: 'desarrollo' })
  assert.equal(M.principioValorado(e.rubrica['of-salida']), false)
  e = M.setRubrica(e, 'of-salida', { observado: 'Sale en 3-1 con el cierre como base' })
  assert.equal(M.principioValorado(e.rubrica['of-salida']), true)
})

test('DAFO: cuadrante válido, aviso sin evidencia, aviso de cuadrantes vacíos', () => {
  assert.throws(() => M.addDafo(M.estadoVacio(), { cuadrante: 'X' }))
  let e = M.addDafo(M.estadoVacio(), { cuadrante: 'F', descripcion: 'Pegada a balón parado' })
  const av = M.revisarDafo(e.dafo)
  assert.ok(av.some((a) => /Sin evidencia/.test(a.aviso)))
  assert.ok(av.some((a) => /Debilidades: vacío/.test(a.aviso)))
  e = M.editDafo(e, e.dafo[0].id, { evidencia: '6 goles ABP en 8 partidos' })
  assert.ok(!M.revisarDafo(e.dafo).some((a) => /Sin evidencia/.test(a.aviso)))
  e = M.removeDafo(e, e.dafo[0].id)
  assert.equal(e.dafo.length, 0)
})

test('matriz: avisa de cuadrantes sin decisión', () => {
  let e = M.addDecision(M.estadoVacio(), 'FO', 'Más ABP ofensivas con el pívot')
  e = M.addDecision(e, 'DA', '   ')
  assert.equal(e.matriz.FO.length, 1)
  assert.equal(e.matriz.DA.length, 0)
  assert.deepEqual(M.revisarMatriz(e.matriz).map((a) => a.id), ['DO', 'FA', 'DA'])
})

test('plan: 3-5 prioridades y campos completos con indicador existente', () => {
  let e = M.addPlan(M.estadoVacio(), { objetivo: 'Bajar GC', indicadorId: 'gc', responsable: 'Pablo', revision: '2027-02-01', criterio: '<1.5 GC/partido' })
  let av = M.revisarPlan(e.plan, ['gc'])
  assert.ok(av.some((a) => a.id === 'plan'))
  assert.ok(!av.some((a) => a.id === e.plan[0].id))
  e = M.editPlan(e, e.plan[0].id, { indicadorId: 'inventado' })
  av = M.revisarPlan(e.plan, ['gc'])
  assert.ok(av.some((a) => /indicador existente/.test(a.aviso)))
})

test('cuestionario anónimo: media solo con n mínimo y valores fuera de escala descartados', () => {
  let e = M.estadoVacio()
  for (let k = 0; k < 4; k++) e = M.addRespuesta(e, { comunicacion: 4, compromiso: 9 })
  let ag = M.agregarCuestionario(e.humano.cuestionario)
  assert.equal(ag.find((x) => x.id === 'comunicacion').media, null) // n=4 < 5
  assert.equal(ag.find((x) => x.id === 'compromiso').n, 0) // 9 descartado
  e = M.addRespuesta(e, { comunicacion: 2 })
  ag = M.agregarCuestionario(e.humano.cuestionario)
  assert.equal(ag.find((x) => x.id === 'comunicacion').media, 3.6)
  assert.ok(!('jugador' in e.humano.cuestionario[0]) && !('playerId' in e.humano.cuestionario[0]))
})

test('sugerencias: solo candidatas derivadas de datos, con evidencia', () => {
  const dims = [
    { dimension: 'Rendimiento defensivo', nivel: { id: 'prioridad', label: 'Prioridad de mejora' }, criterios: [{ label: 'GC', valor: 1.75, referencia: 1.25, nivel: { id: 'prioridad' } }] },
    { dimension: 'Producción ofensiva', nivel: { id: 'consolidado', label: 'Consolidado' }, criterios: [{ label: 'GF', valor: 3, referencia: 2, nivel: { id: 'consolidado' } }] },
    { dimension: 'Disponibilidad', nivel: { id: 'sin-muestra', label: 'Sin muestra' }, criterios: [] },
  ]
  const s = M.sugerencias(dims)
  assert.deepEqual(s.map((x) => x.clave).sort(), ['ig-d-Rendimiento defensivo', 'ig-f-Producción ofensiva', 'ig-p-Rendimiento defensivo'])
  assert.ok(s.every((x) => x.evidencia))
  assert.equal(s.find((x) => x.tipo === 'plan').plan.indicadorId, 'gc')
})
