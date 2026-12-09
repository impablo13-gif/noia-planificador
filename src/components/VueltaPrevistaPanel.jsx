import { useMemo } from 'react'
import { CalendarCheck2, House, Plane, TriangleAlert, Clock3, ShieldHalf } from 'lucide-react'
import PlayerAvatar from './PlayerAvatar.jsx'
import { vueltaPrevista } from '../ideasRoles.js'
import { citasProximas } from '../ayudasUsuario.js'
import { fechaLarga } from '../matchday.js'

// Anillo de progreso (días transcurridos de la baja) con los días que faltan
// en el centro. Sin fecha de inicio solo muestra los días que faltan.
function Anillo({ progreso, dias, retrasada }) {
  const r = 30
  const c = 2 * Math.PI * r
  const color = retrasada ? 'var(--warn-600)' : 'var(--success-600)'
  return (
    <div className="vp-anillo" role="img" aria-label={retrasada ? 'Alta estimada vencida' : `Faltan ${dias} días para el alta estimada`}>
      <svg viewBox="0 0 76 76" width="76" height="76">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--gray-200)" strokeWidth="7" />
        {progreso != null && <circle cx="38" cy="38" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - progreso)} transform="rotate(-90 38 38)" />}
      </svg>
      <div className="vp-anillo__txt">
        <strong>{retrasada ? '!' : dias}</strong>
        <span>{retrasada ? 'vencida' : dias === 1 ? 'día' : 'días'}</span>
      </div>
    </div>
  )
}

// Vuelta prevista: para cada baja con alta estimada, el partido en el que se
// espera que pueda volver (con el escudo del rival), los días que faltan y los
// partidos que se pierde. Solo orienta: la decisión es del fisio y del médico.
export default function VueltaPrevistaPanel({ injuries, players, matches, opponents, hoy }) {
  const { filas, sinFecha, resumen } = useMemo(() => vueltaPrevista({ injuries, players, matches, opponents, hoy }), [injuries, players, matches, opponents, hoy])
  const citas = useMemo(() => citasProximas({ injuries, players, hoy, dias: 14 }), [injuries, players, hoy])
  if (!filas.length && !sinFecha.length && !citas.length) return null
  const prox = resumen.proxima
  return (
    <section className="vp" aria-label="Vuelta prevista">
      <div className="vp__kpis">
        <div className="vp-kpi"><strong>{resumen.bajas}</strong><span>{resumen.bajas === 1 ? 'baja en curso' : 'bajas en curso'}</span></div>
        <div className="vp-kpi"><strong>{prox ? (prox.retrasada ? 'revisar' : `${prox.diasRestantes} d`) : '—'}</strong><span>{prox ? `próxima alta · ${prox.player.nombre}` : 'sin altas estimadas'}</span></div>
        <div className="vp-kpi"><strong>{resumen.partidosPerdidos}</strong><span>partidos que se pierden en total</span></div>
      </div>

      {citas.length > 0 && (
        <div className="vp-citas" aria-label="Próximas citas">
          <strong>Próximas citas</strong>
          {citas.map((c) => (
            <span key={c.id} className="vp-chip"><Clock3 size={12} /> {c.player.nombre} · {c.texto || 'cita'} · {c.falta === 0 ? 'hoy' : c.falta === 1 ? 'mañana' : `${c.fecha.slice(8, 10)}/${c.fecha.slice(5, 7)}`}{c.hora ? ` ${c.hora}` : ''}</span>
          ))}
        </div>
      )}

      <div className="vp__grid">
        {filas.map((f) => (
          <article key={f.injury.id} className={`vp-card${f.retrasada ? ' is-retrasada' : ''}`}>
            <header className="vp-card__head">
              <PlayerAvatar fileId={f.player.fotoFileId} size="card" />
              <div style={{ minWidth: 0, flex: 1 }}>
                <h4>{f.player.nombre}</h4>
                <p>{[f.injury.zona, f.injury.tipo].filter(Boolean).join(' · ')}</p>
              </div>
              <Anillo progreso={f.progreso} dias={f.diasRestantes} retrasada={f.retrasada} />
            </header>

            <div className="vp-vuelta">
              {f.vuelta ? (
                <>
                  {f.rival?.shieldFileId
                    ? <PlayerAvatar fileId={f.rival.shieldFileId} size="shield" />
                    : <div className="vp-escudo" aria-hidden="true"><ShieldHalf size={26} /></div>}
                  <div className="vp-vuelta__txt">
                    <span className="vp-vuelta__label"><CalendarCheck2 size={13} /> Vuelta prevista</span>
                    <strong>{f.rival?.name || 'Rival por confirmar'}</strong>
                    <span className="vp-vuelta__meta">
                      {f.vuelta.isHome === true ? <><House size={12} style={{ verticalAlign: -2 }} /> En casa · </> : f.vuelta.isHome === false ? <><Plane size={12} style={{ verticalAlign: -2 }} /> Fuera · </> : null}
                      {fechaLarga(f.vuelta.date)}{f.vuelta.jornada ? ` · J${f.vuelta.jornada}` : ''}
                    </span>
                  </div>
                </>
              ) : (
                <div className="vp-vuelta__txt"><span className="vp-vuelta__label"><CalendarCheck2 size={13} /> Vuelta prevista</span><strong>Sin partido en el calendario a partir del alta</strong></div>
              )}
            </div>

            <footer className="vp-card__foot">
              {f.retrasada
                ? <span className="vp-chip vp-chip--warn"><TriangleAlert size={12} /> Alta estimada vencida ({fechaLarga(f.alta)}): conviene revisar la fecha</span>
                : <span className="vp-chip"><Clock3 size={12} /> Alta estimada: {fechaLarga(f.alta)}</span>}
              <span className={`vp-chip${f.partidosPerdidos ? ' vp-chip--out' : ' vp-chip--ok'}`}>{f.partidosPerdidos ? `Se pierde ${f.partidosPerdidos} partido${f.partidosPerdidos === 1 ? '' : 's'}` : 'No se pierde ninguno'}</span>
            </footer>
          </article>
        ))}
      </div>

      {sinFecha.length > 0 && (
        <p className="vp__sin muted">
          Sin alta estimada: {sinFecha.map((x) => x.player.nombre).join(', ')}. Al poner la fecha en la lesión, aquí aparece su partido de vuelta.
        </p>
      )}
      <p className="muted vp__nota">Orientativo: el partido de vuelta es el primero desde el alta estimada. Ajústalo con el criterio del fisio o del médico.</p>
    </section>
  )
}
