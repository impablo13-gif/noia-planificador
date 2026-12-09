import { useMemo, useState } from 'react'
import { Plus, Pencil, MousePointerClick } from 'lucide-react'
import PlayerAvatar from './PlayerAvatar.jsx'
import { estadoRegion, lesionesDeRegion, zonasFrecuentes } from '../cuerpoLesiones.js'
import { diasEntre } from '../ideasRoles.js'
import { FRENTE, ESPALDA, RELLENO, DETALLE_FRENTE, DETALLE_ESPALDA } from '../cuerpoGeometria.js'
import './CuerpoLesiones.css'

function Forma({ f, ...rest }) {
  return <path d={f.d} transform={f.m ? 'matrix(-1 0 0 1 200 0)' : undefined} {...rest} />
}

const BADGE = { Activa: 'badge-danger', 'En recuperación': 'badge-gold', 'De alta': 'badge-success' }
export const nombreRegion = (zona, lado) => `${zona}${lado ? ` ${lado.toLowerCase()}` : ''}`

// Coordenadas del clic dentro del dibujo (para colocar la marca donde se pulsó).
function puntoDelClic(ev) {
  const svg = ev.currentTarget.ownerSVGElement
  const m = svg?.getScreenCTM()
  if (!m || ev.clientX == null || (ev.detail === 0 && !ev.clientX)) return null
  const p = svg.createSVGPoint()
  p.x = ev.clientX; p.y = ev.clientY
  const q = p.matrixTransform(m.inverse())
  return { x: Math.round(q.x), y: Math.round(q.y) }
}

// `vista`: 'F' frente, 'E' espalda. `punto`: marca de la lesión que se está
// registrando; `injuries` también pinta las marcas de las lesiones guardadas.
export function Figura({ titulo, vista, regiones, injuries, sel, punto, soloActuales, onPick, onHover }) {
  const detalle = vista === 'E' ? DETALLE_ESPALDA : DETALLE_FRENTE
  const marcas = injuries.filter((i) => i.punto?.v === vista && (!soloActuales || i.estado !== 'De alta'))
  return (
    <figure className="cl-fig">
      <svg viewBox="0 0 200 424" role="group" aria-label={`Cuerpo, vista ${titulo.toLowerCase()}`}>
        <defs>
          <linearGradient id="cl-vol" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#0f172a" stopOpacity=".34" />
            <stop offset=".32" stopColor="#0f172a" stopOpacity="0" />
            <stop offset=".62" stopColor="#fff" stopOpacity=".1" />
            <stop offset="1" stopColor="#0f172a" stopOpacity=".34" />
          </linearGradient>
        </defs>
        <g className="cl-relleno">{RELLENO.map((f, i) => <Forma key={i} f={f} />)}</g>
        {regiones.map((g, i) => {
          const e = estadoRegion(injuries, g.zona, g.lado, { soloActuales })
          const elegida = sel && sel.zona === g.zona && (!sel.lado || sel.lado === g.lado)
          const det = [e.activas && `${e.activas} activa${e.activas > 1 ? 's' : ''}`, e.recuperacion && `${e.recuperacion} en recuperación`, !soloActuales && e.altas && `${e.altas} con alta`].filter(Boolean).join(', ')
          const txt = `${nombreRegion(g.zona, g.lado)}${det ? ` · ${det}` : ''}`
          const elegir = (ev, conPunto) => onPick(g.zona, g.lado, { v: vista, ...((conPunto && puntoDelClic(ev)) || { x: g.c[0], y: g.c[1] }) })
          return (
            <g key={i} role="button" tabIndex={0} aria-label={txt} aria-pressed={!!elegida}
              className={`cl-reg is-${e.estado}${elegida ? ' is-sel' : ''}`}
              onClick={(ev) => elegir(ev, true)}
              onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); elegir(ev, false) } }}
              onMouseEnter={() => onHover(txt)} onMouseLeave={() => onHover('')} onFocus={() => onHover(txt)} onBlur={() => onHover('')}>
              <Forma f={g} className="cl-reg__color" />
              <Forma f={g} className="cl-reg__vol" fill="url(#cl-vol)" />
            </g>
          )
        })}
        <g className="cl-detalle" aria-hidden="true">{detalle.map((f, i) => <Forma key={i} f={f} />)}</g>
        {marcas.map((i) => (
          <g key={i.id} className={`cl-punto is-${i.estado === 'Activa' ? 'activa' : i.estado === 'En recuperación' ? 'recuperacion' : 'alta'}`}>
            <title>{i.nombre || `${i.zona}${i.tipo ? ` · ${i.tipo}` : ''}`}</title>
            <circle cx={i.punto.x} cy={i.punto.y} r="4.5" />
          </g>
        ))}
        {punto?.v === vista && (
          <g className="cl-punto cl-punto--sel" aria-hidden="true">
            <circle className="cl-punto__onda" cx={punto.x} cy={punto.y} r="6" />
            <circle cx={punto.x} cy={punto.y} r="4.5" />
          </g>
        )}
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
  const pick = (zona, lado, punto) => setSel((s) => (s && s.zona === zona && s.lado === lado ? null : { zona, lado, punto }))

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
          <Figura titulo="Frente" vista="F" regiones={FRENTE} injuries={visibles} sel={sel} punto={sel?.punto} soloActuales={soloActuales} onPick={pick} onHover={setHover} />
          <Figura titulo="Espalda" vista="E" regiones={ESPALDA} injuries={visibles} sel={sel} punto={sel?.punto} soloActuales={soloActuales} onPick={pick} onHover={setHover} />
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
                          <span className="muted"> · {i.nombre || i.tipo}{i.lado ? ` · ${i.lado.toLowerCase()}` : ''}</span>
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
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNueva({ zona: sel.zona, lado: sel.lado || '', punto: sel.punto, playerId: jugador || undefined })}>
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
