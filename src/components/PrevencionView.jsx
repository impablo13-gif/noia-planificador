import { useMemo, useState } from 'react'
import { ShieldPlus, Check } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getInjuries, updateInjury, updatePlayer, getPlayers, getOrganizacion } from '../db.js'
import { rutinaPreventiva, FASES_READAPTACION, faseReadaptacion } from '../futsalPro.js'
import { toISODate } from '../dateUtils.js'

// Prevención individual (rutina según su historial de lesiones, con un clic
// para marcarla hecha) y readaptación por fases con criterios de paso.
export default function PrevencionView() {
  const hoy = toISODate(new Date())
  const org = getOrganizacion()
  const [ver, setVer] = useState(0)
  const players = useMemo(() => getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo), [org.equipo, ver])
  const injuries = useMemo(() => getInjuries(), [ver])
  const conHistorial = players.map((p) => ({ p, zonas: [...new Set(injuries.filter((i) => i.playerId === p.id).map((i) => i.zona).filter(Boolean))] })).filter((x) => x.zonas.length)
  const enReadaptacion = injuries.filter((i) => i.estado === 'En recuperación' || (i.estado === 'De alta' && i.fechaAltaReal && (Date.now() - new Date(i.fechaAltaReal).getTime()) / 86400000 <= 30))
  const marcar = (p) => { updatePlayer(p.id, { prevencion: { ...(p.prevencion || {}), [hoy]: !p.prevencion?.[hoy] } }); setVer((v) => v + 1) }
  const criterio = (i, clave) => { updateInjury(i.id, { readaptacion: { ...(i.readaptacion || {}), [clave]: !i.readaptacion?.[clave] } }); setVer((v) => v + 1) }
  const semana = (p) => Object.entries(p.prevencion || {}).filter(([f, v]) => v && (Date.now() - new Date(f).getTime()) / 86400000 <= 7).length

  return (
    <div>
      <PageHeader icon={ShieldPlus} title="Prevención y readaptación" hint="Rutinas preventivas según el historial de cada jugador y readaptación por fases con criterios. Orientativo y opcional; ajústalo con tu criterio o el del fisio." />
      <section className="card">
        <h3 className="card-title">Prevención individual</h3>
        {conHistorial.length === 0 ? <p className="ops-empty">Cuando registres lesiones, aquí aparecerá una rutina preventiva para cada jugador según la zona.</p> : (
          <div className="prev-grid">
            {conHistorial.map(({ p, zonas }) => (
              <article key={p.id} className="prev-card">
                <div className="row spread"><strong>{p.nombre}</strong><span className="muted" style={{ fontSize: 12 }}>{zonas.join(', ')}</span></div>
                <ul>{rutinaPreventiva(zonas).map((e) => <li key={e}>{e}</li>)}</ul>
                <div className="row spread">
                  <button type="button" className={`btn btn-sm ${p.prevencion?.[hoy] ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => marcar(p)}>{p.prevencion?.[hoy] ? <><Check size={13} /> Hecha hoy</> : 'Marcar hecha hoy'}</button>
                  <span className="muted" style={{ fontSize: 12 }}>{semana(p)} en los últimos 7 días</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="card">
        <h3 className="card-title">Readaptación por fases</h3>
        {enReadaptacion.length === 0 ? <p className="ops-empty">Nadie en readaptación ahora mismo.</p> : enReadaptacion.map((i) => {
          const p = players.find((x) => x.id === i.playerId)
          const fase = faseReadaptacion(i.readaptacion)
          return (
            <article key={i.id} className="readap">
              <div className="row spread"><strong>{p?.nombre || 'Jugador'} · {i.zona}</strong><span className="pf-area">{FASES_READAPTACION[fase - 1].label}</span></div>
              <div className="readap__fases">
                {FASES_READAPTACION.map((f) => (
                  <div key={f.id} className={`readap__fase${f.id === fase ? ' is-actual' : f.id < fase ? ' is-hecha' : ''}`}>
                    <small><strong>{f.label}</strong></small>
                    {f.criterios.map((c) => <label key={c} className="ib-check"><input type="checkbox" checked={!!i.readaptacion?.[`${f.id}:${c}`]} onChange={() => criterio(i, `${f.id}:${c}`)} /> {c}</label>)}
                  </div>
                ))}
              </div>
            </article>
          )
        })}
      </section>
    </div>
  )
}
