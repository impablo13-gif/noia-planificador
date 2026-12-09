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

test('selecciones: alias, concentraciones y club de origen en la plantilla', async () => {
  const { aliasSeleccion, entrenosConcentraciones, esSeleccion, federacionPorDefecto, FEDERACIONES: F } = await import('../src/configRapida.js')
  assert.equal(esSeleccion('sel-autonomica'), true)
  assert.equal(federacionPorDefecto('sel-nacional', 'fgf'), 'rfef')
  assert.deepEqual(aliasSeleccion('sel-autonomica', F.find((f) => f.id === 'fgf')), ['Galicia'])
  assert.deepEqual(aliasSeleccion('sel-nacional'), ['España'])
  const e = entrenosConcentraciones([{ desde: '2027-01-02', hasta: '2027-01-04', hora: '10:00', lugar: 'Sede' }])
  assert.deepEqual(e.map((x) => x.date), ['2027-01-02', '2027-01-03', '2027-01-04'])
  assert.equal(e[0].label, 'Concentración · Sede')
  assert.deepEqual(leerPlantilla('7 Ana López Ala (Club Uno FS)'), [{ nombre: 'Ana López', dorsal: 7, posicion: 'Ala', clubProcedencia: 'Club Uno FS' }])
  const p = leerCalendarioTexto('Viernes 8 de enero\nGalicia - Asturias 10:00\nMadrid - Cataluña', { club: 'Selección Gallega Sub-19', alias: ['Galicia'], temporada: '2026-27' })
  assert.deepEqual(p, [{ fecha: '2027-01-08', jornada: null, hora: '10:00', rival: 'Asturias', isHome: true }])
  const d = aDatosNexo(p, { competicion: 'Campeonato', nombreCompeticion: 'Cto. de España' })
  assert.equal(d.matches[0].vuelta, null)
  assert.equal(d.matches[0].competition, 'Campeonato')
})

test('fotos y escudos en bloque: por nombre de archivo o dorsal', async () => {
  const { asignarImagenes } = await import('../src/configRapida.js')
  const jugadores = [{ clave: 'a', nombre: 'Prueba Uno', dorsal: 1 }, { clave: 'b', nombre: 'Prueba Dos', dorsal: 7 }, { clave: 'c', nombre: 'Otra Persona', dorsal: 10 }]
  assert.deepEqual(asignarImagenes(['7.jpg', 'otra_persona.png', 'prueba-uno.JPG', 'desconocido.png'], jugadores), { 0: 'b', 1: 'c', 2: 'a' })
  const rivales = [{ clave: 'r1', nombre: 'Rival Uno FS' }, { clave: 'r2', nombre: 'Rival Dos' }]
  assert.deepEqual(asignarImagenes(['escudo rival dos.png', 'RIVAL_UNO.png'], rivales), { 0: 'r2', 1: 'r1' })
})
