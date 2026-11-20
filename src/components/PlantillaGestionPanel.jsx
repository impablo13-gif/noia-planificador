import { useMemo, useState } from 'react'
import { LayoutGrid, FileWarning, CalendarRange } from 'lucide-react'
import { getInjuries, disponibilidadDe, getOrganizacion, updateOrganizacion } from '../db.js'
import { profundidad, avisosDocumentos, proximaTemporada, MINIMOS_PUESTO_POR_DEFECTO } from '../plantillaGestion.js'
import { toISODate } from '../dateUtils.js'

function fechaCorta(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' })
}

// Tablero de gestión de la plantilla (arriba de Plantilla): profundidad por
// puestos, documentación y próxima temporada por edad.
export default function PlantillaGestionPanel({ players, onOpenPlayer }) {
  const hoy = toISODate(new Date())
  const [org, setOrg] = useState(getOrganizacion)
  const minimos = { ...MINIMOS_PUESTO_POR_DEFECTO, ...(org.minimosPuesto || {}) }
  const disp = useMemo(() => {
    const inj = getInjuries()
    return Object.fromEntries(players.map((p) => [p.id, disponibilidadDe(p.id, inj).estado]))
  }, [players])
  const prof = profundidad(players, disp, minimos)
  const docs = avisosDocumentos(players, hoy)
  const y = Number(hoy.slice(0, 4)) + (Number(hoy.slice(5, 7)) >= 7 ? 1 : 0)
  const proxima = proximaTemporada(players, org.anioMinimoProxima, `${y}-07-01`)
  const salen = proxima.filter((x) => x.sale)
  const sinFecha = players.filter((p) => !p.fechaNacimiento).length

  function setOrgPatch(patch) {
    setOrg(updateOrganizacion(patch))
  }

  if (players.length === 0) return null

  return (
    <div className="gestion-grid">
      <section className="ops-card">
        <div className="ops-card__head">
          <div className="ops-card__title"><LayoutGrid size={16} /> Profundidad por puestos</div>
          <span className="ops-card__meta">disponibles / mínimo</span>
        </div>
        <div className="depth">
          {prof.map((p) => (
            <div key={p.puesto} className={`depth-col${p.faltan ? ' is-short' : ''}`}>
              <div className="depth-col__dots">
                {p.jugadores.map((j) => (
                  <button key={j.id} type="button" className={`depth-dot depth-dot--${disp[j.id]}`} title={`${j.nombre} · ${disp[j.id]}`} onClick={() => onOpenPlayer?.(j)}>
                    {j.dorsal !== '' && j.dorsal != null ? j.dorsal : j.nombre.slice(0, 2)}
                  </button>
                ))}
                {Array.from({ length: p.faltan }).map((_, i) => <span key={`h${i}`} className="depth-dot depth-dot--hueco" title="Hueco hasta el mínimo">+</span>)}
              </div>
              <strong>{p.puesto}</strong>
              <span className={p.faltan ? 'low-text' : 'muted'}>
                {p.disponibles}/
                <input
                  className="depth-min"
                  type="number"
                  min={0}
                  value={minimos[p.puesto]}
                  onChange={(e) => setOrgPatch({ minimosPuesto: { ...minimos, [p.puesto]: Number(e.target.value) } })}
                  aria-label={`Mínimo de ${p.puesto}`}
                />
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="ops-card">
        <div className="ops-card__head">
          <div className="ops-card__title"><FileWarning size={16} /> Documentación</div>
          <span className="ops-card__meta">{docs.length ? `${docs.length} avisos` : 'en regla'}</span>
        </div>
        {docs.length === 0 ? (
          <p className="ops-empty">Nada caducado ni a punto de caducar. Las fechas se ponen en la ficha del jugador → Ficha de club.</p>
        ) : (
          <ul className="doc-list">
            {docs.slice(0, 7).map((d, i) => (
              <li key={i} className={`doc-item doc-item--${d.estado}`}>
                <button type="button" className="link-btn" onClick={() => onOpenPlayer?.(players.find((p) => p.id === d.playerId))}>{d.nombre}</button>
                <span>{d.documento}</span>
                <span className="doc-item__when">{d.estado === 'falta' ? 'sin marcar' : d.estado === 'caducado' ? `caducó ${fechaCorta(d.fecha)}` : `caduca en ${d.dias} días`}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ops-card">
        <div className="ops-card__head">
          <div className="ops-card__title"><CalendarRange size={16} /> Temporada {y}-{String(y + 1).slice(2)}</div>
          <label className="ops-card__meta">Nacidos desde
            <input className="depth-min" style={{ width: 64 }} type="number" min={1990} max={2030} value={org.anioMinimoProxima || ''} placeholder="año" onChange={(e) => setOrgPatch({ anioMinimoProxima: e.target.value ? Number(e.target.value) : '' })} aria-label="Año de nacimiento mínimo de la categoría la próxima temporada" />
          </label>
        </div>
        {proxima.length === 0 ? (
          <p className="ops-empty">Añade las fechas de nacimiento para planificar la próxima temporada.</p>
        ) : (
          <>
            <div className="years">
              {[...new Set(proxima.map((x) => x.anio))].map((anio) => {
                const grupo = proxima.filter((x) => x.anio === anio)
                return (
                  <div key={anio} className={`year-col${grupo[0].sale ? ' is-out' : ''}`}>
                    <span className="year-col__n">{grupo.length}</span>
                    <span className="year-col__bar" style={{ height: `${grupo.length * 14}px` }} />
                    <span className="year-col__label">{anio}</span>
                  </div>
                )
              })}
            </div>
            <p className="section-hint" style={{ marginTop: 8 }}>
              {org.anioMinimoProxima
                ? salen.length ? `Salen de la categoría: ${salen.map((x) => x.player.nombre).join(', ')}.` : 'Nadie sale de la categoría por edad.'
                : 'Indica el año de nacimiento más antiguo admitido la próxima temporada para ver quién sale de la categoría.'}
              {sinFecha > 0 ? ` ${sinFecha} sin fecha de nacimiento.` : ''}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
