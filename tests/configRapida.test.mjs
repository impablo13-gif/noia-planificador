import test from 'node:test'
import assert from 'node:assert/strict'
import { leerCalendarioTexto, leerCalendarioIcs, aDatosNexo, leerPlantilla, esNuestro, temporadaActual, enlaceBusqueda, FEDERACIONES } from '../src/configRapida.js'

const CLUB = 'Club Deportivo Atlético Sala Ejemplo'

test('reconoce nuestro equipo por palabras significativas', () => {
  assert.equal(esNuestro('ATLETICO SALA EJEMPLO "A"', CLUB), true)
  assert.equal(esNuestro('Rival Fútbol Sala', CLUB), false)
})

test('calendario copiado de una web: fecha en línea previa y separador guion', () => {
  const texto = `Jornada 1 - 13/09/2026
Atlético Sala Ejemplo - Rival Uno FS 18:00
Otro Club - Otro Rival
Jornada 2 - 20/09/2026
Rival Dos - Atlético Sala Ejemplo
Jornada 3 · 27 de septiembre
Rival Tres FS vs Atlético Sala Ejemplo 12:30`
  const p = leerCalendarioTexto(texto, { club: CLUB, temporada: '2026-27' })
  assert.equal(p.length, 3)
  assert.deepEqual(p[0], { fecha: '2026-09-13', jornada: 1, hora: '18:00', rival: 'Rival Uno FS', isHome: true })
  assert.equal(p[1].isHome, false)
  assert.equal(p[2].fecha, '2026-09-27')
  assert.equal(p[2].hora, '12:30')
})

test('calendario en columnas (tabla pegada) y .ics', () => {
  const tabla = '04/10/2026\tAtlético Sala Ejemplo\tRival Cuatro\t19:00'
  const p = leerCalendarioTexto(tabla, { club: CLUB })
  assert.equal(p[0].rival, 'Rival Cuatro')
  const ics = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261011T170000\nSUMMARY:Rival Cinco - Atlético Sala Ejemplo\nEND:VEVENT\nEND:VCALENDAR'
  const i = leerCalendarioIcs(ics, { club: CLUB })
  assert.deepEqual(i[0], { fecha: '2026-10-11', jornada: null, hora: '17:00', rival: 'Rival Cinco', isHome: false })
})

test('a formato Nexo y plantilla rápida', () => {
  const d = aDatosNexo([{ fecha: '2026-09-13', jornada: 1, hora: '18:00', rival: 'Rival Uno FS', isHome: true }, { fecha: '2026-09-20', jornada: 2, rival: 'Rival Uno FS', isHome: false }], { equipo: 'Juvenil' })
  assert.equal(d.opponents.length, 1)
  assert.equal(d.matches[0].opponentId, d.opponents[0].id)
  assert.equal(d.matches[1].vuelta, '2ª Vuelta')
  assert.deepEqual(leerPlantilla('1 Gus Portero\n7. Ana López, Ala-Pívot\nBea\n'), [{ nombre: 'Gus', dorsal: 1, posicion: 'Portero' }, { nombre: 'Ana López', dorsal: 7, posicion: 'Ala-Pívot' }, { nombre: 'Bea', dorsal: '', posicion: 'Ala' }])
  assert.equal(temporadaActual(new Date(2026, 10, 22)), '2026-27')
  assert.match(enlaceBusqueda(FEDERACIONES.find((f) => f.id === 'fgf'), 'Liga Galega'), /google\.com\/search\?q=Galicia/)
})
