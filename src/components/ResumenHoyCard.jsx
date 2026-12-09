import { useMemo } from 'react'
import { Sun, ChevronRight } from 'lucide-react'
import { getOpponents, disponibilidadDe, getPendientes } from '../db.js'
import { getEventsInRange } from '../eventsEngine.js'
import { parseISODate } from '../dateUtils.js'
import { resumenHoy } from '../staffVirtual.js'
import { datosStaff, semaforo } from './staffDatos.js'
import { alertasCoherencia } from '../ideasRoles.js'
import { sesionExplicada, citasProximas } from '../ayudasUsuario.js'

// «¿Qué hago hoy?»: lo que te diría tu segundo entrenador al llegar, en una
// tarjeta. Solo lee; cada línea lleva a su pantalla.
export default function ResumenHoyCard({ onNavigate }) {
  const items = useMemo(() => {
    const d = datosStaff()
    const ev = getEventsInRange(parseISODate(d.hoy), parseISODate(d.hoy))[d.hoy]
    const entrenoHoy = ev?.trainings?.find((t) => !t.cancelled) || null
    const sesionHoy = d.sesiones.find((s) => s.fecha === d.hoy) || null
    const opp = getOpponents()
    const prox = d.matches.filter((m) => m.date >= d.hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
    const dudas = d.players.filter((p) => ['seguimiento', 'restricciones', 'readaptacion'].includes(disponibilidadDe(p.id, d.injuries).estado)).map((p) => p.nombre)
    const ayer = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10)
    const fuera = [...new Set(d.movs.filter((m) => m.sentido === 'sale' && m.fecha >= ayer && m.fecha <= d.hoy).map((m) => d.players.find((p) => p.id === m.playerId)?.nombre).filter(Boolean))]
    const ultEntreno = Object.keys(d.asistencia).filter((f) => f < d.hoy).sort().pop()
    let faltaRpe = 0
    if (ultEntreno) {
      const presentes = Object.entries(d.asistencia[ultEntreno]?.estados || {}).filter(([, e]) => e === 'presente' || e === 'lesion_presente').map(([id]) => id)
      const conRpe = new Set(d.bienestar.filter((b) => b.fecha === ultEntreno && b.rpe != null).map((b) => b.playerId))
      faltaRpe = presentes.filter((id) => !conRpe.has(id)).length
    }
    const cargaAlta = semaforo(d).filter((f) => f.nivel === 'muy_alto').map((f) => f.player.nombre)
    const pendientesHoy = getPendientes().filter((t) => t.estado !== 'hecha' && t.fecha && t.fecha <= d.hoy).length
    return resumenHoy({
      hoy: d.hoy, entrenoHoy, sesionHoy, dudas, vienenDeFuera: fuera, faltaRpe, cargaAlta, pendientesHoy,
      partidoProximo: prox ? { date: prox.date, rival: opp.find((o) => o.id === prox.opponentId)?.name || 'rival' } : null,
      convocatoriaPendiente: prox ? !(prox.convocatoria?.jugadores || []).length : false,
    })
  }, [])
  // Sesión sugerida con sus motivos y citas médicas de los próximos días.
  const extra = useMemo(() => {
    const d = datosStaff()
    const prox = d.matches.filter((m) => m.date >= d.hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
    const ses = sesionExplicada({
      hoy: d.hoy,
      proximoPartido: prox?.date || null,
      rival: prox ? getOpponents().find((o) => o.id === prox.opponentId)?.name || '' : '',
      cargaAlta: semaforo(d).filter((f) => f.nivel === 'muy_alto').map((f) => f.player.nombre),
      coherencia: alertasCoherencia({ sesiones: d.sesiones, partidos: d.partidos, hoy: d.hoy }),
      bajas: d.players.filter((p) => disponibilidadDe(p.id, d.injuries).estado === 'no_disponible').map((p) => p.nombre),
    })
    return { ses, citas: citasProximas({ injuries: d.injuries, players: d.players, hoy: d.hoy, dias: 3 }) }
  }, [])
  if (!items.length && !extra.ses.motivos.length && !extra.citas.length) return null
  return (
    <section className="hoy-card">
      <h3><Sun size={16} /> Hoy</h3>
      {extra.ses.motivos.length > 0 && (
        <div className="hoy-explica">
          <strong>Sesión sugerida: {extra.ses.foco}</strong>
          <ul>{extra.ses.motivos.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      {extra.citas.length > 0 && (
        <div className="hoy-explica">
          <strong>Citas médicas</strong>
          <ul>{extra.citas.map((c) => <li key={c.id}>{c.player.nombre}: {c.texto || 'cita'} {c.falta === 0 ? 'hoy' : c.falta === 1 ? 'mañana' : `en ${c.falta} días`}{c.hora ? ` a las ${c.hora}` : ''}</li>)}</ul>
        </div>
      )}
      <ul>
        {items.map((it) => (
          <li key={it.id} className={`hoy-card__item hoy-card__item--${it.nivel}`}>
            <button type="button" onClick={() => onNavigate?.(it.ir)}>
              <span>{it.texto}</span><ChevronRight size={14} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
