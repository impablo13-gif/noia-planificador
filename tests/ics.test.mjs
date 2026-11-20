import test from 'node:test'
import assert from 'node:assert/strict'
import { generarIcs } from '../src/calendarioIcs.js'

test('ics válido con evento con hora, sin hora y caracteres escapados', () => {
  const ics = generarIcs([
    { uid: 'e1', fecha: '2026-11-23', hora: '19:00', minutos: 90, titulo: 'Entreno', lugar: 'Pab. Alonso Rodríguez, Noia' },
    { uid: 'p1', fecha: '2026-11-28', hora: '', titulo: 'Partido vs Rival; J11', descripcion: 'Citación 16:45\nTraer DNI' },
    { uid: 'n1', fecha: '2026-12-31', hora: '23:30', minutos: 60, titulo: 'Cruza medianoche' },
  ], 'Juvenil DH')
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/)
  assert.match(ics, /DTSTART:20261123T190000\r\nDTEND:20261123T203000/)
  assert.match(ics, /DTSTART;VALUE=DATE:20261128/)
  assert.ok(ics.includes(String.raw`SUMMARY:Partido vs Rival\; J11`))
  assert.ok(ics.includes(String.raw`DESCRIPTION:Citación 16:45\nTraer DNI`))
  assert.ok(ics.includes(String.raw`LOCATION:Pab. Alonso Rodríguez\, Noia`))
  assert.match(ics, /DTEND:20270101T003000/)
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 3)
  assert.match(ics, /END:VCALENDAR\r\n$/)
})

test('ninguna línea supera 75 bytes aunque lleve tildes', () => {
  const ics = generarIcs([{ uid: 'x', fecha: '2026-11-23', hora: '19:00', titulo: 'Ñ'.repeat(60), lugar: 'Pabellón Rúa Calzada Nº 2, Noia (A Coruña), con acentos áéíóú y más texto' }], 'Equipo')
  const enc = new TextEncoder()
  ics.split('\r\n').forEach((l) => assert.ok(enc.encode(l).length <= 75, l))
})
