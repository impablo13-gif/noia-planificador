import { useMemo, useState } from 'react'
import { Tablet, Timer, NotebookPen, ChevronLeft, ChevronRight, CheckCheck } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import { getPlayers, getAsistenciaForDate, setAsistenciaForDate, estadosParaKind, getMatches, getSesiones } from '../db.js'
import { rpeForDate, setPlayerRpe } from '../bienestarStats.js'
import { getEventsInRange } from '../eventsEngine.js'
import { toISODate, parseISODate, addDays } from '../dateUtils.js'
import { fechaLarga } from '../matchday.js'
import { abrirJugada } from './SesionesView.jsx'
import BanquilloPanel from './BanquilloPanel.jsx'
import { AdaptarHoy } from './SesionMinuto.jsx'
import CapturaRapidaBoton from './CapturaRapida.jsx'

const RAPIDOS = ['presente', 'falta', 'lesion_presente', 'lesion_ausente']

// Modo pista (tablet en el entreno o en el banquillo): pasar lista y anotar
// el RPE con botones grandes, ver la sesión del día y lanzar el cronómetro.
export default function PistaView({ onNavigate }) {
  const [fecha, setFecha] = useState(() => toISODate(new Date()))
  const [tick, setTick] = useState(0)
  const players = useMemo(() => getPlayers(), [])
  const partidoDia = getMatches().find((m) => m.date === fecha)
  const esPartido = !!partidoDia
  const [verBanquillo, setVerBanquillo] = useState(false)
  const kind = esPartido ? 'partido' : 'entreno'
  const estados = estadosParaKind(kind)
  const actual = getAsistenciaForDate(fecha)?.estados || {}
  const rpes = useMemo(() => Object.fromEntries(rpeForDate(fecha).entries.map((e) => [e.playerId, e.rpe])), [fecha, tick])
  const dia = getEventsInRange(parseISODate(fecha), parseISODate(fecha))[fecha]
  const entreno = dia?.trainings?.find((t) => !t.cancelled)
  const sesion = getSesiones().find((s) => s.fecha === fecha)
  const marcados = players.filter((p) => actual[p.id]).length
  const presentes = players.filter((p) => ['presente', 'lesion_presente'].includes(actual[p.id])).length

  function marcar(playerId, estado) {
    setAsistenciaForDate(fecha, { ...actual, [playerId]: actual[playerId] === estado ? undefined : estado })
    setTick((t) => t + 1)
  }

  function todosPresentes() {
    const next = { ...actual }
    players.forEach((p) => { if (!next[p.id]) next[p.id] = 'presente' })
    setAsistenciaForDate(fecha, next)
    setTick((t) => t + 1)
  }

  function rpe(playerId, valor) {
    setPlayerRpe(playerId, fecha, rpes[playerId] === valor ? null : valor)
    setTick((t) => t + 1)
  }

  return (
    <div className="pista">
      <PageHeader icon={Tablet} title="Modo pista" hint="Para la tablet en el entreno: lista, RPE y sesión del día con botones grandes.">
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setFecha(toISODate(addDays(parseISODate(fecha), -1)))} aria-label="Día anterior"><ChevronLeft size={18} /></button>
          <strong style={{ minWidth: 190, textAlign: 'center' }}>{fechaLarga(fecha).replace(/^./, (c) => c.toUpperCase())}</strong>
          <button type="button" className="btn btn-ghost btn-icon" onClick={() => setFecha(toISODate(addDays(parseISODate(fecha), 1)))} aria-label="Día siguiente"><ChevronRight size={18} /></button>
        </div>
        <CapturaRapidaBoton etiqueta="Apuntar" className="btn btn-secondary" />
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('cronometro')}><Timer size={16} /> Cronómetro</button>
      </PageHeader>

      {esPartido && (
        <div style={{ marginBottom: 12 }}>
          <button type="button" className={`btn ${verBanquillo ? 'btn-secondary' : 'btn-ghost'} btn-sm`} onClick={() => setVerBanquillo((v) => !v)}>{verBanquillo ? 'Ocultar banquillo' : 'Banquillo: faltas, tiempo muerto y notas (opcional)'}</button>
          {verBanquillo && <BanquilloPanel key={partidoDia.id} matchId={partidoDia.id} />}
        </div>
      )}

      <div className="pista-top">
        <div className="pista-dia">
          <span className="pf-area">{esPartido ? 'Partido' : entreno ? `Entreno ${entreno.time || ''}` : 'Sin entreno en el calendario'}</span>
          {sesion ? (
            <>
              <strong>{sesion.titulo || sesion.objetivo || 'Sesión'}</strong>
              {presentes > 0 && <AdaptarHoy sesion={sesion} presentes={presentes} porteros={players.filter((p) => p.posicion === 'Portero' && ['presente', 'lesion_presente'].includes(actual[p.id])).length} />}
              {(sesion.bloques || []).length > 0 && <ol>{sesion.bloques.map((b) => <li key={b.id}>{b.nombre}{b.minutos ? ` · ${b.minutos}'` : ''}{b.accionId && <button type="button" className="tag-soft tag-link" style={{ marginLeft: 6 }} onClick={() => abrirJugada(b.accionId, onNavigate)}>▶ ver jugada</button>}</li>)}</ol>}
            </>
          ) : entreno?.sessionText ? (
            <p className="pista-texto">{entreno.sessionText}</p>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('sesiones')}><NotebookPen size={14} /> Sin sesión registrada para hoy</button>
          )}
        </div>
        <div className="pista-count">
          <span className="kpi__value">{presentes}</span>
          <span className="muted">presentes · {marcados}/{players.length} marcados</span>
          <button type="button" className="btn btn-primary" onClick={todosPresentes} disabled={marcados === players.length}><CheckCheck size={16} /> Resto presentes</button>
        </div>
      </div>

      <div className="pista-grid">
        {players.map((p) => (
          <div key={p.id} className={`pista-player${actual[p.id] ? ` is-${actual[p.id]}` : ''}`}>
            <div className="pista-player__head">
              <PlayerAvatar fileId={p.fotoFileId} size="sm" />
              <strong>{p.dorsal !== '' && p.dorsal != null ? `${p.dorsal} · ` : ''}{p.nombre}</strong>
            </div>
            <div className="pista-estados">
              {estados.filter((e) => RAPIDOS.includes(e.id) || actual[p.id] === e.id).map((e) => (
                <button key={e.id} type="button" className={`pista-btn${actual[p.id] === e.id ? ' is-on' : ''}`} style={actual[p.id] === e.id ? { background: e.color, color: '#fff' } : undefined} onClick={() => marcar(p.id, e.id)}>
                  {e.label}
                </button>
              ))}
              <select value={RAPIDOS.includes(actual[p.id]) ? '' : actual[p.id] || ''} onChange={(ev) => ev.target.value && marcar(p.id, ev.target.value)} aria-label={`Otro estado de ${p.nombre}`} className="pista-otro">
                <option value="">Otro…</option>
                {estados.filter((e) => !RAPIDOS.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
              </select>
            </div>
            <div className="pista-rpe" aria-label={`RPE de ${p.nombre}`}>
              <span className="muted">RPE</span>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                <button key={v} type="button" className={`rpe-btn${rpes[p.id] === v ? ' is-on' : ''}`} style={{ '--h': `${120 - v * 12}` }} onClick={() => rpe(p.id, v)}>{v}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
