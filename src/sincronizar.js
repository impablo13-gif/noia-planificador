// Sincronizar entre dispositivos sin servidor: en vez de sustituir los datos
// por los de una copia (Restaurar), se FUSIONAN. Así puedes trabajar en el
// ordenador y en la tablet y juntar los cambios pasando el archivo de copia
// (por ejemplo, por tu carpeta de Google Drive). Lógica pura.
//
// Reglas:
//  - Listas de elementos con id: se unen; si un elemento está en las dos, se
//    queda la versión más reciente (updatedAt / actualizado / creado…); si no
//    hay fecha, se mantiene la de este dispositivo.
//  - Objetos (p. ej. asistencia por fecha): se unen las claves; en conflicto
//    manda este dispositivo, salvo que falte aquí.
//  - Archivos (fotos, vídeos, PDF): se añaden los que falten.
//  Limitación: lo borrado en un dispositivo vuelve si sigue en la copia del
//  otro (no hay registro de borrados).

const CAMPOS_FECHA = ['updatedAt', 'actualizado', 'modificado', 'editado', 'creado', 'createdAt', 'fecha']

function marca(x) {
  for (const c of CAMPOS_FECHA) {
    const v = x?.[c]
    if (v == null) continue
    const t = typeof v === 'number' ? v : Date.parse(v)
    if (Number.isFinite(t)) return t
  }
  return null
}

const esListaConId = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && 'id' in x)
const esObjeto = (v) => v && typeof v === 'object' && !Array.isArray(v)

export function fusionarValor(local, remoto, stats = { nuevos: 0, actualizados: 0 }) {
  if (local === undefined || local === null) { if (remoto !== undefined) stats.nuevos++; return remoto }
  if (remoto === undefined || remoto === null) return local
  if ((esListaConId(local) || (Array.isArray(local) && !local.length)) && (esListaConId(remoto) || (Array.isArray(remoto) && !remoto.length))) {
    const porId = new Map(local.map((x) => [x.id, x]))
    remoto.forEach((r) => {
      const l = porId.get(r.id)
      if (!l) { porId.set(r.id, r); stats.nuevos++; return }
      const tl = marca(l)
      const tr = marca(r)
      if (tr != null && (tl == null || tr > tl)) { porId.set(r.id, r); stats.actualizados++ }
    })
    return [...porId.values()]
  }
  if (Array.isArray(local) && Array.isArray(remoto)) {
    // listas simples (etiquetas, ids): unión sin repetir
    const vistos = new Set(local.map((x) => JSON.stringify(x)))
    const extra = remoto.filter((x) => !vistos.has(JSON.stringify(x)))
    stats.nuevos += extra.length
    return [...local, ...extra]
  }
  if (esObjeto(local) && esObjeto(remoto)) {
    const out = { ...local }
    Object.keys(remoto).forEach((k) => { out[k] = fusionarValor(local[k], remoto[k], stats) })
    return out
  }
  return local
}

// local / remoto: { [claveLocalStorage]: textoJSON } (formato de la copia).
export function fusionarAlmacen(local, remoto, { ignorar = [] } = {}) {
  const stats = { nuevos: 0, actualizados: 0, claves: 0 }
  const out = { ...local }
  Object.entries(remoto || {}).forEach(([k, txt]) => {
    if (ignorar.includes(k)) return
    let r
    let l
    try { r = JSON.parse(txt) } catch { return }
    try { l = local[k] != null ? JSON.parse(local[k]) : undefined } catch { l = undefined }
    const antes = { ...stats }
    const v = fusionarValor(l, r, stats)
    if (stats.nuevos !== antes.nuevos || stats.actualizados !== antes.actualizados || l === undefined) {
      out[k] = JSON.stringify(v)
      stats.claves++
    }
  })
  return { almacen: out, stats }
}
