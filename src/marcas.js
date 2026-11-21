// Marcas rápidas durante el partido: el entrenador pulsa un botón cuando pasa
// algo y queda el minuto de juego, para cortarlo después en Atalaya o en
// cualquier editor de vídeo. Lógica pura.

export const TIPOS_MARCA = [
  { id: 'gol_favor', label: 'Gol a favor', color: '#16a34a' },
  { id: 'gol_contra', label: 'Gol en contra', color: '#dc2626' },
  { id: 'ocasion', label: 'Ocasión', color: '#2563eb' },
  { id: 'error', label: 'Error a corregir', color: '#d97706' },
  { id: 'abp', label: 'ABP', color: '#7c3aed' },
  { id: 'bien', label: 'Acción a destacar', color: '#0d9488' },
]

// Reloj de partido por partes. `estado`: { parte: 1|2, inicio: ms|null,
// acumulado: s de la parte en curso antes de la última pausa }.
export function segundosDeParte(estado, ahoraMs) {
  return Math.floor((estado.acumulado || 0) + (estado.inicio ? (ahoraMs - estado.inicio) / 1000 : 0))
}

export function formatoMinuto(seg) {
  const m = Math.floor(seg / 60)
  return `${String(m).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`
}

// Exportación en CSV (parte, minuto, tipo, nota): se abre en Excel o se usa
// como guía para buscar las jugadas en el vídeo.
export function marcasACsv(marcas) {
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const filas = [...marcas]
    .sort((a, b) => a.parte - b.parte || a.segundo - b.segundo)
    .map((m) => [m.parte, formatoMinuto(m.segundo), TIPOS_MARCA.find((t) => t.id === m.tipo)?.label || m.tipo, m.nota || ''].map(esc).join(';'))
  return ['"Parte";"Minuto";"Tipo";"Nota"', ...filas].join('\r\n')
}

export function marcasATexto(marcas) {
  return [...marcas]
    .sort((a, b) => a.parte - b.parte || a.segundo - b.segundo)
    .map((m) => `${m.parte}ª ${formatoMinuto(m.segundo)} · ${TIPOS_MARCA.find((t) => t.id === m.tipo)?.label || m.tipo}${m.nota ? ` · ${m.nota}` : ''}`)
    .join('\n')
}
