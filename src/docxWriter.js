// Generador mínimo de documentos Word (.docx) sin dependencias: párrafos,
// tablas con colores, viñetas e imágenes (campogramas). El resultado se abre
// y se edita en Word, LibreOffice o Google Docs. Lógica pura: devuelve los
// bytes del archivo.

// ---------- ZIP (sin compresión) ----------

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const enc = new TextEncoder()

export function zipStore(archivos) {
  const partes = []
  const central = []
  let offset = 0
  archivos.forEach(({ nombre, datos }) => {
    const nb = enc.encode(nombre)
    const d = typeof datos === 'string' ? enc.encode(datos) : datos
    const crc = crc32(d)
    const loc = new DataView(new ArrayBuffer(30))
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x800, true)
    loc.setUint32(14, crc, true); loc.setUint32(18, d.length, true); loc.setUint32(22, d.length, true); loc.setUint16(26, nb.length, true)
    partes.push(new Uint8Array(loc.buffer), nb, d)
    const cen = new DataView(new ArrayBuffer(46))
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x800, true)
    cen.setUint32(16, crc, true); cen.setUint32(20, d.length, true); cen.setUint32(24, d.length, true); cen.setUint16(28, nb.length, true); cen.setUint32(42, offset, true)
    central.push(new Uint8Array(cen.buffer), nb)
    offset += 30 + nb.length + d.length
  })
  const tamCentral = central.reduce((a, x) => a + x.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, offset, true)
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)]
  const out = new Uint8Array(todo.reduce((a, x) => a + x.length, 0))
  let p = 0
  todo.forEach((x) => { out.set(x, p); p += x.length })
  return out
}

// ---------- DOCX ----------

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// run: { t, b, i, color, size (pt), caps }
function run(r) {
  if (typeof r === 'string') r = { t: r }
  const pr = [r.b ? '<w:b/>' : '', r.i ? '<w:i/>' : '', r.caps ? '<w:caps/>' : '', r.color ? `<w:color w:val="${r.color}"/>` : '', r.size ? `<w:sz w:val="${Math.round(r.size * 2)}"/>` : ''].join('')
  const lineas = String(r.t ?? '').split('\n')
  return lineas.map((l, i) => `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(l)}</w:t></w:r>`).join('')
}

// p(runs, { align, spacingAfter, bullet, shade, keepNext })
export function p(runs, o = {}) {
  const lista = Array.isArray(runs) ? runs : [runs]
  const ppr = [
    o.bullet ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '',
    o.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.shade}"/>` : '',
    `<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}"/>`,
    o.align ? `<w:jc w:val="${o.align}"/>` : '',
  ].join('')
  return `<w:p><w:pPr>${ppr}</w:pPr>${lista.map((x) => (x && x.img ? x.img : run(x))).join('')}</w:p>`
}

// celda: { c: [xml de párrafos], w (twips), fill, span, vAlign }
// tabla(filas: celda[][], { anchos, borde })
export function tabla(filas, o = {}) {
  const borde = o.borde ?? 'BFC6D4'
  const bordes = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="${borde}"/>`).join('')
  const grid = (o.anchos || []).map((w) => `<w:gridCol w:w="${w}"/>`).join('')
  const filasXml = filas.map((fila) => `<w:tr>${fila.map((c, i) => {
    const w = c.w ?? (o.anchos ? o.anchos.slice(i, i + (c.span || 1)).reduce((a, b) => a + b, 0) : 0)
    const tcpr = [w ? `<w:tcW w:w="${w}" w:type="dxa"/>` : '', c.span > 1 ? `<w:gridSpan w:val="${c.span}"/>` : '', c.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${c.fill}"/>` : '', `<w:vAlign w:val="${c.vAlign || 'top'}"/>`].join('')
    const cont = (Array.isArray(c.c) ? c.c : [c.c]).filter(Boolean).join('') || p('')
    return `<w:tc><w:tcPr>${tcpr}</w:tcPr>${cont}</w:tc>`
  }).join('')}</w:tr>`).join('')
  return `<w:tbl><w:tblPr><w:tblW w:w="${o.ancho || 0}" w:type="${o.ancho ? 'dxa' : 'auto'}"/><w:tblBorders>${bordes}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${filasXml}</w:tbl>`
}

// Documento con imágenes: doc.imagen(bytes, 'jpeg'|'png', anchoCm, altoCm) devuelve un run.
export function crearDocumento({ horizontal = false } = {}) {
  const medios = []
  const imagen = (bytes, ext, anchoCm, altoCm) => {
    const n = medios.length + 1
    medios.push({ nombre: `media/img${n}.${ext}`, bytes, ext, rid: `rIdImg${n}` })
    const cx = Math.round(anchoCm * 360000)
    const cy = Math.round(altoCm * 360000)
    return { img: `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Imagen ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="img${n}.${ext}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` }
  }
  const generar = (cuerpoXml) => {
    const [w, h] = horizontal ? [16838, 11906] : [11906, 16838]
    const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${cuerpoXml}<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"${horizontal ? ' w:orient="landscape"' : ''}/><w:pgMar w:top="680" w:right="680" w:bottom="680" w:left="680" w:header="340" w:footer="340" w:gutter="0"/></w:sectPr></w:body></w:document>`
    const tipos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`
    const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${medios.map((m) => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.nombre}"/>`).join('')}</Relationships>`
    const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="19"/><w:lang w:val="es-ES"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="250" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`
    const numeracion = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="300" w:hanging="200"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`
    return zipStore([
      { nombre: '[Content_Types].xml', datos: tipos },
      { nombre: '_rels/.rels', datos: rels },
      { nombre: 'word/document.xml', datos: documento },
      { nombre: 'word/_rels/document.xml.rels', datos: docRels },
      { nombre: 'word/styles.xml', datos: estilos },
      { nombre: 'word/numbering.xml', datos: numeracion },
      ...medios.map((m) => ({ nombre: `word/${m.nombre}`, datos: m.bytes })),
    ])
  }
  return { imagen, generar }
}

export const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

// Tamaño (px) de un JPEG o PNG leyendo la cabecera, para respetar proporción.
export function tamanoImagen(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return { w: (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19], h: (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23], ext: 'png' }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2
    while (i < bytes.length) {
      if (bytes[i] !== 0xff) { i++; continue }
      const m = bytes[i + 1]
      const len = (bytes[i + 2] << 8) | bytes[i + 3]
      if (m >= 0xc0 && m <= 0xc3) return { h: (bytes[i + 5] << 8) | bytes[i + 6], w: (bytes[i + 7] << 8) | bytes[i + 8], ext: 'jpeg' }
      i += 2 + len
    }
    return { w: 4, h: 3, ext: 'jpeg' }
  }
  return null
}
