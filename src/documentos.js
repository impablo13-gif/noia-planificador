// Sistema documental: documentos propios (archivo o enlace) con carpeta,
// etiquetas y vínculo, más el índice de todo lo ya adjuntado en otras
// secciones. Lógica pura: recibe los datos ya leídos.

export const CARPETAS_POR_DEFECTO = ['Federación y actas', 'Licencias y fichas', 'Metodología', 'Scouting', 'Informes', 'Logística y viajes', 'Club', 'Formación', 'Otros']

// Adjuntos repartidos por la app, como entradas de solo lectura.
export function adjuntosDeLaApp({ opponents = [], matches = [], players = [], overrides = {}, tareas = [] }) {
  const out = []
  opponents.forEach((o) => (o.scoutingFileIds || []).forEach((fileId) => out.push({ fileId, origen: 'Scouting', donde: o.name, seccion: 'rivales' })))
  matches.forEach((m) => {
    const rival = opponents.find((o) => o.id === m.opponentId)?.name || 'Rival'
    ;(m.reportFileIds || (m.reportFileId ? [m.reportFileId] : [])).forEach((fileId) => out.push({ fileId, origen: 'Informe de partido', donde: `${m.date} vs ${rival}`, seccion: 'calendario', fecha: m.date }))
  })
  players.forEach((p) => p.fichaFederativaFileId && out.push({ fileId: p.fichaFederativaFileId, origen: 'Ficha federativa', donde: p.nombre, seccion: 'plantilla' }))
  Object.entries(overrides).forEach(([fecha, ov]) => ov?.sessionFileId && out.push({ fileId: ov.sessionFileId, origen: 'Sesión de entreno', donde: fecha, seccion: 'calendario', fecha }))
  tareas.forEach((t) => t.fotoFileId && out.push({ fileId: t.fotoFileId, origen: 'Tarea', donde: t.nombre, seccion: 'tareas' }))
  return out
}

export function filtrarDocumentos(docs, { texto = '', carpeta = '', etiqueta = '' }) {
  const q = texto.trim().toLowerCase()
  return docs
    .filter((d) => !carpeta || d.carpeta === carpeta)
    .filter((d) => !etiqueta || (d.etiquetas || []).includes(etiqueta))
    .filter((d) => !q || [d.nombre, d.notas, d.carpeta, d.texto, ...(d.etiquetas || [])].join(' ').toLowerCase().includes(q))
    .sort((a, b) => ((a.fecha || '') < (b.fecha || '') ? 1 : -1))
}

// Documentos con fecha de caducidad (p. ej. un seguro o un permiso) que
// vencen en los próximos `margen` días o ya vencieron.
export function documentosPorCaducar(docs, hoyISO, margen = 30) {
  return docs
    .filter((d) => d.caduca)
    .map((d) => {
      const [a, b, c] = hoyISO.split('-').map(Number)
      const [x, y, z] = d.caduca.split('-').map(Number)
      return { ...d, dias: Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86400000) }
    })
    .filter((d) => d.dias <= margen)
    .sort((p, q) => p.dias - q.dias)
}
