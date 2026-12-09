import { useMemo } from 'react'
import { CheckCircle2, Circle } from 'lucide-react'
import { getAsistenciaForDate, getBienestar } from '../db.js'
import { debriefCompleto } from '../matchday.js'
import { pasosCierre } from '../ayudasUsuario.js'

// Cierre del partido en un vistazo: qué falta para dejarlo todo anotado
// (resultado, asistencia, RPE y las tres cosas). Solo lee; no obliga a nada.
export default function CierrePartidoCard({ match }) {
  const c = useMemo(() => {
    const asist = getAsistenciaForDate(match.date)
    const presentes = Object.entries(asist?.estados || {}).filter(([, e]) => e === 'presente').map(([id]) => id)
    const conRpe = new Set(getBienestar().filter((b) => b.fecha === match.date && b.rpe != null).map((b) => b.playerId))
    const resultado = match.npaMatchId || (match.golesF !== '' && match.golesF != null && match.golesC !== '' && match.golesC != null) || /\d\s*[-–:]\s*\d/.test(match.resultText || '')
    return pasosCierre({
      resultado,
      asistencia: !!asist,
      presentes: presentes.length,
      conRpe: presentes.filter((id) => conRpe.has(id)).length,
      debrief: debriefCompleto(match.debrief),
    })
  }, [match])
  const completo = c.hechos === c.total
  return (
    <section className="cierre" aria-label="Cierre del partido">
      <div className="cierre__cab">
        <strong>{completo ? 'Partido cerrado' : 'Cerrar el partido en 2 minutos'}</strong>
        <span className="muted">{c.hechos}/{c.total}</span>
      </div>
      <div className="cierre__barra"><span style={{ width: `${(c.hechos / c.total) * 100}%` }} /></div>
      <ul className="cierre__pasos">
        {c.pasos.map((p) => (
          <li key={p.id} className={p.hecho ? 'is-hecho' : ''}>{p.hecho ? <CheckCircle2 size={15} /> : <Circle size={15} />} {p.label}</li>
        ))}
      </ul>
    </section>
  )
}
