// Copia de seguridad completa de la app: todas las claves noia-plan:* de
// localStorage + todos los archivos (fotos, escudos, PDFs) de IndexedDB, en
// un único JSON descargable. Existe porque toda la app vive solo en el
// almacenamiento del navegador — si ese navegador/perfil se resetea, se
// pierde todo lo que no esté en un backup como este.

import { allStorageKeys, getAllFiles, putFileWithId } from './db.js'

const LAST_BACKUP_KEY = 'noia-plan:lastBackupAt'

function blobToDataUri(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function dataUriToBlob(dataUri) {
  const res = await fetch(dataUri)
  return res.blob()
}

export async function buildBackup() {
  const keys = allStorageKeys()
  const localStorageDump = {}
  Object.values(keys).forEach((k) => {
    const raw = localStorage.getItem(k)
    if (raw != null) localStorageDump[k] = raw
  })

  const files = await getAllFiles()
  const filesDump = await Promise.all(
    files.map(async (f) => ({
      id: f.id,
      name: f.name,
      type: f.type,
      createdAt: f.createdAt,
      dataUri: await blobToDataUri(f.blob),
    })),
  )

  return {
    formato: 'noia-plan-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    localStorage: localStorageDump,
    files: filesDump,
  }
}

export async function downloadBackup() {
  const backup = await buildBackup()
  const json = JSON.stringify(backup)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const stamp = backup.exportedAt.slice(0, 10)
  a.href = url
  a.download = `noia-plan-backup-${stamp}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  localStorage.setItem(LAST_BACKUP_KEY, backup.exportedAt)
  return backup
}

export function isBackupFile(data) {
  return !!data && data.formato === 'noia-plan-backup'
}

export async function restoreBackup(data) {
  if (!isBackupFile(data)) throw new Error('ese archivo no parece una copia de seguridad de esta app')

  Object.entries(data.localStorage || {}).forEach(([key, value]) => {
    localStorage.setItem(key, value)
  })

  let filesRestored = 0
  for (const f of data.files || []) {
    const blob = await dataUriToBlob(f.dataUri)
    await putFileWithId(f.id, blob, f.name, f.type, f.createdAt)
    filesRestored++
  }

  return {
    keysRestored: Object.keys(data.localStorage || {}).length,
    filesRestored,
    exportedAt: data.exportedAt,
  }
}

export function getLastBackupAt() {
  return localStorage.getItem(LAST_BACKUP_KEY)
}

// ---------- Copia automática en una carpeta ----------
// Opcional. Con el permiso del navegador (Chrome/Edge) Nexo escribe una copia
// al día en la carpeta que elijas — por ejemplo la de Google Drive para
// escritorio u OneDrive, que la sube sola a la nube — y conserva las 7 más
// recientes. Gratis y sin servidor.

const IDB_COPIAS = 'nexo-copias'
const AUTO_KEY = 'nexo:copia-auto'
const MAX_COPIAS = 7

export const soportaCarpeta = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window

function idbCopias() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_COPIAS, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('h')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

async function guardarHandle(h) {
  const db = await idbCopias()
  await new Promise((res, rej) => { const tx = db.transaction('h', 'readwrite'); h ? tx.objectStore('h').put(h, 'carpeta') : tx.objectStore('h').delete('carpeta'); tx.oncomplete = res; tx.onerror = () => rej(tx.error) })
}

export async function leerHandle() {
  try {
    const db = await idbCopias()
    return await new Promise((res) => { const tx = db.transaction('h', 'readonly'); const q = tx.objectStore('h').get('carpeta'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null) })
  } catch { return null }
}

export function estadoCopiaAuto() {
  try { return JSON.parse(localStorage.getItem(AUTO_KEY) || 'null') } catch { return null }
}

export async function elegirCarpetaCopias() {
  const h = await window.showDirectoryPicker({ id: 'nexo-copias', mode: 'readwrite' })
  await guardarHandle(h)
  localStorage.setItem(AUTO_KEY, JSON.stringify({ carpeta: h.name, ultima: null }))
  return copiaEnCarpeta({ pedirPermiso: true })
}

export async function quitarCarpetaCopias() {
  await guardarHandle(null)
  localStorage.removeItem(AUTO_KEY)
}

// Escribe la copia de hoy. Sin permiso concedido no hace nada (no molesta):
// devuelve { ok: false, motivo }.
export async function copiaEnCarpeta({ pedirPermiso = false } = {}) {
  const h = await leerHandle()
  if (!h) return { ok: false, motivo: 'sin_carpeta' }
  let perm = await h.queryPermission?.({ mode: 'readwrite' })
  if (perm !== 'granted' && pedirPermiso) perm = await h.requestPermission?.({ mode: 'readwrite' })
  if (perm !== 'granted') return { ok: false, motivo: 'permiso' }
  const backup = await buildBackup()
  const nombre = `nexo-copia-${backup.exportedAt.slice(0, 10)}.json`
  const f = await h.getFileHandle(nombre, { create: true })
  const w = await f.createWritable()
  await w.write(JSON.stringify(backup))
  await w.close()
  const viejas = []
  for await (const [n] of h.entries()) if (/^nexo-copia-\d{4}-\d{2}-\d{2}\.json$/.test(n)) viejas.push(n)
  viejas.sort().slice(0, Math.max(0, viejas.length - MAX_COPIAS)).forEach((n) => h.removeEntry(n).catch(() => {}))
  localStorage.setItem(AUTO_KEY, JSON.stringify({ carpeta: h.name, ultima: backup.exportedAt }))
  localStorage.setItem(LAST_BACKUP_KEY, backup.exportedAt)
  return { ok: true, nombre }
}

// Al abrir la app: si hay carpeta con permiso y la última copia tiene más de
// 20 horas, hace la de hoy en segundo plano.
export async function copiaAutomaticaSiToca() {
  const e = estadoCopiaAuto()
  if (!e || !soportaCarpeta()) return null
  if (e.ultima && Date.now() - new Date(e.ultima).getTime() < 20 * 3600 * 1000) return null
  try { return await copiaEnCarpeta() } catch { return null }
}

// ---------- Sincronizar entre dispositivos (fusionar en vez de sustituir) ----------
import { fusionarAlmacen } from './sincronizar.js'

export async function fusionarCopia(data) {
  if (!isBackupFile(data)) throw new Error('ese archivo no parece una copia de seguridad de Nexo')
  const claves = allStorageKeys()
  const local = {}
  Object.values(claves).forEach((k) => { const v = localStorage.getItem(k); if (v != null) local[k] = v })
  const { almacen, stats } = fusionarAlmacen(local, data.localStorage || {}, { ignorar: [LAST_BACKUP_KEY] })
  Object.entries(almacen).forEach(([k, v]) => { if (local[k] !== v) localStorage.setItem(k, v) })
  const existentes = new Set((await getAllFiles()).map((f) => f.id))
  let archivos = 0
  for (const f of data.files || []) {
    if (existentes.has(f.id)) continue
    await putFileWithId(f.id, await dataUriToBlob(f.dataUri), f.name, f.type, f.createdAt)
    archivos++
  }
  return { ...stats, archivos, exportedAt: data.exportedAt }
}

// Lee la copia más reciente de la carpeta de copias (otro dispositivo pudo
// dejarla en la misma carpeta de Drive) y la fusiona.
export async function fusionarUltimaDeCarpeta() {
  const h = await leerHandle()
  if (!h) throw new Error('no hay carpeta de copias configurada')
  let perm = await h.queryPermission?.({ mode: 'readwrite' })
  if (perm !== 'granted') perm = await h.requestPermission?.({ mode: 'readwrite' })
  if (perm !== 'granted') throw new Error('sin permiso para leer la carpeta')
  const nombres = []
  for await (const [n, e] of h.entries()) if (e.kind === 'file' && /\.json$/i.test(n)) nombres.push(n)
  if (!nombres.length) throw new Error('no hay copias en la carpeta')
  let mejor = null
  for (const n of nombres) {
    const f = await (await h.getFileHandle(n)).getFile()
    if (!mejor || f.lastModified > mejor.lastModified) mejor = f
  }
  return { archivo: mejor.name, ...(await fusionarCopia(JSON.parse(await mejor.text()))) }
}
