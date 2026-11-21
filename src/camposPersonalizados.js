// Campos personalizados: el club define campos propios para jugadores,
// sesiones y partidos. La definición vive en la organización y el valor en
// cada entidad (`entidad.campos[campoId]`). Lógica pura.

export const ENTIDADES_CAMPOS = [
  { id: 'jugador', label: 'Jugadores' },
  { id: 'sesion', label: 'Sesiones' },
  { id: 'partido', label: 'Partidos' },
]

export const TIPOS_CAMPO = [
  { id: 'texto', label: 'Texto' },
  { id: 'numero', label: 'Número' },
  { id: 'fecha', label: 'Fecha' },
  { id: 'selector', label: 'Selector (una opción)' },
  { id: 'etiquetas', label: 'Etiquetas (varias opciones)' },
  { id: 'casilla', label: 'Casilla (sí/no)' },
  { id: 'escala', label: 'Escala' },
]

export function nuevoCampo(patch = {}) {
  return { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, nombre: '', tipo: 'texto', opciones: [], min: 1, max: 5, obligatorio: false, visible: true, ...patch }
}

export function vacio(valor) {
  return valor == null || valor === '' || (Array.isArray(valor) && valor.length === 0)
}

// Normaliza lo que llega de un formulario al tipo del campo; devuelve
// undefined si no es válido (se guarda como vacío).
export function normalizarValor(campo, valor) {
  if (vacio(valor)) return undefined
  switch (campo.tipo) {
    case 'numero': {
      const n = Number(String(valor).replace(',', '.'))
      return Number.isFinite(n) ? n : undefined
    }
    case 'escala': {
      const n = Number(valor)
      return Number.isFinite(n) && n >= campo.min && n <= campo.max ? n : undefined
    }
    case 'casilla':
      return !!valor
    case 'selector':
      return campo.opciones.includes(valor) ? valor : undefined
    case 'etiquetas':
      return (Array.isArray(valor) ? valor : [valor]).filter((v) => campo.opciones.includes(v))
    case 'fecha':
      return /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : undefined
    default:
      return String(valor)
  }
}

export function formatearValor(campo, valor) {
  if (vacio(valor) && campo.tipo !== 'casilla') return '—'
  if (campo.tipo === 'casilla') return valor ? 'Sí' : 'No'
  if (campo.tipo === 'escala') return `${valor}/${campo.max}`
  if (campo.tipo === 'etiquetas') return valor.join(', ')
  if (campo.tipo === 'fecha') {
    const [y, m, d] = valor.split('-')
    return `${d}/${m}/${y}`
  }
  return String(valor)
}

export function camposIncompletos(definiciones, valores = {}) {
  return definiciones.filter((c) => c.obligatorio && c.tipo !== 'casilla' && vacio(valores[c.id]))
}
