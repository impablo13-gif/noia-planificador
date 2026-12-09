// Perfiles por equipo («espacios»): cada equipo tiene sus propios datos
// (plantilla, calendario, sesiones…) en este navegador. El primero usa las
// claves de siempre, así que los datos existentes no se mueven. Las
// preferencias de pantalla, la IA y los archivos se comparten.
// Sin dependencias de db.js (db.js lo usa al arrancar).

const CLAVE_LISTA = 'nexo:espacios'
const CLAVE_ACTIVO = 'nexo:espacio'
export const PRINCIPAL = 'principal'

function leer(k, def) {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def } catch { return def }
}

export function listaEspacios() {
  const l = leer(CLAVE_LISTA, null)
  return Array.isArray(l) && l.length ? l : [{ id: PRINCIPAL, nombre: 'Mi equipo' }]
}

export function espacioActivo() {
  let id = PRINCIPAL
  try { id = localStorage.getItem(CLAVE_ACTIVO) || PRINCIPAL } catch { /* sin almacenamiento */ }
  return listaEspacios().some((e) => e.id === id) ? id : PRINCIPAL
}

// Prefijo de las claves de datos del espacio activo ('' en el principal).
export function prefijoEspacio(id = espacioActivo()) {
  return id === PRINCIPAL ? '' : `nexo:esp:${id}:`
}

function guardarLista(l) {
  try { localStorage.setItem(CLAVE_LISTA, JSON.stringify(l)) } catch { /* nada */ }
}

export function crearEspacio(nombre, tipo = 'club') {
  const l = listaEspacios()
  const id = `e${Date.now().toString(36)}`
  guardarLista([...l, { id, nombre: (nombre || 'Nuevo equipo').trim(), tipo, creado: new Date().toISOString() }])
  return id
}

// ¿El equipo activo es una selección? Activa el modo Selección.
export function espacioEsSeleccion(id = espacioActivo()) {
  return listaEspacios().find((e) => e.id === id)?.tipo === 'seleccion'
}

export function renombrarEspacio(id, nombre) {
  guardarLista(listaEspacios().map((e) => (e.id === id ? { ...e, nombre: nombre.trim() || e.nombre } : e)))
}

export function cambiarEspacio(id) {
  try { localStorage.setItem(CLAVE_ACTIVO, id) } catch { /* nada */ }
  window.location.hash = espacioEsSeleccion(id) ? '/seleccion' : '/minexo'
  window.location.reload()
}

// Borra un espacio y TODOS sus datos (no el principal).
export function borrarEspacio(id) {
  if (id === PRINCIPAL) return
  const pref = prefijoEspacio(id)
  Object.keys(localStorage).filter((k) => k.startsWith(pref)).forEach((k) => localStorage.removeItem(k))
  guardarLista(listaEspacios().filter((e) => e.id !== id))
  if (espacioActivo() === id) cambiarEspacio(PRINCIPAL)
}
