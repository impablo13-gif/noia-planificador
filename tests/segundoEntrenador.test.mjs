import test from 'node:test'
import assert from 'node:assert/strict'
import { hojaBanquillo, sugerenciaEnsayoAbp, guionDescanso, resumenRival, amarillasEnPista, bloqueActual, resumenSaques, resumenPenaltis, revisarAcuerdos, termometro, seguimientoMenosMinutos, parejasYTrios } from '../src/segundoEntrenador.js'

const players = [{ id: 'a', nombre: 'Ana', dorsal: 7, stats: { amarillas: 4 } }, { id: 'b', nombre: 'Bea', dorsal: 10, stats: { amarillas: 1 } }]

test('antes del partido: hoja de banquillo y ensayo de ABP', () => {
  const h = hojaBanquillo({ match: { date: '2026-12-05', isHome: true, convocatoria: { jugadores: ['a', 'b'], inicial: ['a'] } }, rival: 'Rival', players, abp: { 'SE-of': { Ejecutor: 'b' } }, rotacion: { bloques: [{ nombre: 'A', jugadores: ['a', 'b'], minutos: 3 }] }, ciclo: 5 })
  assert.deepEqual(h.inicial, ['7 Ana'])
  assert.deepEqual(h.amarillasRiesgo, ['Ana'])
  assert.equal(h.abp[0].roles[0], 'Ejecutor: 10 Bea')
  assert.equal(h.bloques[0], "A: 7 Ana, 10 Bea (3')")
  const sug = sugerenciaEnsayoAbp({ date: '2026-12-05' }, [{ fecha: '2026-12-04', bloques: [{ nombre: 'Rondo', contenido: 'AP' }] }])
  assert.equal(sug.tiene, false)
})

test('durante el partido: guion del descanso, rival, amarillas y bloques', () => {
  const g = guionDescanso({ notas: [{ categoria: 'Defensa', texto: 'cerrar pívot', parte: 1 }, { categoria: 'Defensa', texto: 'saltar antes', parte: 1 }, { categoria: 'ABP', texto: 'SE corto', parte: 1 }], parte: 1, marcador: { nos: 1, ellos: 2, faltasNos: 3, faltasEllos: 1 } })
  assert.equal(g.puntos[0].categoria, 'Defensa')
  assert.match(g.texto, /Marcador 1-2/)
  const r = resumenRival([{ tipo: 'sistema', valor: '4-0' }, { tipo: 'sistema', valor: '4-0' }, { tipo: 'abp', lado: 'derecha', resultado: 'tiro' }])
  assert.equal(r.sistemas[0][0], '4-0')
  assert.match(r.texto, /1 ABP/)
  assert.deepEqual(amarillasEnPista({ enPista: ['a', 'b'], amarillas: ['a'], players }), ['Ana'])
  const b = bloqueActual([{ nombre: 'A', minutos: 3 }, { nombre: 'B', minutos: 3 }], 200)
  assert.equal(b.actual.nombre, 'B')
})

test('saques, penaltis, acuerdos, termómetro y menos minutos', () => {
  const s = resumenSaques([{ equipo: 'propio', distancia: 'corto', lado: 'izquierda' }, { equipo: 'propio', distancia: 'largo', lado: 'izquierda', perdido: true }], 'propio')
  assert.equal(s.perdidosPct, 50)
  const p = resumenPenaltis([{ equipo: 'propio', lanzador: 'Ana', lado: 'izquierda', gol: true }, { equipo: 'propio', lanzador: 'Ana', lado: 'izquierda', gol: false }])
  assert.equal(p[0].pct, 50)
  assert.equal(p[0].ladoFavorito, 'izquierda')
  const a = revisarAcuerdos([{ texto: 'cerrar la línea de pase al pívot', fecha: '2026-11-28' }], [{ fecha: '2026-11-30', objetivo: 'Defensa del pívot y líneas de pase' }])
  assert.equal(a[0].trabajadoEn, '2026-11-30')
  assert.equal(termometro([{ fecha: '2026-11-01', nivel: 4 }, { fecha: '2026-11-08', nivel: 2 }]).tendencia, -1)
  const m = seguimientoMenosMinutos([{ player: { id: 'a', nombre: 'Ana', posicion: 'Ala' }, pct: 10, rachaSinJugar: 3 }], [])
  assert.match(m[0].texto, /Sin conversación/)
})

test('parejas y tríos como subconjuntos de los cinco en pista', () => {
  const partido = {
    id: 'm1', halfLength: 20,
    rotations: ['A', 'B', 'C', 'D', 'E'].map((n) => ({ half: 1, playerName: n, startRemaining: 1200, endRemaining: 0 })),
    goalEvents: [{ type: 'for', onCourt: ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name })) }],
  }
  const r = parejasYTrios([partido])
  assert.equal(r.parejas.length, 10)
  assert.equal(r.trios.length, 10)
  assert.equal(r.parejas[0].gf, 1)
  assert.equal(r.parejas[0].minutos, 20)
})
