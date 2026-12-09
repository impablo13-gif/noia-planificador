import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateRawSync } from 'node:zlib'
import { nombreAccion, carpetaDeRuta, tipoArchivo, proponer, seccionModeloSugerida, jugadaDuplicada, listarZip, leerEntradaZip, archivosUtilesZip, extraerTextoOffice, textoParaModelo, textoDiapositiva } from '../src/docImport.js'

// ZIP mínimo (una entrada deflate y otra sin comprimir) para probar el lector.
function crearZip(archivos) {
  const locales = []
  const centrales = []
  let offset = 0
  archivos.forEach(({ nombre, contenido, guardar }) => {
    const nb = Buffer.from(nombre, 'utf8')
    const datos = Buffer.from(contenido, 'utf8')
    const comp = guardar ? datos : deflateRawSync(datos)
    const metodo = guardar ? 0 : 8
    const loc = Buffer.alloc(30)
    loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x800, 6); loc.writeUInt16LE(metodo, 8)
    loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(datos.length, 22); loc.writeUInt16LE(nb.length, 26)
    locales.push(loc, nb, comp)
    const cen = Buffer.alloc(46)
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x800, 8); cen.writeUInt16LE(metodo, 10)
    cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(datos.length, 24); cen.writeUInt16LE(nb.length, 28); cen.writeUInt32LE(offset, 42)
    centrales.push(cen, nb)
    offset += 30 + nb.length + comp.length
  })
  const cd = Buffer.concat(centrales)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(archivos.length, 8); end.writeUInt16LE(archivos.length, 10)
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16)
  const buf = Buffer.concat([...locales, cd, end])
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)
}

test('nombre de la acción y carpeta salen del archivo y la ruta', () => {
  assert.equal(nombreAccion('03_salida-presion 4-0.mp4'), 'Salida presion 4-0')
  assert.equal(nombreAccion('Córner 2 - bloqueo.mp4'), 'Córner 2 - bloqueo')
  assert.equal(carpetaDeRuta('Playbook/ABP/Córner 1.mp4'), 'ABP')
  assert.equal(carpetaDeRuta('Playbook/Córner 1.mp4'), null)
  assert.equal(carpetaDeRuta('Córner 1.mp4'), null)
  assert.equal(tipoArchivo('Modelo.PPTX'), 'presentacion')
  assert.equal(tipoArchivo('x.MOV'), 'video')
})

test('propuesta de destino por tipo y contexto', () => {
  const rivales = [{ id: 'r1', name: 'Burela' }]
  assert.equal(proponer({ ruta: 'Playbook/ABP/Córner 1.mp4', nombre: 'Córner 1.mp4' }).destino, 'playbook')
  const m = proponer({ ruta: 'Metodologia/Modelo de juego 26-27.pptx', nombre: 'Modelo de juego 26-27.pptx' })
  assert.equal(m.destino, 'modelo')
  assert.equal(m.seccion, 'identidad')
  const r = proponer({ ruta: 'Scouting/Burela/informe.pdf', nombre: 'informe.pdf' }, { rivales })
  assert.equal(r.destino, 'rival')
  assert.equal(r.rivalId, 'r1')
  assert.equal(proponer({ ruta: 'Club/calendario.pdf', nombre: 'calendario.pdf' }).destino, 'documentos')
  assert.equal(seccionModeloSugerida('Defensa presionante'), 'sistemaDefensivo')
  assert.equal(seccionModeloSugerida('ABP córners'), 'situacionesEspeciales')
})

test('detecta jugadas ya importadas', () => {
  const carpetas = [{ id: 'c1', nombre: 'ABP' }]
  const jugadas = [{ nombre: 'Córner 1', carpetaId: 'c1' }, { nombre: 'Salida', carpetaId: null }]
  assert.equal(jugadaDuplicada('corner 1', 'abp', jugadas, carpetas), true)
  assert.equal(jugadaDuplicada('Córner 1', 'Ataque', jugadas, carpetas), false)
  assert.equal(jugadaDuplicada('Salida', null, jugadas, carpetas), true)
})

test('lee ZIP (deflate y sin comprimir) y el texto de un pptx', async () => {
  const slide = (t) => `<p:sld><a:p><a:r><a:t>${t}</a:t></a:r></a:p><a:p><a:r><a:t>Línea &amp; dos</a:t></a:r></a:p></p:sld>`
  const zip = crearZip([
    { nombre: 'ppt/slides/slide2.xml', contenido: slide('Defensa') },
    { nombre: 'ppt/slides/slide1.xml', contenido: slide('Identidad'), guardar: true },
    { nombre: '__MACOSX/basura', contenido: 'x' },
    { nombre: 'carpeta/', contenido: '' , guardar: true },
  ])
  const entradas = listarZip(zip)
  assert.equal(entradas.length, 4)
  assert.equal(archivosUtilesZip(entradas).length, 2)
  const bytes = await leerEntradaZip(zip, entradas[0])
  assert.match(new TextDecoder().decode(bytes), /Defensa/)
  const ex = await extraerTextoOffice(zip, 'modelo.pptx')
  assert.deepEqual(ex.diapositivas.map((d) => d.n), [1, 2])
  assert.deepEqual(ex.diapositivas[0].lineas, ['Identidad', 'Línea & dos'])
  const txt = textoParaModelo(ex, 'modelo.pptx')
  assert.match(txt, /^— De «modelo\.pptx» —\n\[Diapositiva 1\]\nIdentidad/)
  assert.deepEqual(textoDiapositiva('<a:p><a:r><a:t>a</a:t></a:r><a:r><a:t>b</a:t></a:r></a:p>'), ['ab'])
})

test('texto de un docx', async () => {
  const zip = crearZip([{ nombre: 'word/document.xml', contenido: '<w:document><w:p><w:r><w:t>Principio 1</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Fijar </w:t></w:r><w:r><w:t>y romper</w:t></w:r></w:p></w:document>' }])
  const ex = await extraerTextoOffice(zip, 'conceptos.docx')
  assert.deepEqual(ex.parrafos, ['Principio 1', 'Fijar y romper'])
})
