import { useMemo, useState } from 'react'
import { ShieldHalf, Printer } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getOpponents, getPartidosNpa, getMatches } from '../db.js'
import { fichaRival } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'

const SCOUT = [['sistemaJuego', 'Sistema'], ['jugadoresClave', 'Jugadores clave'], ['puntosFuertes', 'Puntos fuertes'], ['puntosDebiles', 'Puntos débiles'], ['abp', 'ABP']]

// Ficha del rival que se completa sola: precedentes de Quinteto (resultado,
// fases y tramos de gol) + lo que tengas anotado en su scouting.
export default function FichaRivalView({ onNavigate }) {
  const rivales = useMemo(() => getOpponents(), [])
  const hoy = toISODate(new Date())
  const prox = getMatches().filter((m) => m.date >= hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
  const [id, setId] = useState(prox?.opponentId || rivales[0]?.id || '')
  const rival = rivales.find((r) => r.id === id)
  const f = useMemo(() => (rival ? fichaRival(rival, getPartidosNpa()) : null), [rival])
  const fases = f ? Object.entries(f.fases).sort((a, b) => b[1].favor + b[1].contra - a[1].favor - a[1].contra) : []
  return (
    <div>
      <PageHeader icon={ShieldHalf} title="Ficha automática del rival" hint="Se llena sola con vuestros partidos contra él (Quinteto) y su scouting. Solo añade lo que hayas visto.">
        <select value={id} onChange={(e) => setId(e.target.value)} style={{ width: 'auto' }} aria-label="Rival">{rivales.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
      </PageHeader>
      {!rival ? <p className="ops-empty">Añade rivales en la sección Rivales.</p> : (
        <section className="card informe">
          <h2 style={{ margin: '0 0 8px' }}>{rival.name}</h2>
          <div className="grid cols-2">
            <div>
              <h4 className="pc-vistazo__h">Precedentes</h4>
              {f.partidos.length === 0 ? <p className="muted">Sin partidos importados contra este rival.</p> : (
                <>
                  <p style={{ margin: '0 0 6px' }}><strong>{f.balance.g}G {f.balance.e}E {f.balance.p}P</strong> · goles {f.balance.gf}-{f.balance.gc}</p>
                  <ul className="sheet-list">{f.partidos.slice(0, 5).map((m) => <li key={m.id || m.date}>{m.date}: {m.teamGoals}-{m.rivalScore}</li>)}</ul>
                  <p style={{ fontSize: 13 }}>Primeros 5' de cada parte: <span className="pos">{f.tramos.primeros5.f}</span>-<span className="neg">{f.tramos.primeros5.c}</span> · últimos 5': <span className="pos">{f.tramos.ultimos5.f}</span>-<span className="neg">{f.tramos.ultimos5.c}</span></p>
                </>
              )}
              {fases.length > 0 && (<><h4 className="pc-vistazo__h">Goles por fase (favor-contra)</h4>{fases.map(([k, v]) => <div key={k} className="row spread" style={{ fontSize: 13 }}><span>{k}</span><span><span className="pos">{v.favor}</span> - <span className="neg">{v.contra}</span></span></div>)}</>)}
            </div>
            <div>
              <h4 className="pc-vistazo__h">Scouting</h4>
              {SCOUT.map(([k, l]) => rival.scouting?.[k]?.trim() && <p key={k} style={{ margin: '4px 0', fontSize: 13 }}><strong>{l}:</strong> {rival.scouting[k]}</p>)}
              {!SCOUT.some(([k]) => rival.scouting?.[k]?.trim()) && <p className="muted">Sin scouting anotado. {onNavigate && <button type="button" className="link-btn" onClick={() => onNavigate('rivales')}>Añadir en Rivales</button>}</p>}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
