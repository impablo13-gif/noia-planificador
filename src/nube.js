// Cuenta y sincronización en la nube (Firebase Auth + Firestore, capa
// gratuita). Opcional: si no hay configuración o no se inicia sesión, Nexo
// funciona como siempre, solo en este dispositivo.
//
// Modelo: cada clave de datos de Nexo (las de localStorage) es un documento
// en users/{uid}/nexo/{equipo}/claves/{clave}; si es grande, en trozos. Los
// archivos pequeños (fotos, campogramas) van en users/{uid}/nexoArchivos. La
// sesión se mantiene iniciada en cada dispositivo hasta que se cierre.
import { NUBE_CONFIG } from './nubeConfig.js'
import { partir, unir, huella, decidir, idDoc } from './nubeLogica.js'
import { fusionarValor } from './sincronizar.js'
import { allStorageKeys, getAllFiles, putFileWithId } from './db.js'
import { espacioActivo, listaEspacios } from './espacios.js'

export const nubeDisponible = () => !!NUBE_CONFIG

let fb = null
let usuario = null
let temporizador = null
let cancelarEscucha = null
let estado = { fase: 'apagada', ultima: null, error: '' }
const oyentesEstado = new Set()
const oyentesDatos = new Set()
const MAX_ARCHIVO = 1500000 // bytes: archivos más grandes (vídeos) se quedan en cada dispositivo

function setEstado(p) { estado = { ...estado, ...p }; oyentesEstado.forEach((f) => f(estado)) }
export const estadoNube = () => estado
export function alCambiarEstado(f) { oyentesEstado.add(f); f(estado); return () => oyentesEstado.delete(f) }
export function alLlegarDatos(f) { oyentesDatos.add(f); return () => oyentesDatos.delete(f) }

const leerLS = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def } catch { return def } }
const escribirLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* lleno */ } }
function dispositivo() {
  let id = localStorage.getItem('nexo:dispositivo')
  if (!id) { id = `d${Math.random().toString(36).slice(2, 10)}`; localStorage.setItem('nexo:dispositivo', id) }
  return id
}

async function cargar() {
  if (fb) return fb
  const [appMod, authMod, fsMod] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')])
  const app = appMod.getApps().find((a) => a.name === 'nexo') || appMod.initializeApp(NUBE_CONFIG, 'nexo')
  const auth = authMod.getAuth(app)
  await authMod.setPersistence(auth, authMod.browserLocalPersistence)
  let db
  try { db = fsMod.initializeFirestore(app, { localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() }) }) } catch { db = fsMod.getFirestore(app) }
  fb = { app, auth, db, A: authMod, F: fsMod }
  return fb
}

// ---------- Sesión ----------
export async function observarSesion(cb) {
  if (!nubeDisponible()) { cb(null); return () => {} }
  const { auth, A } = await cargar()
  return A.onAuthStateChanged(auth, (u) => { usuario = u; cb(u ? { uid: u.uid, email: u.email } : null) })
}
const traducir = (e) => ({
  'auth/invalid-credential': 'Correo o contraseña incorrectos.', 'auth/wrong-password': 'Contraseña incorrecta.', 'auth/user-not-found': 'No hay ninguna cuenta con ese correo.',
  'auth/email-already-in-use': 'Ya hay una cuenta con ese correo: entra con ella.', 'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.', 'auth/invalid-email': 'El correo no es válido.',
  'auth/network-request-failed': 'Sin conexión. Prueba de nuevo cuando tengas internet.', 'auth/too-many-requests': 'Demasiados intentos. Espera un poco.',
}[e?.code] || e?.message || String(e))
export async function entrar(email, pass) {
  const { auth, A } = await cargar()
  try { await A.signInWithEmailAndPassword(auth, email.trim(), pass) } catch (e) { throw new Error(traducir(e)) }
}
export async function crearCuenta(email, pass) {
  const { auth, A } = await cargar()
  try { await A.createUserWithEmailAndPassword(auth, email.trim(), pass) } catch (e) { throw new Error(traducir(e)) }
}
export async function recuperarContrasena(email) {
  const { auth, A } = await cargar()
  try { await A.sendPasswordResetEmail(auth, email.trim()) } catch (e) { throw new Error(traducir(e)) }
}
export async function salir() {
  pararSincronizacion()
  const { auth, A } = await cargar()
  await A.signOut(auth)
}

// ---------- Rutas ----------
const colClaves = (F, db, uid) => F.collection(db, 'users', uid, 'nexo', espacioActivo(), 'claves')
const colArchivos = (F, db, uid) => F.collection(db, 'users', uid, 'nexoArchivos')
const docMeta = (F, db, uid) => F.doc(db, 'users', uid, 'nexoMeta', 'espacios')

function clavesLocales() {
  return [...new Set(Object.values(allStorageKeys()))]
}

async function leerRemotas() {
  const { db, F } = fb
  const snap = await F.getDocs(colClaves(F, db, usuario.uid))
  const base = {}
  const trozos = {}
  snap.forEach((d) => {
    const x = d.data()
    if (x.parteDe) (trozos[x.parteDe] = trozos[x.parteDe] || {})[x.i] = x.v
    else base[x.clave] = { ...x, id: d.id }
  })
  const out = {}
  Object.values(base).forEach((x) => {
    const partes = [x.v]
    for (let i = 1; i < (x.partes || 1); i++) partes.push(trozos[x.id]?.[i] ?? '')
    out[x.clave] = { v: unir(partes), t: x.t || 0, disp: x.disp }
  })
  return out
}

async function subirClave(clave, valor, t) {
  const { db, F } = fb
  const col = colClaves(F, db, usuario.uid)
  const id = idDoc(clave)
  const partes = partir(valor)
  const lote = F.writeBatch(db)
  lote.set(F.doc(col, id), { clave, v: partes[0], partes: partes.length, t, disp: dispositivo() })
  for (let i = 1; i < partes.length; i++) lote.set(F.doc(col, `${id}__p${i}`), { parteDe: id, i, v: partes[i] })
  await lote.commit()
}

function marcarSincronizado(clave, valor, t) {
  const h = leerLS('nexo:nube:h', {})
  const ts = leerLS('nexo:nube:t', {})
  h[clave] = huella(valor)
  ts[clave] = t
  escribirLS('nexo:nube:h', h)
  escribirLS('nexo:nube:t', ts)
}

// Sincronización completa: baja lo nuevo de la cuenta, sube lo nuevo de
// aquí. La primera vez en un dispositivo con datos, FUSIONA (no pierde nada).
export async function sincronizarAhora() {
  if (!usuario || !fb) return
  setEstado({ fase: 'sincronizando', error: '' })
  try {
    await sincronizarEspacios()
    const remotas = await leerRemotas()
    const ts = leerLS('nexo:nube:t', {})
    const vinculado = leerLS('nexo:nube:vinculado', {})
    const primera = !vinculado[`${usuario.uid}:${espacioActivo()}`]
    let bajadas = 0
    let subidas = 0
    const claves = new Set([...clavesLocales(), ...Object.keys(remotas).filter((k) => clavesLocales().includes(k))])
    for (const clave of claves) {
      const local = localStorage.getItem(clave)
      const r = remotas[clave]
      if (primera && local != null && r && huella(local) !== huella(r.v)) {
        let fusion
        try { fusion = JSON.stringify(fusionarValor(JSON.parse(local), JSON.parse(r.v))) } catch { fusion = local }
        localStorage.setItem(clave, fusion)
        const t = Date.now()
        await subirClave(clave, fusion, t)
        marcarSincronizado(clave, fusion, t)
        bajadas++
        subidas++
        continue
      }
      const d = decidir({ local, tLocal: ts[clave] || 0, remoto: r?.v ?? null, tRemoto: r?.t || 0 })
      if (d === 'bajar') { localStorage.setItem(clave, r.v); marcarSincronizado(clave, r.v, r.t); bajadas++ }
      else if (d === 'subir' && local != null) { const t = ts[clave] || Date.now(); await subirClave(clave, local, t); marcarSincronizado(clave, local, t); subidas++ }
      else if (d === 'igual' && local != null) marcarSincronizado(clave, local, Math.max(ts[clave] || 0, r?.t || 0))
    }
    vinculado[`${usuario.uid}:${espacioActivo()}`] = new Date().toISOString()
    escribirLS('nexo:nube:vinculado', vinculado)
    setEstado({ fase: 'al_dia', ultima: new Date().toISOString() })
    if (bajadas) oyentesDatos.forEach((f) => f({ bajadas }))
    sincronizarArchivos().catch(() => {})
    return { bajadas, subidas }
  } catch (e) {
    setEstado({ fase: navigator.onLine ? 'error' : 'sin_conexion', error: e.message || String(e) })
    return null
  }
}

// Cambios hechos aquí: se detectan comparando huellas y se suben solos.
async function subirCambios() {
  if (!usuario || !fb || !navigator.onLine) return
  const h = leerLS('nexo:nube:h', {})
  const cambiadas = clavesLocales().filter((k) => { const v = localStorage.getItem(k); return v != null && huella(v) !== h[k] })
  if (!cambiadas.length) return
  setEstado({ fase: 'sincronizando' })
  try {
    for (const clave of cambiadas) {
      const v = localStorage.getItem(clave)
      const t = Date.now()
      await subirClave(clave, v, t)
      marcarSincronizado(clave, v, t)
    }
    setEstado({ fase: 'al_dia', ultima: new Date().toISOString(), error: '' })
  } catch (e) {
    setEstado({ fase: 'error', error: e.message || String(e) })
  }
}

async function sincronizarEspacios() {
  const { db, F } = fb
  const ref = docMeta(F, db, usuario.uid)
  const snap = await F.getDoc(ref)
  const remota = snap.exists() ? snap.data().lista || [] : []
  const local = listaEspacios()
  const porId = new Map(remota.map((e) => [e.id, e]))
  local.forEach((e) => { if (!porId.has(e.id)) porId.set(e.id, e) })
  const lista = [...porId.values()]
  localStorage.setItem('nexo:espacios', JSON.stringify(lista))
  if (JSON.stringify(lista) !== JSON.stringify(remota)) await F.setDoc(ref, { lista, t: Date.now() })
}

// Archivos pequeños: suben y bajan como texto (base64) en trozos.
async function sincronizarArchivos() {
  const { db, F } = fb
  const col = colArchivos(F, db, usuario.uid)
  const snap = await F.getDocs(F.query(col, F.where('tipo', '==', 'archivo')))
  const remotos = new Set()
  snap.forEach((d) => remotos.add(d.id))
  const locales = await getAllFiles()
  const idsLocales = new Set(locales.map((f) => f.id))
  for (const f of locales) {
    if (remotos.has(f.id) || !f.blob || f.blob.size > MAX_ARCHIVO) continue
    const datos = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f.blob) })
    const partes = partir(datos)
    const lote = F.writeBatch(db)
    lote.set(F.doc(col, f.id), { tipo: 'archivo', name: f.name || '', mime: f.type || f.blob.type || '', createdAt: f.createdAt || Date.now(), partes: partes.length, v: partes[0] })
    for (let i = 1; i < partes.length; i++) lote.set(F.doc(col, `${f.id}__p${i}`), { tipo: 'trozo', parteDe: f.id, i, v: partes[i] })
    await lote.commit()
  }
  for (const d of snap.docs) {
    if (idsLocales.has(d.id)) continue
    const x = d.data()
    const partes = [x.v]
    for (let i = 1; i < (x.partes || 1); i++) { const t = await F.getDoc(F.doc(col, `${d.id}__p${i}`)); partes.push(t.exists() ? t.data().v : '') }
    const blob = await (await fetch(unir(partes))).blob()
    await putFileWithId(d.id, blob, x.name, x.mime, x.createdAt)
  }
}

// ---------- Ciclo ----------
export async function iniciarSincronizacion() {
  if (!nubeDisponible() || !usuario) return
  await cargar()
  await sincronizarAhora()
  pararSincronizacion(false)
  temporizador = setInterval(subirCambios, 4000)
  const { db, F } = fb
  cancelarEscucha = F.onSnapshot(colClaves(F, db, usuario.uid), (snap) => {
    const ajenos = snap.docChanges().some((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites && c.doc.data().disp && c.doc.data().disp !== dispositivo())
    if (ajenos) sincronizarAhora()
  }, () => {})
  window.addEventListener('online', sincronizarAhora)
}

export function pararSincronizacion(apagar = true) {
  if (temporizador) clearInterval(temporizador)
  temporizador = null
  if (cancelarEscucha) cancelarEscucha()
  cancelarEscucha = null
  window.removeEventListener('online', sincronizarAhora)
  if (apagar) setEstado({ fase: 'apagada' })
}
