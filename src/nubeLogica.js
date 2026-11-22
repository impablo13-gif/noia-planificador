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

// Decide qué hacer con una clave comparando la versión local (con su
// marca de tiempo de la última vez que cambió aquí) y la de la cuenta.
//  - 'subir': lo de este dispositivo es más nuevo o la cuenta no lo tiene
//  - 'bajar': la cuenta es más nueva
//  - 'igual': mismo contenido
export function decidir({ local, tLocal = 0, remoto, tRemoto = 0 }) {
  if (remoto == null && local == null) return 'igual'
  if (remoto == null) return 'subir'
  if (local == null) return 'bajar'
  if (huella(local) === huella(remoto)) return 'igual'
  return tRemoto > tLocal ? 'bajar' : 'subir'
}

// Nombre seguro de documento para una clave de localStorage.
export const idDoc = (clave) => clave.replace(/[/#?[\]]/g, '_')
