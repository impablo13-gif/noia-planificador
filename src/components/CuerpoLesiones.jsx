import { useMemo, useState } from 'react'
import { Plus, Pencil, MousePointerClick } from 'lucide-react'
import PlayerAvatar from './PlayerAvatar.jsx'
import { estadoRegion, lesionesDeRegion, zonasFrecuentes } from '../cuerpoLesiones.js'
import { diasEntre } from '../ideasRoles.js'
import { FRENTE, ESPALDA, RELLENO } from '../cuerpoGeometria.js'
import './CuerpoLesiones.css'

function Forma({ f, ...rest }) {
  if (f.t === 'line') return <line x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} strokeWidth={f.w} strokeLinecap="round" {...rest} />
  if (f.t === 'circle') return <circle cx={f.cx} cy={f.cy} r={f.rad} {...rest} />
  if (f.t === 'ellipse') return <ellipse cx={f.cx} cy={f.cy} rx={f.rx} ry={f.ry} {...rest} />
  if (f.t === 'poly') return <polygon points={f.pts.map((p) => p.join(',')).join(' ')} {...rest} />
  return <rect x={f.x} y={f.y} width={f.w} height={f.h} rx={f.rx} {...rest} />
}

const BADGE = { Activa: 'badge-danger', 'En recuperación': 'badge-gold', 'De alta': 'badge-success' }
export const nombreRegion = (zona, lado) => `${zona}${lado ? ` ${lado.toLowerCase()}` : ''}`

export function Figura({ titulo, regiones, injuries, sel, soloActuales, onPick, onHover }) {
  return (
    <figure className="cl-fig">
      <svg viewBox="0 0 200 424" role="group" aria-label={`Cuerpo, vista ${titulo.toLowerCase()}`}>
        <g className="cl-relleno">{RELLENO.map((f, i) => <Forma key={i} f={f} />)}</g>
        {regiones.map((g, i) => {
          const e = estadoRegion(injuries, g.zona, g.lado, { soloActuales })
          const elegida = sel && sel.zona === g.zona && (!sel.lado || sel.lado === g.lado)
          const detalle = [e.activas && `${e.activas} activa${e.activas > 1 ? 's' : ''}`, e.recuperacion && `${e.recuperacion} en recuperación`, !soloActuales && e.altas && `${e.altas} con alta`].filter(Boolean).join(', ')
          const txt = `${nombreRegion(g.zona, g.lado)}${detalle ? ` · ${detalle}` : ''}`
          return (
            <g key={i} role="button" tabIndex={0} aria-label={txt} aria-pressed={!!elegida}
              className={`cl-reg is-${e.estado}${elegida ? ' is-sel' : ''}`}
              onClick={() => onPick(g.zona, g.lado)}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(g.zona, g.lado) } }}
              onMouseEnter={() => onHover(txt)} onMouseLeave={() => onHover('')} onFocus={() => onHover(txt)} onBlur={() => onHover('')}>
              <Forma f={g} />
            </g>
          )
        })}
      </svg>
      <figcaption>{titulo}</figcaption>
    </figure>
  )
}

// Cuerpo humano seleccionable: cada zona se colora según el peor estado de sus
// lesiones; al pulsarla se ve quién está lesionado ahí y se puede registrar
// una lesión nueva en esa zona. Se puede mirar a todo el grupo o a un jugador.
export default function CuerpoLesiones({ injuries, players, hoy, onNueva, onEditar }) {
  const [sel, setSel] = useState(null)
  const [hover, setHover] = useState('')
  const [soloActuales, setSoloActuales] = useState(true)
  const [jugador, setJugador] = useState('')
  const visibles = useMemo(() => (jugador ? injuries.filter((i) => i.playerId === jugador) : injuries), [injuries, jugador])
  const frecuentes = useMemo(() => zonasFrecuentes(visibles, 5), [visibles])
  const enSel = sel ? lesionesDeRegion(visibles, sel.zona, sel.lado).filter((i) => !soloActuales || i.estado !== 'De alta') : []
  const activas = visibles.filter((i) => i.estado === 'Activa').length
  const recup = visibles.filter((i) => i.estado === 'En recuperación').length
  const pick = (zona, lado) => setSel((s) => (s && s.zona === zona && s.lado === lado ? null : { zona, lado }))

  return (
    <section className="cl card" aria-label="Mapa del cuerpo">
      <div className="cl__top">
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Mapa del cuerpo</h3>
          <p className="muted cl__hint">{hover || 'Toca una zona para ver quién está lesionado ahí o registrar una lesión.'}</p>
        </div>
        <div className="cl__controles">
          <select value={jugador} onChange={(e) => { setJugador(e.target.value); setSel(null) }} aria-label="Jugador" style={{ width: 'auto' }}>
            <option value="">Todo el grupo</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <div className="chip-group">
            <button type="button" className={`chip${soloActuales ? ' is-active' : ''}`} onClick={() => setSoloActuales(true)}>Ahora</button>
            <button type="button" className={`chip${!soloActuales ? ' is-active' : ''}`} onClick={() => setSoloActuales(false)}>Con historial</button>
          </div>
        </div>
      </div>

      <div className="cl__cuerpo">
        <div className="cl__figuras">
          <Figura titulo="Frente" regiones={FRENTE} injuries={visibles} sel={sel} soloActuales={soloActuales} onPick={pick} onHover={setHover} />
          <Figura titulo="Espalda" regiones={ESPALDA} injuries={visibles} sel={sel} soloActuales={soloActuales} onPick={pick} onHover={setHover} />
        </div>

        <aside className="cl__panel">
          <div className="cl__leyenda">
            <span className="cl-dot is-activa" /> Activa ({activas})
            <span className="cl-dot is-recuperacion" /> Recuperación ({recup})
            {!soloActuales && <><span className="cl-dot is-alta" /> Con alta</>}
          </div>

          {sel ? (
            <>
              <h4 className="cl__zona">{nombreRegion(sel.zona, sel.lado)}</h4>
              {enSel.length === 0 ? <p className="muted" style={{ margin: 0 }}>Sin lesiones {soloActuales ? 'actuales ' : ''}en esta zona.</p> : (
                <ul className="cl__lista">
                  {enSel.map((i) => {
                    const p = players.find((x) => x.id === i.playerId)
                    return (
                      <li key={i.id}>
                        <PlayerAvatar fileId={p?.fotoFileId} size="sm" />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{p?.nombre || 'Jugador eliminado'}</strong>
                          <span className="muted"> · {i.tipo}{i.lado ? ` · ${i.lado.toLowerCase()}` : ''}</span>
                          <div className="cl__meta">
                            <span className={`badge ${BADGE[i.estado] || 'badge-gray'}`}>{i.estado}</span>
                            {i.fechaLesion && <span className="muted">hace {Math.max(0, diasEntre(i.fechaLesion, hoy))} d</span>}
                            {i.fechaAltaEstimada && i.estado !== 'De alta' && <span className="muted">alta est. {i.fechaAltaEstimada.slice(8, 10)}/{i.fechaAltaEstimada.slice(5, 7)}</span>}
                          </div>
                        </div>
                        <button type="button" className="btn btn-ghost btn-icon" onClick={() => onEditar(i)} aria-label="Editar lesión"><Pencil size={14} /></button>
                      </li>
                    )
                  })}
                </ul>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNueva({ zona: sel.zona, lado: sel.lado || '', playerId: jugador || undefined })}>
                <Plus size={14} /> Registrar lesión en {nombreRegion(sel.zona, sel.lado).toLowerCase()}
              </button>
            </>
          ) : (
            <>
              <p className="cl__vacio"><MousePointerClick size={16} /> Elige una zona del cuerpo.</p>
              {frecuentes.length > 0 && (
                <div>
                  <span className="cl__sub">Zonas más repetidas</span>
                  <div className="cl__frec">
                    {frecuentes.map((z) => <button key={z.zona} type="button" className="chip" onClick={() => setSel({ zona: z.zona, lado: null })}>{z.zona} · {z.n}</button>)}
                  </div>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
