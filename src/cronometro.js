// Cronómetro de tareas por intervalos (series × trabajo / pausa). Lógica pura:
// dado el tiempo transcurrido, en qué fase y serie estamos y cuánto queda.

export const PRESETS_CRONO = [
  { id: 'p1', nombre: 'Rondo 4 × 3\'', series: 4, trabajo: 180, pausa: 60 },
  { id: 'p2', nombre: 'Intermitente 10 × 30"/30"', series: 10, trabajo: 30, pausa: 30 },
  { id: 'p3', nombre: 'Juego real 2 × 8\'', series: 2, trabajo: 480, pausa: 120 },
  { id: 'p4', nombre: 'Finalización 6 × 1\'', series: 6, trabajo: 60, pausa: 45 },
]

export const PREPARACION = 5

export function duracionTotal(cfg) {
  const s = Math.max(1, Number(cfg.series) || 1)
  return PREPARACION + s * (Number(cfg.trabajo) || 0) + (s - 1) * (Number(cfg.pausa) || 0)
}

// Estado en el segundo `t` (desde que se pulsa empezar).
export function estadoEn(cfg, t) {
  const series = Math.max(1, Number(cfg.series) || 1)
  const trabajo = Math.max(1, Number(cfg.trabajo) || 1)
  const pausa = Math.max(0, Number(cfg.pausa) || 0)
  if (t < PREPARACION) return { fase: 'preparacion', serie: 1, series, restante: PREPARACION - t }
  let r = t - PREPARACION
  for (let i = 1; i <= series; i++) {
    if (r < trabajo) return { fase: 'trabajo', serie: i, series, restante: trabajo - r }
    r -= trabajo
    if (i < series) {
      if (r < pausa) return { fase: 'pausa', serie: i, series, restante: pausa - r }
      r -= pausa
    }
  }
  return { fase: 'fin', serie: series, series, restante: 0 }
}

export function formatoReloj(seg) {
  const s = Math.max(0, Math.ceil(seg))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}
