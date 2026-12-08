// Escala interna de rendimiento colectivo. Cada dimensión se evalúa con SU propia unidad:
// nunca se promedian dimensiones ni hay nota global. Umbrales = convención editable del staff.
export const NIVELES = [
  { id: 'consolidado', label: 'Consolidado' },
  { id: 'desarrollo', label: 'En desarrollo' },
  { id: 'atencion', label: 'Necesita atención' },
  { id: 'prioridad', label: 'Prioridad de mejora' },
]
export const SIN_MUESTRA = { id: 'sin-muestra', label: 'Sin muestra' }

// Convención por defecto (editable): ratio valor/referencia.
export const CONVENCION = { consolidado: 1, desarrollo: 0.9, atencion: 0.75 }

const porId = (id) => NIVELES.find((n) => n.id === id)

// Compara un valor con una referencia (objetivo del staff o resultado de la 1ª mitad).
// mayorMejor=false invierte (p. ej. goles en contra: menos es mejor).
export function nivelContraReferencia({ valor, referencia, mayorMejor = true, suficiente = true, convencion = CONVENCION }) {
  if (!suficiente || valor == null || referencia == null || referencia === 0) return SIN_MUESTRA
  const r = mayorMejor ? valor / referencia : referencia / (valor || 1e-9)
  if (r >= convencion.consolidado) return porId('consolidado')
  if (r >= convencion.desarrollo) return porId('desarrollo')
  if (r >= convencion.atencion) return porId('atencion')
  return porId('prioridad')
}

// Dimensiones del informe. Cada una devuelve {dimension, nivel, criterios:[{label, valor, referencia, nivel}]}.
export function evaluarDimensiones(ind, { convencion = CONVENCION, umbralAsistencia = 80 } = {}) {
  const m = ind.mitades
  const crit = (label, valor, referencia, o) => ({ label, valor, referencia, nivel: nivelContraReferencia({ valor, referencia, convencion, ...o }) })
  const dims = []

  const comp = []
  if (ind.ritmoObjetivo) comp.push(crit('Puntos/partido vs ritmo del objetivo', ind.ptsPartido.valor, ind.ritmoObjetivo.valor, { suficiente: ind.ptsPartido.suficiente }))
  comp.push(crit('Puntos/partido: 2ª mitad vs 1ª', m.segunda.ptsPartido, m.primera.ptsPartido, { suficiente: m.suficiente }))
  dims.push({ dimension: 'Rendimiento competitivo', criterios: comp })

  dims.push({ dimension: 'Producción ofensiva', criterios: [crit('Goles/partido: 2ª mitad vs 1ª', m.segunda.gfPartido, m.primera.gfPartido, { suficiente: m.suficiente })] })
  dims.push({ dimension: 'Rendimiento defensivo', criterios: [crit('Goles en contra/partido: 2ª mitad vs 1ª', m.segunda.gcPartido, m.primera.gcPartido, { mayorMejor: false, suficiente: m.suficiente })] })
  dims.push({ dimension: 'Disponibilidad', criterios: [crit(`Asistencia a entrenos vs ${umbralAsistencia}%`, ind.asistencia.valor, umbralAsistencia, { suficiente: ind.asistencia.suficiente })] })

  // Nivel de la dimensión = el peor criterio con muestra (conservador); sin criterios con muestra → Sin muestra.
  return dims.map((d) => {
    const con = d.criterios.filter((c) => c.nivel !== SIN_MUESTRA)
    const peor = con.length ? NIVELES[Math.max(...con.map((c) => NIVELES.indexOf(c.nivel)))] : SIN_MUESTRA
    return { ...d, nivel: peor }
  })
}
