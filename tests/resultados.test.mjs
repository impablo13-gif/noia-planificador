import test from 'node:test'
import assert from 'node:assert/strict'
import { leerResultadoTexto, resultadosPropios, puntosDe, sinResultado, leerClasificacion, mismoNombre } from '../src/resultados.js'

test('resultado: informe NPA > marcador manual > texto; sin nada queda vacío', () => {
  const matches = [
    { id: 'a', date: '2026-11-01', npaMatchId: 'n1', golesF: 9, golesC: 9, resultText: '1 - 1', opponentId: 'r' },
    { id: 'b', date: '2026-11-08', golesF: 4, golesC: 2, resultText: '0 - 0' },
    { id: 'c', date: '2026-11-15', resultText: 'Noia 3 - 3 Rival' },
    { id: 'd', date: '2026-11-22' },
  ]
  const r = resultadosPropios({ matches, partidosNpa: [{ id: 'n1', teamGoals: 5, rivalScore: 1 }], opponents: [{ id: 'r', name: 'X' }] })
  assert.deepEqual(r.map((x) => [x.fuente, x.gf, x.gc]), [['npa', 5, 1], ['manual', 4, 2], ['texto', 3, 3], ['', null, null]])
  assert.deepEqual(r.map(puntosDe), [3, 3, 1, 0])
  assert.equal(r[0].rival, 'X')
  assert.deepEqual(sinResultado(r, '2026-11-30').map((x) => x.fecha), ['2026-11-22'])
  assert.equal(leerResultadoTexto('sin marcador'), null)
})

test('un 0-0 manual cuenta como resultado (no como vacío)', () => {
  const r = resultadosPropios({ matches: [{ id: 'z', date: '2026-11-01', golesF: 0, golesC: 0 }] })
  assert.equal(r[0].fuente, 'manual'); assert.equal(puntosDe(r[0]), 1)
})

test('clasificación RFEF pegada: casa + fuera, sin duplicar la segunda tabla', () => {
  const t = '5\tNoia Portus Apostoli\t23\t6\t6\t0\t0\t6\t1\t2\t3\t54\t41\tG   P   G   P   G\t0\n1\tI.E.S. Coruxo F.S. "A"\t31\t6\t4\t1\t1\t6\t6\t0\t0\t58\t30\tG   P   G   G   G\t0\n5\tNoia Portus Apostoli\t23\t12\t7\t2\t3\tG   G   P   G   P\t0'
  const c = leerClasificacion(t)
  assert.deepEqual(c.map((f) => f.pos), [1, 5])
  assert.deepEqual(c[1], { pos: 5, equipo: 'Noia Portus Apostoli', puntos: 23, j: 12, g: 7, e: 2, p: 3, gf: 54, gc: 41 })
  assert.deepEqual(leerClasificacion('1. Equipo A 30\n2. Equipo B 27').map((f) => f.puntos), [30, 27])
})

test('nombres de equipo: tolera mayúsculas, tildes y nombre completo vs corto', () => {
  assert.equal(mismoNombre('Trepalio León Sala', 'trepalio leon sala'), true)
  assert.equal(mismoNombre('Noia Portus Apostoli', 'Noia'), true)
  assert.equal(mismoNombre('Guardo FS', 'Carballiño F.S.'), false)
})

test('leerClasificacionJson acepta el JSON de la descarga automática y rechaza basura', async () => {
  const { leerClasificacionJson } = await import('../src/resultados.js')
  const texto = ['1\tA F.S.\t31\t6\t4\t1\t1\t6\t6\t0\t0\t58\t30', '2\tB\t29\t5\t3\t2\t0\t6\t6\t0\t0\t53\t17', '3\tC\t20\t6\t4\t1\t1\t6\t2\t1\t3\t53\t46', '4\tD\t10\t6\t2\t1\t3\t6\t1\t0\t5\t44\t60'].join('\n')
  const ok = leerClasificacionJson({ actualizado: '2026-12-07T10:00:00Z', jornada: 12, texto })
  assert.equal(ok.jornada, 12)
  assert.equal(leerClasificacionJson({ texto: 'nada' }), null)
  assert.equal(leerClasificacionJson(null), null)
})

test('siglasEquipo: iniciales sin palabras de relleno', async () => {
  const { siglasEquipo } = await import('../src/resultados.js')
  assert.equal(siglasEquipo('Trepalio León Sala'), 'TLS')
  assert.equal(siglasEquipo('O Parrulo F.S.'), 'OP')
  assert.equal(siglasEquipo('Noia Portus Apostoli'), 'NPA')
  assert.equal(siglasEquipo('Valladolid'), 'VAL')
  assert.equal(siglasEquipo(''), '?')
})
