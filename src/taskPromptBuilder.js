// Construye el prompt del Generador de tareas. Lógica pura (sin React ni
// almacenamiento) para poder probarla aparte: recibe la configuración, la
// biblioteca y el catálogo, y devuelve las tareas de referencia elegidas y
// el texto final.
import { normalize } from './searchIndex.js'
import { FASES_JUEGO, BIBLIOTECA_POR_DEFECTO } from './bibliotecaLocal.js'

const STOP = new Set(['de', 'la', 'el', 'en', 'y', 'a', 'con', 'para', 'por', 'los', 'las', 'del', 'un', 'una', 'al', 'o', 'que', 'sin', 'se'])

// Palabras que delatan la fase del juego en el título/descripción de una
// ficha, para puntuar las del catálogo aunque el objetivo no las nombre.
const PISTAS_FASE = {
  AP: ['ataque', 'ofensiv', 'finaliz', 'pivot', 'superioridad', 'fijacion', 'bloqueo', 'pantalla', '3-1', '4-0', 'comodin'],
  DP: ['defens', 'presion', 'salto', 'cambio', 'repliegue', 'zonal', 'individual'],
  TO: ['transicion', 'contraataque', 'contragolpe', '2x1', '3x2', 'superioridad', 'repliegue'],
  TD: ['transicion', 'repliegue', 'perdida', 'balance', 'inferioridad'],
  ABP: ['abp', 'banda', 'esquina', 'corner', 'falta', '10 metros', 'estrategia', 'saque'],
  POR: ['portero', 'porteria', 'paradas', 'blocaje', 'portero-jugador', '5x4'],
  TEC: ['pase', 'control', 'conduccion', 'rondo', 'toque', 'tecnic', 'regate'],
}

function tokens(text) {
  return normalize(text)
    .split(/[^a-z0-9x\-]+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
}

export function rankCatalog(config, catalog, limit = 8) {
  const query = tokens([config.objetivo, config.contenido, config.principio, config.condicionantes].join(' '))
  const pistas = PISTAS_FASE[config.fase] || []
  const nJug = String(config.jugadores || '').match(/\d+\s*x\s*\d+/i)?.[0]?.replace(/\s/g, '').toLowerCase()
  return catalog
    .map((t) => {
      const hay = normalize(`${t.nombre} ${t.contenido || ''} ${t.descripcion || ''}`)
      let score = 0
      query.forEach((w) => {
        if (hay.includes(w)) score += normalize(t.nombre).includes(w) ? 4 : 2
      })
      pistas.forEach((p) => {
        if (hay.includes(p)) score += 1
      })
      if (nJug && hay.replace(/\s/g, '').includes(nJug)) score += 3
      return { t, score }
    })
    .filter((r) => r.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.t)
}

export function orderLibrary(config, library) {
  return [...library].sort((a, b) => {
    const am = a.fases?.includes(config.fase) ? 0 : 1
    const bm = b.fases?.includes(config.fase) ? 0 : 1
    // A igual prioridad, primero la carpeta más específica (menos fases).
    return am - bm || (a.prioridad || 9) - (b.prioridad || 9) || (a.fases?.length || 99) - (b.fases?.length || 99)
  })
}

function line(label, value) {
  return value && String(value).trim() ? `- ${label}: ${String(value).trim()}` : null
}

export function buildTaskPrompt(config, library, references, org = {}) {
  const fase = FASES_JUEGO.find((f) => f.id === config.fase)?.label
  const ordered = orderLibrary(config, library)
  const equipo = [org.equipo, org.clubNombre].filter(Boolean).join(' — ')
  const n = Math.max(1, Math.min(10, Number(config.numTareas) || 3))

  const parametros = [
    line('Objetivo principal', config.objetivo),
    line('Contenido técnico-táctico', config.contenido),
    line('Fase del juego', fase),
    line('Principio de juego', config.principio),
    line('Número de jugadores', config.jugadores),
    line('Porteros', config.porteros),
    line('Espacio', config.espacio),
    line('Duración de cada tarea', config.duracion),
    line('Material disponible', config.material),
    line('Nivel', config.nivel),
    line('Categoría', config.categoria),
    line('Intensidad', config.intensidad),
    line('Complejidad', config.complejidad),
    line('Condicionantes obligatorios', config.condicionantes),
    line('Contexto de entrenamiento', config.contexto),
  ].filter(Boolean)

  const out = []
  out.push(`# Encargo: diseñar ${n} tarea${n === 1 ? '' : 's'} de entrenamiento de fútbol sala`)
  out.push('')
  out.push(`Actúa como entrenador de fútbol sala con formación RFEF Nacional A y experiencia en diseño de tareas${equipo ? ` para ${equipo}` : ''}. Vas a diseñar tareas aplicables mañana en pista, fundamentadas en la biblioteca documental de mi ordenador, no en teoría genérica.`)
  out.push('')
  out.push('## Parámetros de la tarea')
  out.push(parametros.length ? parametros.join('\n') : '- (Sin parámetros: pregúntame el objetivo antes de diseñar nada.)')
  out.push('')
  out.push('## Biblioteca documental local (consúltala ANTES de proponer)')
  out.push('Tienes acceso a mis archivos. Estas rutas existen y las he verificado; están ordenadas de más a menos relevante para esta fase del juego:')
  out.push('')
  ordered.forEach((b, i) => {
    out.push(`${i + 1}. \`${b.ruta}\` — ${b.titulo}. ${b.contenido}`)
  })
  out.push('')
  if (references.length > 0) {
    out.push('### Fichas concretas que parecen relacionadas (empieza leyendo estas)')
    out.push('Seleccionadas por coincidencia de palabras con el objetivo; ábrelas y descarta las que no encajen:')
    references.forEach((t) => {
      const base = BIBLIOTECA_POR_DEFECTO.find((b) => b.id === 'tareas-rfef')?.ruta
      const ruta = t.pdfFilename ? (base ? `${base}\\${t.pdfFilename}` : t.pdfFilename) : 'biblioteca de Tareas de la app'
      const resumen = (t.descripcion || '').replace(/\s+/g, ' ').slice(0, 220)
      out.push(`- **${t.nombre}** (\`${ruta}\`)${resumen ? ` — ${resumen}${(t.descripcion || '').length > 220 ? '…' : ''}` : ''}`)
    })
    out.push('')
  }
  out.push('## Cómo debes trabajar')
  out.push('1. Consulta primero la biblioteca local, empezando por las carpetas de tareas (prioridad 1) y las fichas listadas arriba.')
  out.push('2. Identifica las tareas que trabajan este objetivo o uno muy cercano.')
  out.push('3. Extrae sus principios y mecanismos: qué regla, espacio o superioridad provoca el comportamiento buscado.')
  out.push('4. No copies tareas tal cual de forma indiscriminada: úsalas como fundamento.')
  out.push('5. Diseña propuestas nuevas cuando ninguna tarea existente cumpla todos los parámetros.')
  out.push('6. Marca el origen de cada tarea: **Original** (tal cual está en un documento, cita archivo), **Adaptación** (cita archivo y qué cambias) o **Nueva** (indica en qué principios de qué documentos te apoyas).')
  out.push('7. Justifica la transferencia al juego real: qué situación de partido reproduce y en qué zona de la pista.')
  out.push('8. Si un documento no es legible o no está, dilo; no inventes su contenido ni le atribuyas tareas que no contiene.')
  out.push('9. Entrega tareas detalladas y aplicables en pista con el formato de abajo.')
  out.push('')
  out.push('## Formato de cada tarea')
  out.push('- **Nombre** y origen (Original / Adaptación / Nueva + archivo de referencia)')
  out.push('- **Objetivo** principal y secundarios')
  out.push('- **Organización**: jugadores, porteros, equipos/comodines, espacio con medidas, material')
  out.push('- **Desarrollo y reglas**, con los condicionantes y cómo se puntúa')
  out.push('- **Carga**: duración, series × tiempo, pausa, intensidad estimada')
  out.push('- **Consignas** del entrenador (3-5, en lenguaje de pista) y **errores habituales** a corregir')
  out.push('- **Variantes**: una para facilitar y otra para complicar (progresión)')
  out.push('- **Indicadores de éxito** observables')
  out.push('- **Transferencia al juego**')
  out.push('- **Representación gráfica**: describe la posición inicial y los movimientos para poder dibujarla en una pizarra (no hace falta que la dibujes)')
  return out.join('\n')
}

// Divide la respuesta de una IA en tareas para guardarlas en la biblioteca:
// corta por encabezados («## Tarea 1: …», «### Rondo…») o por líneas
// «**Nombre:** …» / «Tarea 2 —». Si no encuentra cortes, una sola tarea.
export function dividirTareas(texto) {
  const lineas = (texto || '').split('\n')
  const esInicio = (l) => /^\s{0,3}#{2,4}\s+\S/.test(l) || /^\s*\*\*\s*(nombre|tarea\s*\d+)[^*]*\*\*/i.test(l) || /^\s*tarea\s*\d+\s*[:.—-]/i.test(l)
  const trozos = []
  let actual = null
  lineas.forEach((l) => {
    if (esInicio(l)) {
      if (actual) trozos.push(actual)
      actual = { cabecera: l, cuerpo: [] }
    } else if (actual) actual.cuerpo.push(l)
  })
  if (actual) trozos.push(actual)
  const limpiar = (s) => s.replace(/^\s*#{2,4}\s*/, '').replace(/\*\*/g, '').replace(/^\s*(nombre|tarea\s*\d+)\s*[:.—-]?\s*/i, '').trim()
  const utiles = trozos.filter((t) => t.cuerpo.join('').trim().length > 20)
  if (utiles.length === 0) {
    const primera = lineas.find((l) => l.trim()) || 'Tarea generada'
    return [{ nombre: limpiar(primera).slice(0, 80) || 'Tarea generada', texto: (texto || '').trim() }]
  }
  return utiles.map((t) => ({ nombre: limpiar(t.cabecera).slice(0, 80) || 'Tarea generada', texto: [t.cabecera, ...t.cuerpo].join('\n').trim() }))
}
