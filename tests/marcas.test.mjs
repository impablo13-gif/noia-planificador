import test from 'node:test'
import assert from 'node:assert/strict'
import { segundosDeParte, formatoMinuto, marcasACsv, marcasATexto } from '../src/marcas.js'

test('reloj por partes con pausas', () => {
  assert.equal(segundosDeParte({ acumulado: 0, inicio: 1000 }, 61000), 60)
  assert.equal(segundosDeParte({ acumulado: 125, inicio: null }, 99999), 125)
  assert.equal(formatoMinuto(125), '02:05')
})

test('exportación ordenada por parte y minuto, con comillas escapadas', () => {
  const marcas = [
    { parte: 2, segundo: 30, tipo: 'gol_favor', nota: '' },
    { parte: 1, segundo: 600, tipo: 'error', nota: 'Pérdida "en zona 2"' },
  ]
  const csv = marcasACsv(marcas)
  assert.equal(csv.split('\r\n')[1], '"1";"10:00";"Error a corregir";"Pérdida ""en zona 2"""')
  assert.match(marcasATexto(marcas), /^1ª 10:00 · Error a corregir/)
})
