// Logística del entrenador sin ayudantes: lista de comprobación del partido
// y plantillas de mensajes para el grupo. Lógica pura.
import { fechaLarga } from './matchday.js'

export const CHECKLIST_POR_DEFECTO = [
  'Balones (y bomba)', 'Petos', 'Botiquín y hielo', 'Licencias / fichas', 'Acta y bolígrafo', 'Equipación del rival comprobada',
  'Agua', 'Pizarra / tablet cargada', 'Hoja de partido impresa', 'Llaves del pabellón / vestuario',
]

export const PLANTILLAS_MENSAJE = [
  {
    id: 'cambio_hora',
    nombre: 'Cambio de horario',
    campos: ['fecha', 'hora', 'motivo'],
    texto: (v) => `⚠️ *CAMBIO DE HORARIO*\nEl entreno del ${v.fecha ? fechaLarga(v.fecha) : '…'} pasa a las *${v.hora || '…'}*.${v.motivo ? `\nMotivo: ${v.motivo}.` : ''}\nConfirmad que lo habéis visto 👍`,
  },
  {
    id: 'cancelado',
    nombre: 'Entreno cancelado',
    campos: ['fecha', 'motivo'],
    texto: (v) => `❌ *ENTRENO CANCELADO*\nEl ${v.fecha ? fechaLarga(v.fecha) : '…'} no hay entreno${v.motivo ? ` (${v.motivo})` : ''}.\nNos vemos en el siguiente.`,
  },
  {
    id: 'cuestionario',
    nombre: 'Recordatorio del cuestionario',
    campos: ['enlace'],
    texto: (v) => `📋 Recordad rellenar el cuestionario de bienestar *antes de entrenar*. Son 30 segundos y sirve para ajustar la carga de cada uno.${v.enlace ? `\n👉 ${v.enlace}` : ''}`,
  },
  {
    id: 'citacion_entreno',
    nombre: 'Citación de entreno especial',
    campos: ['fecha', 'hora', 'lugar', 'material'],
    texto: (v) => `📣 Entreno ${v.fecha ? `el ${fechaLarga(v.fecha)}` : ''}${v.hora ? ` a las *${v.hora}*` : ''}${v.lugar ? ` en ${v.lugar}` : ''}.${v.material ? `\nTraed: ${v.material}.` : ''}`,
  },
  {
    id: 'resultado',
    nombre: 'Resultado y próxima cita',
    campos: ['resultado', 'mensaje', 'proximo'],
    texto: (v) => `${v.resultado ? `⚽ ${v.resultado}\n` : ''}${v.mensaje || ''}${v.proximo ? `\n\nPróxima cita: ${v.proximo}` : ''}`,
  },
]

export const ETIQUETAS_CAMPO = { fecha: 'Fecha', hora: 'Hora', motivo: 'Motivo', enlace: 'Enlace del cuestionario', lugar: 'Lugar', material: 'Material', resultado: 'Resultado', mensaje: 'Mensaje', proximo: 'Próxima cita' }

// Eventos del calendario (entrenos y partidos) para el .ics, a partir del
// mapa de getEventsInRange y la lista de rivales.
export function eventosParaIcs(mapa, opponents, { equipo = '', pabellonLocal = null, duracionEntreno = 90 } = {}) {
  const out = []
  Object.entries(mapa).forEach(([iso, dia]) => {
    dia.trainings.filter((t) => !t.cancelled).forEach((t, i) => {
      out.push({ uid: `e-${iso}-${i}`, fecha: iso, hora: t.time || '', minutos: duracionEntreno, titulo: `${t.label && t.label !== 'Entreno' ? t.label : 'Entreno'}${equipo ? ` · ${equipo}` : ''}`, lugar: pabellonLocal?.nombre ? [pabellonLocal.nombre, pabellonLocal.direccion].filter(Boolean).join(', ') : '' })
    })
    dia.matches.forEach((m) => {
      const rival = opponents.find((o) => o.id === m.opponentId)
      const fuera = m.isHome === false
      const lugar = fuera ? [rival?.pabellon, rival?.direccion].filter(Boolean).join(', ') : m.isHome === true && pabellonLocal?.nombre ? [pabellonLocal.nombre, pabellonLocal.direccion].filter(Boolean).join(', ') : ''
      out.push({
        uid: `p-${m.id}`,
        fecha: iso,
        hora: m.time || '',
        minutos: 120,
        titulo: `⚽ ${equipo ? `${equipo} ` : ''}vs ${rival?.name || 'rival'}${fuera ? ' (fuera)' : m.isHome === true ? ' (casa)' : ''}`,
        lugar,
        descripcion: [m.competition, m.jornada ? `Jornada ${m.jornada}` : '', m.horaCitacion ? `Citación ${m.horaCitacion}` : ''].filter(Boolean).join(' · '),
      })
    })
  })
  return out
}
