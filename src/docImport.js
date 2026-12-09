// Importador de documentación: decide a qué sección va cada archivo (vídeo
// de una acción → Playbook, presentación del modelo → Modelo de juego, PDF de
// un rival → Rivales, resto → Documentos), saca el nombre de la acción del
// nombre del archivo y la carpeta de la ruta, y lee el texto de .pptx/.docx
// y el contenido de los .zip que genera Drive al descargar una carpeta.
// Sin dependencias: el ZIP se lee a mano y se descomprime con
// DecompressionStream('deflate-raw') (navegador y Node 18+).

const EXT = (nombre) => (nombre.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()

export const TIPOS = {
  video: { label: 'Vídeo', ext: ['mp4', 'mov', 'm4v', 'webm', 'avi', 'mkv'] },
  presentacion: { label: 'Presentación', ext: ['pptx', 'ppt', 'key', 'odp'] },
  texto: { label: 'Documento', ext: ['docx', 'doc', 'odt', 'txt', 'md', 'rtf'] },
  pdf: { label: 'PDF', ext: ['pdf'] },
  imagen: { label: 'Imagen', ext: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'] },
  hoja: { label: 'Hoja de cálculo', ext: ['xlsx', 'xls', 'csv', 'ods'] },
  zip: { label: 'ZIP', ext: ['zip'] },
}

export function tipoArchivo(nombre) {
  const e = EXT(nombre)
  return Object.keys(TIPOS).find((k) => TIPOS[k].ext.includes(e)) || 'otro'
}

export const DESTINOS = [
  { id: 'playbook', label: 'Playbook (jugada)' },
  { id: 'modelo', label: 'Modelo de juego' },
  { id: 'rival', label: 'Rival (scouting)' },
  { id: 'documentos', label: 'Documentos' },
  { id: 'omitir', label: 'No importar' },
]

const quitarAcentos = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// "03_salida-presion 4x0 (v2).mp4" → "Salida presion 4x0 (v2)"
export function nombreAccion(nombreArchivo) {
  let s = nombreArchivo.replace(/\.[^.]+$/, '')
  s = s.replace(/^\s*\d{1,3}\s*[-_.)]\s*/, '') // numeración inicial "03 - ", "1."
  s = s.replace(/_+/g, ' ').replace(/([a-záéíóúüñ])-(?=[a-záéíóúüñ])/gi, '$1 ').replace(/\s+/g, ' ').trim()
  if (!s) return nombreArchivo
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Carpeta inmediata del archivo dentro de lo que se subió. La carpeta raíz
// elegida (o la del ZIP) no cuenta: "Playbook/ABP/Córner 1.mp4" → "ABP";
// "Playbook/Córner 1.mp4" → null.
export function carpetaDeRuta(ruta) {
  const partes = (ruta || '').split('/').filter(Boolean)
  if (partes.length <= 2) return null
  return partes[partes.length - 2]
}

const PALABRAS_SECCION = [
  ['situacionesEspeciales', ['abp', 'balon parado', 'estrategia', 'corner', 'saque de banda', 'banda', 'falta', 'doble penalti', '5x4', 'portero jugador', 'portero-jugador', 'power play', 'inferioridad', 'superioridad']],
  ['sistemaDefensivo', ['defensa', 'defensivo', 'defensiva', 'presion', 'repliegue', 'sin balon', 'tras perdida']],
  ['sistemaOfensivo', ['ataque', 'ofensivo', 'ofensiva', 'salida', 'circulacion', 'finalizacion', 'con balon', '3-1', '4-0', '4x0', '3x1', 'rotacion']],
  ['identidad', ['identidad', 'filosofia', 'modelo de juego', 'modelo', 'valores', 'estilo']],
  ['conceptos', ['concepto', 'principio', 'subprincipio', 'fundamento']],
  ['bibliografia', ['bibliografia', 'referencia', 'clinic', 'curso', 'congreso', 'apuntes']],
]

export function seccionModeloSugerida(texto) {
  const t = quitarAcentos(texto || '')
  const hit = PALABRAS_SECCION.find(([, palabras]) => palabras.some((p) => t.includes(p)))
  return hit ? hit[0] : 'conceptos'
}

// Rival cuyo nombre aparece en la ruta o el nombre del archivo.
export function rivalSugerido(ruta, rivales) {
  const t = quitarAcentos(ruta || '')
  return rivales.find((r) => r.name && t.includes(quitarAcentos(r.name)))?.id || null
}

// Propuesta para un archivo: destino, nombre y carpeta/sección.
export function proponer({ ruta, nombre }, { rivales = [] } = {}) {
  const tipo = tipoArchivo(nombre)
  const carpeta = carpetaDeRuta(ruta)
  const contexto = `${ruta || nombre}`
  const t = quitarAcentos(contexto)
  const rivalId = rivalSugerido(contexto, rivales)
  const pareceModelo = /modelo|identidad|principio|concepto|sistema|filosof/.test(t)
  const pareceScouting = /scout|rival|informe del rival|analisis rival/.test(t) || !!rivalId
  let destino = 'documentos'
  if (tipo === 'video') destino = pareceScouting && rivalId ? 'documentos' : pareceModelo ? 'modelo' : 'playbook'
  else if (tipo === 'presentacion' || tipo === 'texto') destino = pareceScouting && rivalId ? 'rival' : pareceModelo || tipo === 'presentacion' ? 'modelo' : 'documentos'
  else if (tipo === 'pdf') destino = pareceScouting && rivalId ? 'rival' : pareceModelo ? 'modelo' : 'documentos'
  else if (tipo === 'zip') destino = 'omitir'
  return {
    tipo,
    destino,
    nombre: tipo === 'video' ? nombreAccion(nombre) : nombre.replace(/\.[^.]+$/, ''),
    carpeta,
    seccion: seccionModeloSugerida(contexto),
    rivalId,
  }
}

// Ya existe una jugada con ese nombre en esa carpeta (para no duplicar si
// se vuelve a subir la misma carpeta de Drive).
export function jugadaDuplicada(nombre, carpetaNombre, jugadas, carpetas) {
  const n = quitarAcentos(nombre).trim()
  const carpetaId = carpetaNombre ? carpetas.find((c) => quitarAcentos(c.nombre) === quitarAcentos(carpetaNombre))?.id || '__nueva__' : null
  return jugadas.some((j) => quitarAcentos(j.nombre || '').trim() === n && (j.carpetaId || null) === carpetaId)
}

// ---------- ZIP ----------

function u16(v, o) { return v.getUint16(o, true) }
function u32(v, o) { return v.getUint32(o, true) }

// Lista las entradas de un ZIP leyendo el directorio central.
export function listarZip(buffer) {
  const v = new DataView(buffer)
  let eocd = -1
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 65557); i--) {
    if (u32(v, i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('no es un ZIP válido')
  const total = u16(v, eocd + 10)
  let p = u32(v, eocd + 16)
  const out = []
  const dec = new TextDecoder()
  for (let k = 0; k < total; k++) {
    if (u32(v, p) !== 0x02014b50) break
    const flags = u16(v, p + 8)
    const metodo = u16(v, p + 10)
    const comprimido = u32(v, p + 20)
    const tamano = u32(v, p + 24)
    const ln = u16(v, p + 28)
    const lx = u16(v, p + 30)
    const lc = u16(v, p + 32)
    const local = u32(v, p + 42)
    const bytes = new Uint8Array(buffer, p + 46, ln)
    const nombre = flags & 0x800 ? dec.decode(bytes) : decodificarCp437(bytes)
    out.push({ nombre, metodo, comprimido, tamano, local })
    p += 46 + ln + lx + lc
  }
  return out
}

// Nombres sin la marca UTF-8: Windows/Drive suelen usar UTF-8 igualmente;
// si no es UTF-8 válido, se lee como latin1.
function decodificarCp437(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('latin1').decode(bytes) }
}

export async function leerEntradaZip(buffer, entrada) {
  const v = new DataView(buffer)
  const p = entrada.local
  if (u32(v, p) !== 0x04034b50) throw new Error(`entrada dañada: ${entrada.nombre}`)
  const inicio = p + 30 + u16(v, p + 26) + u16(v, p + 28)
  const datos = new Uint8Array(buffer, inicio, entrada.comprimido)
  if (entrada.metodo === 0) return datos.slice()
  if (entrada.metodo !== 8) throw new Error(`compresión no soportada en ${entrada.nombre}`)
  const ds = new DecompressionStream('deflate-raw')
  const flujo = new Blob([datos]).stream().pipeThrough(ds)
  return new Uint8Array(await new Response(flujo).arrayBuffer())
}

// Archivos de un ZIP (sin carpetas ni basura del sistema).
export function archivosUtilesZip(entradas) {
  return entradas.filter((e) => !e.nombre.endsWith('/') && !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)/i.test(e.nombre))
}

// ---------- Texto de .pptx / .docx ----------

const decodificarXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')

export function textoDiapositiva(xml) {
  // Un párrafo <a:p> por línea; dentro, los fragmentos <a:t>.
  return (xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) || [])
    .map((p) => (p.match(/<a:t>([\s\S]*?)<\/a:t>/g) || []).map((t) => decodificarXml(t.replace(/<\/?a:t>/g, ''))).join(''))
    .map((l) => l.trim())
    .filter(Boolean)
}

export function textoDocx(xml) {
  return (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || [])
    .map((p) => (p.match(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g) || []).map((t) => decodificarXml(t.replace(/<w:t(?: [^>]*)?>|<\/w:t>/g, ''))).join(''))
    .map((l) => l.trim())
    .filter(Boolean)
}

// Texto legible de una presentación o documento de Office. Devuelve
// { diapositivas: [{ n, lineas }] } o { parrafos: [] }.
export async function extraerTextoOffice(buffer, nombre) {
  const entradas = listarZip(buffer)
  const dec = new TextDecoder()
  if (EXT(nombre) === 'pptx') {
    const slides = entradas
      .filter((e) => /^ppt\/slides\/slide\d+\.xml$/.test(e.nombre))
      .sort((a, b) => Number(a.nombre.match(/(\d+)\.xml$/)[1]) - Number(b.nombre.match(/(\d+)\.xml$/)[1]))
    const diapositivas = []
    for (const e of slides) {
      const lineas = textoDiapositiva(dec.decode(await leerEntradaZip(buffer, e)))
      diapositivas.push({ n: Number(e.nombre.match(/(\d+)\.xml$/)[1]), lineas })
    }
    return { diapositivas }
  }
  if (EXT(nombre) === 'docx') {
    const doc = entradas.find((e) => e.nombre === 'word/document.xml')
    if (!doc) return { parrafos: [] }
    return { parrafos: textoDocx(dec.decode(await leerEntradaZip(buffer, doc))) }
  }
  return null
}

// ---- Lectura de texto de cualquier documento (para buscar dentro y para la IA) ----
const inflar = async (datos) => new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
const cadenaPdf = (s) => s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (_, c) => ({ n: '\n', r: '', t: ' ', b: '', f: '' })[c] ?? (/^[0-7]+$/.test(c) ? String.fromCharCode(parseInt(c, 8)) : c.length > 1 ? '' : c))

// PDF con texto normal (Word, Google Docs, informes exportados). shortcut: sin OCR ni fuentes con CMap propio; un PDF escaneado devuelve ''.
export async function textoPdf(buffer) {
  const bytes = new Uint8Array(buffer)
  const s = new TextDecoder('latin1').decode(bytes)
  const lineas = []
  for (const m of s.matchAll(/stream\r?\n/g)) {
    const ini = m.index + m[0].length
    const fin = s.indexOf('endstream', ini)
    if (fin < 0) continue
    let cont
    try {
      let f = fin
      if (bytes[f - 1] === 10) f--
      if (bytes[f - 1] === 13) f--
      cont = new TextDecoder('latin1').decode(await inflar(bytes.subarray(ini, f)))
    } catch { continue }
    if (!/\bBT\b/.test(cont)) continue
    let actual = ''
    for (const t of cont.matchAll(/\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^)\\]|\\.)*)\)\s*(?:Tj|'|")|(T\*|\bET\b|-?[\d.]+\s+-?[\d.]+\s+T[dD])/g)) {
      if (t[1] != null) actual += [...t[1].matchAll(/\(((?:[^)\\]|\\.)*)\)|(-?[\d.]+)/g)].map((x) => (x[1] != null ? cadenaPdf(x[1]) : Number(x[2]) < -200 ? ' ' : '')).join('')
      else if (t[2] != null) actual += cadenaPdf(t[2])
      else if (/^T\*|^ET/.test(t[3]) || Math.abs(Number(t[3].split(/\s+/)[1])) > 1) { if (actual.trim()) lineas.push(actual.trim()); actual = '' }
    }
    if (actual.trim()) lineas.push(actual.trim())
  }
  const txt = lineas.join('\n')
  return txt.replace(/\s/g, '').length < 20 ? '' : txt
}

const sinEtiquetas = (xml) => xml.replace(/<text:(?:line-break|tab)\/>/g, ' ').replace(/<\/text:[ph]>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')

// Texto plano de un archivo; '' si no se puede leer (imagen, vídeo, PDF escaneado…).
export async function extraerTexto(buffer, nombre) {
  const e = EXT(nombre)
  if (['txt', 'md', 'csv'].includes(e)) return new TextDecoder().decode(buffer)
  if (e === 'pdf') return textoPdf(buffer)
  if (e === 'pptx' || e === 'docx') return textoParaModelo(await extraerTextoOffice(buffer, nombre), nombre).replace(/^— De .*? —\n/, '')
  if (e === 'odt') {
    const c = listarZip(buffer).find((x) => x.nombre === 'content.xml')
    return c ? sinEtiquetas(new TextDecoder().decode(await leerEntradaZip(buffer, c))).trim() : ''
  }
  if (e === 'xlsx') {
    const XLSX = await import('xlsx-js-style')
    const libro = XLSX.read(buffer, { type: 'array' })
    return libro.SheetNames.map((n) => `[${n}]\n${XLSX.utils.sheet_to_csv(libro.Sheets[n]).replace(/(,+)?\n/g, '\n').trim()}`).join('\n\n')
  }
  return ''
}

// Texto plano para pegar en una sección del modelo de juego.
export function textoParaModelo(extraido, nombreArchivo) {
  if (!extraido) return ''
  const cuerpo = extraido.diapositivas
    ? extraido.diapositivas.filter((d) => d.lineas.length).map((d) => `[Diapositiva ${d.n}]\n${d.lineas.join('\n')}`).join('\n\n')
    : (extraido.parrafos || []).join('\n')
  if (!cuerpo.trim()) return ''
  return `— De «${nombreArchivo}» —\n${cuerpo}`
}

export function formatoTamano(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}
