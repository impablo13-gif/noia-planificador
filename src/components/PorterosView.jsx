import { esNuestroEquipo } from '../marca.js'
import { useMemo } from 'react'
import { Hand, Target, Dumbbell, Wand2, MessageSquare } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import { EstadoPill } from './DisponibilidadPanel.jsx'
import { getPlayers, getPartidosNpa, getInjuries, getTareas, disponibilidadDe } from '../db.js'
import { statsPortero } from '../porteros.js'
import catalogoRfef from '../tareasCatalogoRfef.json'

const esTareaPortero = (t) => /porter|portero/i.test(`${t.nombre} ${t.descripcion || ''}`)

// Espacio de porteros: lo que haría el entrenador de porteros con lo que ya
// hay en la app (partidos importados, disponibilidad, objetivos y
// observaciones de la ficha) y acceso a su trabajo específico.
export default function PorterosView({ onNavigate }) {
  const players = useMemo(() => getPlayers(), [])
  const porteros = players.filter((p) => p.posicion === 'Portero')
  const data = useMemo(() => {
    const npa = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || ''))
    const inj = getInjuries()
    const nombres = porteros.map((p) => p.nombre)
    return porteros.map((p) => ({ p, s: statsPortero(npa, p, nombres), d: disponibilidadDe(p.id, inj) }))
  }, [porteros])
  const tareas = useMemo(() => {
    const propias = getTareas().filter(esTareaPortero)
    const nombres = new Set(propias.map((t) => t.nombre))
    return [...propias, ...catalogoRfef.filter((t) => esTareaPortero(t) && !nombres.has(t.nombre))]
  }, [])
  const maxParadas = Math.max(1, ...data.map((x) => x.s.paradas))

  function abrirGenerador() {
    try {
      sessionStorage.setItem('nexo:generador-preset', JSON.stringify({ fase: 'POR', porteros: String(porteros.length || 2), objetivo: '' }))
    } catch {
      // Sin almacenamiento: el generador abre vacío.
    }
    onNavigate('generador')
  }

  return (
    <div>
      <PageHeader icon={Hand} title="Porteros" hint="Rendimiento, disponibilidad y seguimiento de cada portero, con su trabajo específico a mano.">
        <button type="button" className="btn btn-primary btn-sm" onClick={abrirGenerador}><Wand2 size={14} /> Tareas de porteros con el generador</button>
      </PageHeader>

      {porteros.length === 0 && <p className="ops-empty">No hay porteros en la plantilla. Marca la posición «Portero» en su ficha.</p>}

      <div className="gk-grid">
        {data.map(({ p, s, d }) => {
          const objetivos = (p.objetivos || []).filter((o) => o.estado === 'en_curso')
          const obs = (p.observaciones || []).filter((o) => o.area === 'Portero').slice(0, 2)
          return (
            <article key={p.id} className="gk-card">
              <header className="gk-card__head">
                <PlayerAvatar fileId={p.fotoFileId} size="card" />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3>{p.dorsal !== '' && p.dorsal != null ? `${p.dorsal} · ` : ''}{p.nombre}</h3>
                  <EstadoPill estado={d.estado} />
                </div>
              </header>
              <div className="pf-stats">
                <div className="pf-stat"><span className="pf-stat__value">{s.partidos}</span><span className="pf-stat__label">Partidos</span></div>
                <div className="pf-stat"><span className="pf-stat__value">{s.minutos}'</span><span className="pf-stat__label">Minutos</span></div>
                <div className="pf-stat"><span className="pf-stat__value">{s.paradas}</span><span className="pf-stat__label">Paradas</span></div>
                <div className="pf-stat" title={`Solo partidos en los que jugó él únicamente (${s.partidosSolo})`}>
                  <span className="pf-stat__value">{s.pctParadas == null ? '—' : `${s.pctParadas}%`}</span>
                  <span className="pf-stat__label">% paradas</span>
                  <span className="pf-stat__sub">en {s.partidosSolo} partidos solo</span>
                </div>
              </div>
              <div className="gk-bar"><span style={{ width: `${(s.paradas / maxParadas) * 100}%` }} /></div>
              {s.porPartido.length > 0 && (
                <ul className="pf-matches">
                  {s.porPartido.slice(0, 4).map((m, i) => (
                    <li key={i}><span className="muted">{m.fecha}</span><span>{m.rival}</span><span>{m.paradas} par.</span><span className="muted">{m.encajados == null ? 'compartido' : `${m.encajados} enc.`}</span></li>
                  ))}
                </ul>
              )}
              <div className="gk-section"><Target size={13} /> {objetivos.length ? objetivos.map((o) => o.texto).join(' · ') : <span className="muted">Sin objetivo individual en curso</span>}</div>
              {obs.length > 0 && <div className="gk-section"><MessageSquare size={13} /> {obs.map((o) => o.texto).join(' · ')}</div>}
            </article>
          )
        })}
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="row spread">
          <h3 className="card-title" style={{ margin: 0 }}><Dumbbell size={15} style={{ verticalAlign: -2 }} /> Tareas con porteros ({tareas.length})</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('tareas')}>Biblioteca de tareas</button>
        </div>
        <ul className="gk-tasks">
          {tareas.slice(0, 18).map((t) => <li key={t.nombre}><strong>{t.nombre}</strong>{t.pdfFilename ? <span className="muted"> · {t.pdfFilename}</span> : null}</li>)}
        </ul>
      </section>
    </div>
  )
}
