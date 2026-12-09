// Indexador de carpetas autorizadas por el usuario (File System Access API,
// Chrome/Edge). Solo LEE: nunca modifica, mueve ni borra nada del disco.
// Indexa ruta, nombre, tamaño y fecha; y el comienzo del texto de los
// archivos de texto pequeños (txt, md, csv, json). El resto (PDF, Word…) se
// encuentra por nombre y ruta. Todo queda en este navegador (IndexedDB).
// shortcut: no lee dentro de PDF/Word; añadir un extractor cuando haga falta.

const TEXTO_EXT = ['txt', 'md', 'csv', 'json']
const MAX_TEXTO = 20000 // caracteres por archivo
const MAX_BYTES_TEXTO = 1024 * 1024
const IGNORAR = new Set(['node_modules', '.git', '$recycle.bin', 'system volume information'])

export const normalizar = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const extension = (nombre) => (String(nombre).includes('.') ? String(nombre).split('.').pop().toLowerCase() : '')
export const esTexto = (nombre) => TEXTO_EXT.includes(extension(nombre))

export function entradaDe({ ruta, nombre, size = 0, modificado = 0, texto = '' }) {
  const ext = extension(nombre)
  return { ruta, nombre, ext, size, modificado, texto: texto.slice(0, MAX_TEXTO), clave: normalizar(`${ruta} ${texto.slice(0, MAX_TEXTO)}`) }
}

// Todas las palabras de la consulta deben aparecer (en ruta o texto). Primero
// los que coinciden en el nombre, luego los más recientes.
export function buscar(entradas, consulta, { ext = '', max = 100 } = {}) {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean)
  if (!palabras.length && !ext) return []
  return entradas
    .filter((e) => (!ext || e.ext === ext) && palabras.every((p) => e.clave.includes(p)))
    .map((e) => ({ e, enNombre: palabras.length > 0 && palabras.every((p) => normalizar(e.nombre).includes(p)) }))
    .sort((a, b) => Number(b.enNombre) - Number(a.enNombre) || b.e.modificado - a.e.modificado)
    .slice(0, max)
    .map((x) => x.e)
}

// Fragmento del texto alrededor de la primera palabra encontrada.
export function fragmento(entrada, consulta, ancho = 120) {
  const p = normalizar(consulta).split(/\s+/).filter(Boolean)[0]
  if (!p || !entrada.texto) return ''
  const i = normalizar(entrada.texto).indexOf(p)
  if (i < 0) return ''
  return entrada.texto.slice(Math.max(0, i - ancho / 2), i + ancho / 2).replace(/\s+/g, ' ').trim()
}

// --- Parte de navegador -------------------------------------------------

export const soportaIndice = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

const IDB = 'nexo-indice'
const abrirDb = () => new Promise((res, rej) => {
  const r = indexedDB.open(IDB, 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('carpetas', { keyPath: 'nombre' }); r.result.createObjectStore('entradas', { keyPath: 'id' }) }
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
const tx = (db, store, modo, fn) => new Promise((res, rej) => {
  const t = db.transaction(store, modo)
  const out = fn(t.objectStore(store))
  t.oncomplete = () => res(out?.result)
  t.onerror = () => rej(t.error)
})

export async function carpetasIndexadas() {
  return (await tx(await abrirDb(), 'carpetas', 'readonly', (s) => s.getAll())) || []
}

export async function entradasIndexadas() {
  return (await tx(await abrirDb(), 'entradas', 'readonly', (s) => s.getAll())) || []
}

// Quita solo el índice de esa carpeta; los archivos del disco no se tocan.
export async function quitarCarpeta(nombre) {
  const db = await abrirDb()
  const todas = await tx(db, 'entradas', 'readonly', (s) => s.getAll())
  await tx(db, 'entradas', 'readwrite', (s) => todas.filter((e) => e.carpeta === nombre).forEach((e) => s.delete(e.id)))
  await tx(db, 'carpetas', 'readwrite', (s) => s.delete(nombre))
}

async function* recorrer(dir, ruta) {
  for await (const [nombre, h] of dir.entries()) {
    if (IGNORAR.has(nombre.toLowerCase())) continue
    if (h.kind === 'directory') yield* recorrer(h, `${ruta}/${nombre}`)
    else yield { h, ruta: `${ruta}/${nombre}`, nombre }
  }
}

// Pide al usuario una carpeta (solo lectura) y la indexa. onProgreso(n) cada 50.
export async function indexarCarpeta(onProgreso = () => {}) {
  const raiz = await window.showDirectoryPicker({ id: 'nexo-indice', mode: 'read' })
  return reindexar(raiz, onProgreso)
}

export async function reindexar(raiz, onProgreso = () => {}) {
  if ((await raiz.queryPermission?.({ mode: 'read' })) !== 'granted' && (await raiz.requestPermission?.({ mode: 'read' })) !== 'granted') return { ok: false, motivo: 'permiso' }
  const db = await abrirDb()
  const previas = await tx(db, 'entradas', 'readonly', (s) => s.getAll())
  await tx(db, 'entradas', 'readwrite', (s) => previas.filter((e) => e.carpeta === raiz.name).forEach((e) => s.delete(e.id)))
  let n = 0
  const lote = []
  for await (const { h, ruta, nombre } of recorrer(raiz, raiz.name)) {
    try {
      const f = await h.getFile()
      const texto = esTexto(nombre) && f.size <= MAX_BYTES_TEXTO ? await f.text() : ''
      lote.push({ id: ruta, carpeta: raiz.name, handle: h, ...entradaDe({ ruta, nombre, size: f.size, modificado: f.lastModified, texto }) })
    } catch { /* archivo ilegible o bloqueado: se salta */ }
    if (++n % 50 === 0) onProgreso(n)
  }
  await tx(db, 'entradas', 'readwrite', (s) => lote.forEach((e) => s.put(e)))
  await tx(db, 'carpetas', 'readwrite', (s) => s.put({ nombre: raiz.name, handle: raiz, archivos: lote.length, fecha: new Date().toISOString() }))
  return { ok: true, archivos: lote.length }
}

export async function abrirEntrada(entrada) {
  const f = await entrada.handle.getFile()
  const url = URL.createObjectURL(f)
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
