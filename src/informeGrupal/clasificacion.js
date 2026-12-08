// Informe grupal · clasificación oficial (tabla pegada de la RFEF) y su evolución.
// La tabla no se actualiza sola: la evolución de posición solo existe con «fotos» guardadas jornada a jornada.
import { mismoNombre } from '../resultados.js'

export function miFila(filas = [], nombre = '') {
  return filas.find((f) => mismoNombre(f.equipo, nombre)) || null
}

// Equipos alrededor del nuestro (por defecto 2 por encima y 2 por debajo) con la distancia en puntos.
export function entorno(filas = [], nombre = '', n = 2) {
  const mi = miFila(filas, nombre)
  if (!mi) return []
  return filas
    .filter((f) => Math.abs(f.pos - mi.pos) <= n)
    .map((f) => ({ ...f, esMio: f.pos === mi.pos, distancia: f.puntos - mi.puntos }))
}

// Foto de la jornada: una por fecha (guardar otra vez el mismo día la sustituye).
export function addSnapshot(estado, { fecha, jornada = null, filas = [], nombre = '' }) {
  const mi = miFila(filas, nombre)
  if (!mi) throw new Error('Tu equipo no aparece en la tabla pegada')
  const lider = filas[0]?.puntos ?? null
  const snap = { fecha, jornada, pos: mi.pos, puntos: mi.puntos, equipos: filas.length, lider }
  const resto = (estado.clasif || []).filter((s) => s.fecha !== fecha)
  return { ...estado, clasif: [...resto, snap].sort((a, b) => (a.fecha < b.fecha ? -1 : 1)) }
}

export const removeSnapshot = (estado, fecha) => ({ ...estado, clasif: (estado.clasif || []).filter((s) => s.fecha !== fecha) })

// Con menos de 2 fotos no hay evolución: se dice, no se dibuja.
export function evolucionPosicion(snaps = []) {
  return { puntos: snaps, suficiente: snaps.length >= 2 }
}
