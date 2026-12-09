// Cuerpo técnico virtual. Para el entrenador que lo es todo (o para cubrir
// los departamentos que un club no tiene), cada departamento es un
// "asistente" que revisa los datos de la app y avisa de lo que haría ese
// profesional, con un consejo y un acceso directo para resolverlo.
//
// Son REGLAS sobre datos reales, no una IA: nada se inventa y todo funciona
// sin conexión ni coste. Para el trabajo creativo (diseñar una sesión,
// preparar un plan de partido), cada asistente prepara un prompt con sus
// datos para pegarlo en la IA que use el entrenador.
//
// Lógica pura: recibe una "foto" de los datos (ver buildSnapshot en
// asistentesData.js) y la configuración, y devuelve avisos.

export const ASISTENTES = [
  {
    id: 'fisico',
    nombre: 'Preparación física',
    rol: 'preparador físico',
    descripcion: 'Carga, bienestar, tests y prevención.',
    umbrales: [
      { key: 'diasSinTest', label: 'Avisar si no hay test físico en (días)', def: 42 },
      { key: 'minRespuestas', label: '% mínimo de respuestas al cuestionario', def: 70 },
    ],
  },
  {
    id: 'fisio',
    nombre: 'Salud y readaptación',
    rol: 'fisioterapeuta',
    descripcion: 'Lesiones, molestias, altas y restricciones.',
    umbrales: [{ key: 'diasRestriccion', label: 'Revisar restricciones con más de (días)', def: 14 }],
  },
  {
    id: 'segundo',
    nombre: 'Planificación y sesiones',
    rol: 'segundo entrenador',
    descripcion: 'Sesiones preparadas, asistencia y objetivos de la semana.',
    umbrales: [{ key: 'diasAntelacion', label: 'Avisar de sesiones sin preparar con (días) de antelación', def: 2 }],
  },
  {
    id: 'analista',
    nombre: 'Análisis y rival',
    rol: 'analista',
    descripcion: 'Scouting del próximo rival y datos de los partidos jugados.',
    umbrales: [{ key: 'diasScouting', label: 'Pedir scouting del rival con (días) de antelación', def: 6 }],
  },
  {
    id: 'porteros',
    nombre: 'Porteros',
    rol: 'entrenador de porteros',
    descripcion: 'Disponibilidad, seguimiento y trabajo específico de porteros.',
    umbrales: [{ key: 'minPorteros', label: 'Porteros disponibles mínimos', def: 2 }],
  },
  {
    id: 'metodologia',
    nombre: 'Metodología y desarrollo',
    rol: 'responsable de metodología',
    descripcion: 'Modelo de juego, objetivos individuales y biblioteca de tareas.',
    umbrales: [
      { key: 'pctSinObjetivos', label: 'Avisar si más de (%) de la plantilla no tiene objetivos', def: 50 },
      { key: 'diasEntrevista', label: 'Entrevista individual con cada jugador cada (días)', def: 45 },
      { key: 'presenciaMin', label: 'Riesgo de desconexión con presencia por debajo de (%)', def: 70 },
    ],
  },
]

export function configAsistente(org, id) {
  const def = ASISTENTES.find((a) => a.id === id)
  const guardada = org?.asistentes?.[id] || {}
  const umbrales = {}
  def.umbrales.forEach((u) => { umbrales[u.key] = Number(guardada.umbrales?.[u.key] ?? u.def) })
  return { modo: guardada.modo || 'asistente', staffId: guardada.staffId || null, instrucciones: guardada.instrucciones || '', umbrales }
}

function diasEntre(aISO, bISO) {
  const [ay, am, ad] = aISO.split('-').map(Number)
  const [by, bm, bd] = bISO.split('-').map(Number)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000)
}

const plural = (n, s, p = `${s}s`) => `${n} ${n === 1 ? s : p}`

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
// "lun 23 nov" a partir de "2026-11-23", sin depender de la zona horaria.
export function fechaCorta(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MESES[m - 1]}`
}

// "hoy", "mañana", "en 3 días".
export function cuando(dias) {
  if (dias === 0) return 'hoy'
  if (dias === 1) return 'mañana'
  return `en ${dias} días`
}

// ---------- reglas por departamento ----------

function reglasFisico(s, u) {
  const out = []
  if (s.players.length > 0 && s.ultimaFechaBienestar) {
    const respondieron = s.bienestarUltimaFecha.length
    const pct = Math.round((respondieron / s.players.length) * 100)
    if (pct < u.minRespuestas) {
      out.push({
        nivel: 'media',
        titulo: `Solo ${pct}% respondió al cuestionario del ${fechaCorta(s.ultimaFechaBienestar)}`,
        detalle: `${respondieron} de ${s.players.length} jugadores.`,
        consejo: 'Sin respuestas no hay control de carga interna: recuérdalo al grupo antes del próximo entreno.',
        accion: { section: 'bienestar', label: 'Ver bienestar' },
      })
    }
  }
  const fatigados = s.riesgo.filter((r) => r.flags.some((f) => /Fatiga|Bienestar bajo|Estrés/.test(f)))
  if (fatigados.length > 0) {
    out.push({
      nivel: fatigados.length >= 3 ? 'alta' : 'media',
      titulo: `${plural(fatigados.length, 'jugador', 'jugadores')} con fatiga, estrés o bienestar bajo`,
      detalle: fatigados.slice(0, 5).map((r) => r.player.nombre).join(', '),
      consejo: fatigados.length >= 3
        ? 'Varios a la vez: baja el volumen del próximo entreno y prioriza calidad sobre cantidad.'
        : 'Individualiza: menos volumen o rol de comodín para ellos en la próxima sesión.',
      accion: { section: 'bienestar', label: 'Ver detalle' },
    })
  }
  if (s.players.length > 0) {
    if (!s.ultimoTest) {
      out.push({ nivel: 'info', titulo: 'No hay ningún test físico registrado', detalle: '', consejo: 'Un test inicial (CMJ y sprint 10 m bastan, 15 minutos) da la referencia para medir la evolución.', accion: { section: 'evaluaciones', label: 'Registrar test' } })
    } else {
      const d = diasEntre(s.ultimoTest, s.hoy)
      if (d > u.diasSinTest) out.push({ nivel: 'info', titulo: `Último test físico hace ${d} días`, detalle: `(${fechaCorta(s.ultimoTest)})`, consejo: 'Repite al menos un test rápido para ver si la carga está funcionando.', accion: { section: 'evaluaciones', label: 'Evaluaciones' } })
    }
  }
  ;(s.cargaOtros || []).forEach((c) => {
    const motivo = c.dosPartidosFinde ? 'dos partidos este fin de semana' : c.partidosConsecutivos ? 'partidos en días seguidos' : `${c.total} sesiones esta semana`
    out.push({
      nivel: c.dosPartidosFinde || c.partidosConsecutivos ? 'alta' : 'media',
      titulo: `${c.nombre}: ${motivo} sumando otro equipo`,
      detalle: `Con nosotros ${c.sesionesPropias + c.partidosPropios}, con otro equipo ${c.sesionesFuera + c.partidosFuera}.`,
      consejo: 'Coordina con el otro cuerpo técnico y reduce su volumen en tu próxima sesión: la carga de los dos equipos se suma.',
      accion: { section: 'movimientos', label: 'Movimientos' },
    })
  })
  if (s.diasAlPartido != null && s.diasAlPartido <= 2 && s.diasAlPartido >= 1) {
    out.push({ nivel: 'info', titulo: `Partido ${cuando(s.diasAlPartido)}`, detalle: '', consejo: 'Sesión de optimización: volumen bajo, intensidad alta en acciones cortas, velocidad de reacción y ABP. Nada de cargas nuevas.', accion: { section: 'calendario', label: 'Calendario' } })
  }
  return out
}

function reglasFisio(s, u) {
  const out = []
  s.lesionesActivas.forEach((l) => {
    const nombre = s.players.find((p) => p.id === l.playerId)?.nombre || 'Jugador'
    if (!l.fechaAltaEstimada) {
      out.push({ nivel: 'media', titulo: `${nombre}: baja sin fecha de alta estimada`, detalle: '', consejo: 'Pon una fecha estimada aunque sea orientativa: permite planificar convocatorias y readaptación.', accion: { section: 'lesiones', label: 'Lesiones' } })
    } else if (l.fechaAltaEstimada < s.hoy) {
      out.push({ nivel: 'alta', titulo: `${nombre}: la fecha de alta estimada ya pasó`, detalle: `Era el ${fechaCorta(l.fechaAltaEstimada)}.`, consejo: 'Revisa su estado: alta, readaptación con restricciones o nueva fecha.', accion: { section: 'lesiones', label: 'Actualizar' } })
    }
  })
  s.disponibilidades.filter((d) => d.estado === 'restricciones' && d.fecha && diasEntre(d.fecha, s.hoy) > u.diasRestriccion).forEach((d) => {
    out.push({ nivel: 'media', titulo: `${d.nombre}: restricción desde hace ${diasEntre(d.fecha, s.hoy)} días`, detalle: d.restriccion || '', consejo: 'Una restricción larga sin revisar suele quedarse olvidada: confirma si sigue haciendo falta.', accion: { section: 'hoy', label: 'Disponibilidad' } })
  })
  s.dolorRepetido.forEach((d) => {
    out.push({ nivel: 'media', titulo: `${d.nombre}: dolor en ${d.zona} en ${d.veces} respuestas seguidas`, detalle: '', consejo: 'Molestia repetida en la misma zona: valóralo antes de que sea lesión y ajusta su carga.', accion: { section: 'bienestar', label: 'Bienestar' } })
  })
  return out
}

function reglasSegundo(s, u) {
  const out = []
  s.proximosEntrenos.filter((e) => !e.preparada && e.dias <= u.diasAntelacion).forEach((e) => {
    out.push({ nivel: e.dias <= 1 ? 'alta' : 'media', titulo: `Entreno ${e.dias === 0 ? 'de hoy' : e.dias === 1 ? 'de mañana' : `del ${fechaCorta(e.fecha)}`} sin sesión preparada`, detalle: e.time ? `A las ${e.time}.` : '', consejo: 'Usa el generador de tareas con el objetivo de la semana y adjunta la sesión al entreno.', accion: { section: 'generador', label: 'Generador de tareas' } })
  })
  if (s.entrenosSinAsistencia.length > 0) {
    out.push({ nivel: 'media', titulo: `${plural(s.entrenosSinAsistencia.length, 'entreno')} de los últimos 7 días sin asistencia`, detalle: s.entrenosSinAsistencia.map(fechaCorta).join(', '), consejo: 'Pasar lista lleva un minuto y alimenta la ficha de cada jugador.', accion: { section: 'asistencia', label: 'Asistencia' } })
  }
  if (!s.objetivosSemana) {
    out.push({ nivel: 'info', titulo: 'La semana no tiene objetivos definidos', detalle: '', consejo: 'Dos líneas bastan: qué quieres mejorar esta semana y en qué contenidos. Dan coherencia a las sesiones.', accion: { section: 'calendario', label: 'Objetivos de la semana' } })
  }
  return out
}

function reglasAnalista(s, u) {
  const out = []
  if (s.proximoPartido && s.diasAlPartido != null && s.diasAlPartido <= u.diasScouting) {
    if (!s.proximoPartido.rival) {
      out.push({ nivel: 'media', titulo: 'Próximo partido sin rival asignado', detalle: fechaCorta(s.proximoPartido.fecha), consejo: 'Asigna el rival para poder preparar el scouting.', accion: { section: 'calendario', label: 'Calendario' } })
    } else if (!s.proximoPartido.tieneScouting) {
      out.push({ nivel: s.diasAlPartido <= 2 ? 'alta' : 'media', titulo: `Sin scouting de ${s.proximoPartido.rival} (partido ${cuando(s.diasAlPartido)})`, detalle: '', consejo: 'Sistema, jugadores clave, ABP y salida de presión: con eso basta para el plan de partido. El asistente de análisis te prepara la consulta.', accion: { section: 'rivales', label: 'Rivales' } })
    }
  }
  if (s.partidosSinDatos.length > 0) {
    out.push({ nivel: 'info', titulo: `${plural(s.partidosSinDatos.length, 'partido')} jugado${s.partidosSinDatos.length === 1 ? '' : 's'} sin resultado ni datos`, detalle: s.partidosSinDatos.map((p) => `${fechaCorta(p.fecha)} vs ${p.rival}`).join(' · '), consejo: 'Importa el JSON de Quinteto o anota al menos el resultado: sin datos no hay tendencias.', accion: { section: 'estadisticas', label: 'Importar datos' } })
  }
  if (s.ultimosResultados.length >= 3) {
    const derrotas = s.ultimosResultados.filter((r) => r === 'D').length
    if (derrotas >= 2) out.push({ nivel: 'info', titulo: `${derrotas} derrotas en los últimos ${s.ultimosResultados.length} partidos`, detalle: s.ultimosResultados.join(' · '), consejo: 'Revisa en Estadísticas en qué fases encajáis los goles antes de planificar la semana.', accion: { section: 'estadisticas', label: 'Fases de gol' } })
  }
  return out
}

function reglasPorteros(s, u) {
  const out = []
  const porteros = s.players.filter((p) => p.posicion === 'Portero')
  if (s.players.length === 0) return out
  if (porteros.length === 0) {
    out.push({ nivel: 'media', titulo: 'No hay porteros en la plantilla', detalle: '', consejo: 'Marca la posición «Portero» en la ficha de tus guardametas.', accion: { section: 'plantilla', label: 'Plantilla' } })
    return out
  }
  const disponibles = porteros.filter((p) => (s.disponibilidades.find((d) => d.playerId === p.id)?.estado || 'disponible') !== 'no_disponible')
  if (disponibles.length < u.minPorteros) {
    out.push({ nivel: 'alta', titulo: `Solo ${plural(disponibles.length, 'portero disponible', 'porteros disponibles')}`, detalle: '', consejo: 'Busca refuerzo en el filial o prepara a un jugador de campo como portero-jugador de emergencia.', accion: { section: 'plantilla', label: 'Plantilla' } })
  }
  const sinObjetivos = porteros.filter((p) => !(p.objetivos || []).some((o) => o.estado === 'en_curso'))
  if (sinObjetivos.length > 0) {
    out.push({ nivel: 'info', titulo: `${plural(sinObjetivos.length, 'portero')} sin objetivo individual en curso`, detalle: sinObjetivos.map((p) => p.nombre).join(', '), consejo: 'Un objetivo técnico concreto por portero (blocaje, juego de pies, 1x1) da sentido al trabajo específico.', accion: { section: 'porteros', label: 'Porteros' } })
  }
  return out
}

function reglasMetodologia(s, u) {
  const out = []
  if (!s.modeloJuegoDefinido) {
    out.push({ nivel: 'media', titulo: 'El modelo de juego está vacío', detalle: '', consejo: 'Con la identidad y los principios de ataque y defensa escritos, los asistentes y el generador de tareas proponen cosas coherentes con tu idea.', accion: { section: 'modelo', label: 'Modelo de juego' } })
  }
  if (s.players.length > 0) {
    const sin = s.players.filter((p) => !(p.objetivos || []).some((o) => o.estado === 'en_curso'))
    const pct = Math.round((sin.length / s.players.length) * 100)
    if (pct > u.pctSinObjetivos) {
      out.push({ nivel: 'info', titulo: `${pct}% de la plantilla sin objetivos individuales`, detalle: '', consejo: 'Empieza por los que más minutos juegan o los que más margen tienen: un objetivo por jugador y revisión mensual.', accion: { section: 'plantilla', label: 'Plantilla' } })
    }
  }
  const seg = s.jugadoresSeguimiento || []
  // Desconexión: baja presencia reciente que coincide con pocos minutos o
  // bienestar bajo. Ninguna señal sola basta; juntas merecen una charla.
  const riesgo = seg.filter((j) => j.registradas4s >= 4 && j.presencia4s != null && j.presencia4s < u.presenciaMin && (j.pocosMinutos || j.bienestarBajo))
  if (riesgo.length > 0) {
    out.push({
      nivel: 'media',
      titulo: `Riesgo de desconexión: ${riesgo.map((j) => j.nombre).join(', ')}`,
      detalle: riesgo.map((j) => `${j.nombre}: ${j.presencia4s}% de presencia en 4 semanas${j.pocosMinutos ? ', pocos minutos' : ''}${j.bienestarBajo ? ', bienestar bajo' : ''}`).join(' · '),
      consejo: 'Habla con ellos esta semana, en privado y antes de que el problema llegue al vestuario. Anota la charla como «Entrevista individual» en su ficha.',
      accion: { section: 'plantilla', label: 'Plantilla' },
    })
  }
  if (seg.length > 0 && u.diasEntrevista > 0) {
    const pendientes = seg.filter((j) => !j.ultimaEntrevista || diasEntre(j.ultimaEntrevista, s.hoy) > u.diasEntrevista)
    if (pendientes.length > 0) {
      const nunca = pendientes.filter((j) => !j.ultimaEntrevista).length
      out.push({
        nivel: 'info',
        titulo: `${plural(pendientes.length, 'jugador', 'jugadores')} sin entrevista individual en ${u.diasEntrevista} días`,
        detalle: nunca ? `${nunca} nunca.` : '',
        consejo: `Dos o tres charlas de 10 minutos por semana cubren a toda la plantilla en un mes. Empieza por: ${pendientes.slice(0, 3).map((j) => j.nombre).join(', ')}.`,
        accion: { section: 'plantilla', label: 'Ficha del jugador' },
      })
    }
  }
  if (s.numTareas === 0) {
    out.push({ nivel: 'info', titulo: 'La biblioteca de tareas está vacía', detalle: '', consejo: 'Importa el catálogo de tareas disponible desde la sección Tareas.', accion: { section: 'tareas', label: 'Tareas' } })
  }
  return out
}

const REGLAS = { fisico: reglasFisico, fisio: reglasFisio, segundo: reglasSegundo, analista: reglasAnalista, porteros: reglasPorteros, metodologia: reglasMetodologia }
const PESO = { alta: 0, media: 1, info: 2 }

// Avisos de todos los departamentos activos, de más a menos urgentes.
export function calcularAvisos(snapshot, org) {
  const out = []
  ASISTENTES.forEach((a) => {
    const cfg = configAsistente(org, a.id)
    if (cfg.modo === 'off') return
    REGLAS[a.id](snapshot, cfg.umbrales).forEach((av, i) => out.push({ ...av, asistente: a.id, id: `${a.id}-${i}` }))
  })
  return out.sort((x, y) => PESO[x.nivel] - PESO[y.nivel])
}

// Rutina del día según el momento del microciclo (días desde el último
// partido y hasta el siguiente): lo que cada profesional haría hoy.
export function rutinaDelDia(snapshot) {
  const r = []
  const { diasDesdePartido: post, diasAlPartido: pre } = snapshot
  if (post === 1 || post === 2) {
    r.push({ asistente: 'fisio', texto: 'Revisar molestias y golpes del partido; actualizar disponibilidad.' })
    r.push({ asistente: 'analista', texto: 'Importar los datos del partido y anotar 3 aciertos y 3 cosas a corregir.' })
    r.push({ asistente: 'fisico', texto: 'Comprobar el RPE del partido y la fatiga antes de la primera sesión.' })
  }
  if (pre != null && pre >= 3 && pre <= 5) {
    r.push({ asistente: 'segundo', texto: 'Día de estimulación: la sesión de mayor carga de la semana.' })
    r.push({ asistente: 'analista', texto: 'Cerrar el scouting del rival para trasladarlo al entrenamiento.' })
  }
  if (pre === 1 || pre === 2) {
    r.push({ asistente: 'segundo', texto: 'Sesión de optimización: ABP, plan de partido y activación.' })
    r.push({ asistente: 'porteros', texto: 'Repasar con los porteros salidas y ABP del rival.' })
    r.push({ asistente: 'fisio', texto: 'Confirmar disponibles para la convocatoria.' })
  }
  if (pre === 0) r.push({ asistente: 'segundo', texto: 'Día de partido: convocatoria, charla y plan de cambios.' })
  return r
}

// Prompt de un asistente para una IA externa (copiar y pegar).
export function promptAsistente({ asistente, cfg, org, contexto, avisos, pregunta }) {
  const equipo = [org.equipo, org.clubNombre].filter(Boolean).join(' — ') || 'mi equipo'
  const lines = []
  lines.push(`Actúa como ${asistente.rol} de ${equipo}. Soy el entrenador y llevo yo solo todo el cuerpo técnico, así que necesito que hagas de mi ${asistente.rol}: concreto, práctico y adaptado a mis recursos reales.`)
  if (cfg.instrucciones.trim()) {
    lines.push('', '## Cómo trabajamos (indicaciones del entrenador)', cfg.instrucciones.trim())
  }
  lines.push('', '## Datos actuales del equipo (extraídos de mi aplicación, no inventes otros)', contexto || '- (Sin datos registrados todavía.)')
  if (avisos.length > 0) {
    lines.push('', '## Avisos que ha detectado la aplicación', ...avisos.map((a) => `- ${a.titulo}${a.detalle ? ` (${a.detalle})` : ''}`))
  }
  lines.push('', '## Lo que te pido', pregunta?.trim() || `Revisa la situación desde el punto de vista de ${asistente.rol}, dime qué es lo prioritario esta semana y dame un plan concreto (qué hacer, cuándo y cómo), con lo que pueda aplicar yo solo.`)
  if (asistente.id === 'fisio') lines.push('', 'No tengo formación sanitaria: explícame todo con palabras sencillas, di qué es normal y qué señales exigen derivar al médico, y no diagnostiques: orienta y ayúdame a hacer las preguntas correctas al fisio o médico.')
  lines.push('', 'Si te falta un dato importante, pregúntamelo en vez de suponerlo. Responde en español, en listas o tablas, sin teoría de relleno.')
  return lines.join('\n')
}
