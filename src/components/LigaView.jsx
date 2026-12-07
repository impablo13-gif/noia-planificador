import { useMemo, useState } from 'react'
import { Trophy } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getMatches, getPartidosNpa, getOrganizacion, updateOrganizacion, getOpponents } from '../db.js'
import { proyeccionLiga } from '../futsalPro.js'
import { resultadosPropios, esLiga, leerClasificacion } from '../resultados.js'
import { toISODate } from '../dateUtils.js'

// Liga y objetivos: puntos, ritmo, proyección y lo que falta para el
// objetivo. La clasificación es opcional (se pega tal cual de la web).
export default function LigaView() {
  const org = getOrganizacion()
  const hoy = toISODate(new Date())
  const [objetivo, setObjetivo] = useState(org.objetivoPuntos || '')
  const [texto, setTexto] = useState(org.clasificacionTexto || '')
  const calendario = useMemo(() => getMatches().filter((m) => (m.competition || '').toLowerCase() !== 'amistoso'), [])
  // Informe NPA STATS, o el marcador anotado a mano si ese partido no tiene informe.
  const jugados = useMemo(() => resultadosPropios({ matches: getMatches(), partidosNpa: getPartidosNpa(), opponents: getOpponents() }).filter((r) => esLiga(r) && r.fecha <= hoy && r.gf != null).map((r) => ({ teamGoals: r.gf, rivalScore: r.gc })), [hoy])
  const p = proyeccionLiga({ partidos: jugados, objetivo: Number(objetivo) || 0, totalJornadas: Number(org.totalJornadas) || calendario.length })
  const tabla = leerClasificacion(texto)
  const opp = getOpponents()
  const proximos = calendario.filter((m) => m.date >= hoy).slice(0, 6).map((m) => {
    const nombre = opp.find((o) => o.id === m.opponentId)?.name || 'Rival'
    const fila = tabla.find((t) => nombre && (t.equipo.toLowerCase().includes(nombre.toLowerCase().split(' ')[0]) || nombre.toLowerCase().includes(t.equipo.toLowerCase().split(' ')[0])))
    return { m, nombre, fila }
  })
  const miFila = tabla.find((t) => (org.equipo || org.clubNombre || '').toLowerCase().split(' ').some((w) => w.length > 3 && t.equipo.toLowerCase().includes(w)))
  return (
    <div>
      <PageHeader icon={Trophy} title="Liga y objetivos" hint="Ritmo de puntos, proyección y partidos clave. Todo opcional.">
        <label className="range-label">Objetivo de puntos <input type="number" min={0} value={objetivo} onChange={(e) => { setObjetivo(e.target.value); updateOrganizacion({ objetivoPuntos: Number(e.target.value) || '' }) }} style={{ width: 70 }} /></label>
      </PageHeader>
      <div className="pc-kpis">
        <div className="pc-kpi"><strong>{p.puntos}</strong><span>puntos en {p.jugados} partidos (Quinteto)</span></div>
        <div className="pc-kpi"><strong>{p.ritmo}</strong><span>puntos por partido</span></div>
        <div className="pc-kpi"><strong>{p.proyectados}</strong><span>proyección a final ({p.restantes} por jugar)</span></div>
        <div className={`pc-kpi${p.enCamino === false ? ' pc-kpi--aviso' : p.enCamino ? ' pc-kpi--ok' : ''}`}><strong>{objetivo ? p.faltan : '—'}</strong><span>{objetivo ? `faltan para ${objetivo} (${p.necesarioPorPartido ?? '—'} por partido)` : 'fija un objetivo'}</span></div>
        <div className="pc-kpi"><strong>{miFila ? `${miFila.pos}º` : '—'}</strong><span>en la clasificación pegada</span></div>
      </div>
      <div className="grid cols-2">
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Próximos partidos</h3>
          <ul className="ces-lista">{proximos.map(({ m, nombre, fila }) => <li key={m.id}><strong>{m.date}</strong> · {nombre}{fila ? <span className="muted"> · {fila.pos}º con {fila.puntos} pts{miFila && Math.abs(fila.pos - miFila.pos) <= 2 ? ' · rival directo' : ''}</span> : null}</li>)}</ul>
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Clasificación (opcional)</h3>
          <textarea rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={() => updateOrganizacion({ clasificacionTexto: texto })} placeholder={'Pega la clasificación, una línea por equipo:\n1. Equipo A 30\n2. Equipo B 27'} />
          {tabla.length > 0 && <p className="muted" style={{ fontSize: 12 }}>{tabla.length} equipos leídos.</p>}
          <label className="range-label">Jornadas totales <input type="number" min={0} defaultValue={org.totalJornadas || calendario.length} onBlur={(e) => updateOrganizacion({ totalJornadas: Number(e.target.value) || '' })} style={{ width: 64 }} /></label>
        </section>
      </div>
    </div>
  )
}
