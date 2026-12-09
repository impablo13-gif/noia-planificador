// Lógica pura de la sincronización con la cuenta (sin Firebase): trocear
// valores grandes (Firestore admite 1 MB por documento), recomponerlos,
// huella para detectar cambios y decidir qué versión gana.

export const MAX_TROZO = 700000 // caracteres por documento (margen bajo 1 MB)

export function partir(texto, max = MAX_TROZO) {
  const s = String(texto ?? '')
  if (s.length <= max) return [s]
  const out = []
  for (let i = 0; i < s.length; i += max) out.push(s.slice(i, i + max))
  return out
}

export function unir(trozos) {
  return trozos.join('')
}

// Huella rápida (FNV-1a de 32 bits) para saber si un valor ha cambiado.
export function huella(texto) {
  let h = 0x811c9dc5
  const s = String(texto ?? '')
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36) + ':' + s.length
}

// Decide qué hacer con una clave comparando la de aquí, la de la cuenta y
// la huella de lo último que ambas tenían igual (base). Sin relojes: así lo
// cambiado sin conexión no se pisa con lo de otro dispositivo.
//  - 'subir': solo cambió aquí, o la cuenta no lo tiene
//  - 'bajar': solo cambió en la cuenta, o aquí no está
//  - 'fusionar': cambió en los dos (o es la primera vez en este dispositivo)
//  - 'igual': mismo contenido
export function decidir({ local, remoto, base }) {
  if (remoto == null && local == null) return 'igual'
  if (remoto == null) return 'subir'
  if (local == null) return 'bajar'
  const hl = huella(local)
  const hr = huella(remoto)
  if (hl === hr) return 'igual'
  if (hl === base) return 'bajar'
  if (hr === base) return 'subir'
  return 'fusionar'
}

// Nombre seguro de documento para una clave de localStorage.
export const idDoc = (clave) => clave.replace(/[/#?[\]]/g, '_')
