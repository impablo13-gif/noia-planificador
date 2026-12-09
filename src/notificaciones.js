// Centro de notificaciones: reúne lo que requiere atención y decide qué se
// muestra según las preferencias. Lógica pura.

export const NOTIF_DEFECTO = {
  tareas: true, // tareas vencidas y de hoy
  asistentes: 'alta', // 'todos' | 'alta' | 'ninguno'
  automatizaciones: true,
  navegador: false, // avisos del sistema (requiere permiso)
  silencioDesde: '22:00',
  silencioHasta: '08:00',
}

export function enSilencio(prefs, horaHHMM) {
  const { silencioDesde: d, silencioHasta: h } = prefs
  if (!d || !h || d === h) return false
  return d < h ? horaHHMM >= d && horaHHMM < h : horaHHMM >= d || horaHHMM < h
}

export function construirNotificaciones({ pendientes = [], avisos = [], historialAuto = [], prefs = NOTIF_DEFECTO, hoy }) {
  const out = []
  if (prefs.tareas) {
    pendientes.filter((t) => t.estado !== 'hecha' && t.fecha && t.fecha <= hoy).forEach((t) => {
      out.push({ clave: `tarea:${t.id}:${t.fecha < hoy ? 'vencida' : 'hoy'}`, tipo: 'tarea', nivel: t.fecha < hoy || t.prioridad === 'alta' ? 'alta' : 'media', titulo: t.titulo, detalle: t.fecha < hoy ? `Vencida (${t.fecha})` : 'Para hoy', seccion: 'minexo' })
    })
  }
  if (prefs.asistentes !== 'ninguno') {
    avisos.filter((a) => prefs.asistentes === 'todos' || a.nivel === 'alta').forEach((a) => {
      out.push({ clave: `aviso:${a.asistente}:${a.titulo}`, tipo: 'aviso', nivel: a.nivel, titulo: a.titulo, detalle: a.consejo, seccion: a.accion?.section || 'asistentes' })
    })
  }
  if (prefs.automatizaciones) {
    historialAuto.filter((h) => h.at.slice(0, 10) === hoy).forEach((h, i) => {
      out.push({ clave: `auto:${h.at}:${i}`, tipo: 'automatizacion', nivel: 'info', titulo: `Nueva tarea: ${h.titulo}`, detalle: 'Creada por una automatización', seccion: 'minexo' })
    })
  }
  const peso = { alta: 0, media: 1, info: 2 }
  return out.sort((a, b) => peso[a.nivel] - peso[b.nivel])
}

// Las que aún no se han lanzado como aviso del navegador.
export function pendientesDeAvisar(notifs, avisadas) {
  const ya = new Set(avisadas)
  return notifs.filter((n) => n.nivel !== 'info' && !ya.has(n.clave))
}
