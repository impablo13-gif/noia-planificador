import { useMemo, useState } from 'react'
import { Activity, ClipboardCheck, Trophy, HeartPulse, Target, MessageSquare, Lock, Trash2, Plus, Bandage } from 'lucide-react'
import {
  getPartidosNpa, getAsistencia, getInjuries, getAnalisisAtalaya, getOrganizacion, getPerfilActivo, disponibilidadDe, ROLES_SANITARIOS, rolLabel,
  ASISTENCIA_ESTADOS, esSanitario, addPlayerObjetivo, updatePlayerObjetivo, removePlayerObjetivo, addPlayerObservacion, removePlayerObservacion,
} from '../db.js'
import { computePlayerStats } from '../statsEngine.js'
import { playerBienestarHistory, wellnessScore } from '../bienestarStats.js'
import { resumenAsistencia, puedeVer, VISIBILIDADES, AREAS_SEGUIMIENTO, ESTADOS_OBJETIVO, minutosJugados } from '../playerProfile.js'
import { parseISODate } from '../dateUtils.js'
import { EstadoPill } from './DisponibilidadPanel.jsx'
import { DictadoBoton } from './IaComponents.jsx'
import { CamposResumen, definicionesDe } from './CamposPersonalizados.jsx'

function autorDe(item, org) {
  return org.staff.find((s) => s.id === item.autorStaffId)?.nombre || rolLabel(item.autorRol)
}

function fechaCorta(iso) {
  if (!iso) return ''
  const d = iso.length > 10 ? new Date(iso) : parseISODate(iso)
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
}

function Stat({ label, value, sub }) {
  return (
    <div className="pf-stat">
      <span className="pf-stat__value">{value}</span>
      <span className="pf-stat__label">{label}</span>
      {sub && <span className="pf-stat__sub">{sub}</span>}
    </div>
  )
}

// Una barra por respuesta de bienestar (1-5), la más reciente a la derecha.
function Sparkbars({ values }) {
  if (values.length === 0) return null
  return (
    <div className="pf-spark" aria-label="Evolución del bienestar">
      {values.map((v, i) => (
        <span key={i} title={v.toFixed(1)} style={{ height: `${Math.max(8, (v / 5) * 100)}%`, background: v <= 2.5 ? 'var(--danger-600)' : v < 3.5 ? 'var(--warn-600)' : 'var(--success-600)' }} />
      ))}
    </div>
  )
}

// Jugadas del jugador en los análisis de vídeo importados de Atalaya.
function VideoAtalaya({ playerId }) {
  const analisis = getAnalisisAtalaya().filter((a) => a.porJugador?.[playerId])
  if (analisis.length === 0) return null
  const suma = {}
  analisis.forEach((a) => Object.entries(a.porJugador[playerId]).forEach(([k, n]) => { suma[k] = (suma[k] || 0) + n }))
  const max = Math.max(1, ...Object.values(suma))
  return (
    <section className="pf-block">
      <div className="pf-block__title">Vídeo (Atalaya) <span className="muted">· {analisis.length} análisis: {analisis.slice(0, 3).map((a) => a.nombre).join(', ')}{analisis.length > 3 ? '…' : ''}</span></div>
      <div className="mini-bars">
        {Object.entries(suma).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => (
          <div key={k} className="mini-bars__row" style={{ gridTemplateColumns: '150px 1fr 32px' }}>
            <span>{k}</span>
            <span className="mini-bars__track"><span style={{ width: `${(n / max) * 100}%` }} /></span>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

// Resumen: lo que el cuerpo técnico sabe del jugador, venga del módulo que
// venga, sin duplicar datos (todo se calcula de las fuentes originales).
export function PlayerResumenPanel({ player, onGoTab }) {
  const perfil = getPerfilActivo()
  const sanitario = esSanitario(perfil)
  const data = useMemo(() => {
    const injuries = getInjuries()
    const npa = computePlayerStats(getPartidosNpa(), player.nombre)
    const asis = resumenAsistencia(getAsistencia(), player.id)
    const bienestar = playerBienestarHistory(player.id).map((e) => ({ fecha: e.fecha, score: wellnessScore(e) })).filter((e) => e.score != null)
    const lesiones = injuries.filter((i) => i.playerId === player.id).sort((a, b) => ((a.fechaLesion || '') < (b.fechaLesion || '') ? 1 : -1))
    return { disp: disponibilidadDe(player.id, injuries), npa, asis, bienestar, lesiones }
  }, [player])
  const { disp, npa, asis, bienestar, lesiones } = data
  const objetivos = (player.objetivos || []).filter((o) => o.estado === 'en_curso' || o.estado === 'revisar')
  const ultimo = bienestar[bienestar.length - 1]

  return (
    <div className="pf">
      <section className="pf-block">
        <div className="pf-block__title"><Activity size={15} /> Disponibilidad</div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <EstadoPill estado={disp.estado} />
          {disp.restriccion && <span>{disp.restriccion}</span>}
          {disp.origen === 'lesion' && <span className="muted">según Lesiones</span>}
        </div>
      </section>

      {definicionesDe('jugador').some((c) => c.visible) && (
        <section className="pf-block">
          <div className="pf-block__title">Datos del club</div>
          <CamposResumen entidad="jugador" valores={player.campos} />
        </section>
      )}

      <section className="pf-block">
        <div className="pf-block__title"><Trophy size={15} /> Competición <span className="muted">(partidos importados)</span></div>
        {npa.agg.partidos === 0 ? (
          <p className="ops-empty">Sin partidos importados de Quinteto / NPA Stats con este nombre.</p>
        ) : (
          <div className="pf-stats">
            <Stat label="Partidos" value={npa.agg.partidos} />
            <Stat label="Minutos" value={minutosJugados(npa.agg.seconds)} sub={`${Math.round(minutosJugados(npa.agg.seconds) / npa.agg.partidos)}' por partido`} />
            <Stat label="Goles" value={npa.agg.goles} />
            <Stat label="Asistencias" value={npa.agg.asistencias} />
            {player.posicion === 'Portero' ? <Stat label="Paradas" value={npa.agg.saves} /> : <Stat label="Tiros a puerta" value={npa.agg.shotsOn} />}
            <Stat label="Tarjetas" value={`${npa.agg.yellow}A · ${npa.agg.red}R`} />
          </div>
        )}
        {npa.perMatch.length > 0 && (
          <ul className="pf-matches">
            {npa.perMatch.slice(0, 5).map((m) => (
              <li key={m.matchId}>
                <span className="muted">{fechaCorta(m.date)}</span>
                <span>{m.rivalName}</span>
                <span className="muted">{m.teamGoals}-{m.rivalScore}</span>
                <span>{minutosJugados(m.seconds)}'{m.goals ? ` · ${m.goals} gol${m.goals > 1 ? 'es' : ''}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <VideoAtalaya playerId={player.id} />

      <div className="pf-two">
        <section className="pf-block">
          <div className="pf-block__title"><ClipboardCheck size={15} /> Asistencia</div>
          {asis.registradas === 0 ? (
            <p className="ops-empty">Sin sesiones registradas.</p>
          ) : (
            <>
              <div className="pf-stats">
                <Stat label="Presencia" value={asis.porcentaje == null ? '—' : `${asis.porcentaje}%`} sub={`${asis.presente} de ${asis.registradas - asis.otroEquipo}`} />
                <Stat label="Faltas" value={asis.faltas} />
              </div>
              <div className="pf-dots" aria-label="Últimas sesiones registradas">
                {asis.ultimas.slice().reverse().map((u) => {
                  const e = ASISTENCIA_ESTADOS.find((x) => x.id === u.estado)
                  return <span key={u.fecha} title={`${fechaCorta(u.fecha)} · ${e?.label || u.estado}`} style={{ background: e?.color || 'var(--gray-300)' }} />
                })}
              </div>
            </>
          )}
        </section>

        <section className="pf-block">
          <div className="pf-block__title"><HeartPulse size={15} /> Bienestar</div>
          {bienestar.length === 0 ? (
            <p className="ops-empty">Sin respuestas al cuestionario.</p>
          ) : (
            <>
              <div className="pf-stats">
                <Stat label="Última respuesta" value={`${ultimo.score.toFixed(1)}/5`} sub={fechaCorta(ultimo.fecha)} />
                <Stat label="Respuestas" value={bienestar.length} />
              </div>
              <Sparkbars values={bienestar.slice(-16).map((b) => b.score)} />
            </>
          )}
        </section>
      </div>

      {sanitario ? (
        <section className="pf-block">
          <div className="pf-block__title"><Bandage size={15} /> Historial de lesiones</div>
          {lesiones.length === 0 ? <p className="ops-empty">Sin lesiones registradas.</p> : (
            <ul className="pf-list">
              {lesiones.slice(0, 5).map((l) => (
                <li key={l.id}><strong>{[l.zona, l.tipo].filter(Boolean).join(' · ') || 'Lesión'}</strong> <span className="muted">{fechaCorta(l.fechaLesion)} · {l.estado}</span></li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <p className="ops-note"><Lock size={12} /> El historial clínico solo lo ve el área sanitaria.</p>
      )}

      <section className="pf-block">
        <div className="row spread">
          <div className="pf-block__title"><Target size={15} /> Objetivos en curso</div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onGoTab('seguimiento')}>Seguimiento</button>
        </div>
        {objetivos.length === 0 ? <p className="ops-empty">Ningún objetivo individual abierto.</p> : (
          <ul className="pf-list">
            {objetivos.slice(0, 4).map((o) => <li key={o.id}><span className="pf-area">{o.area}</span> {o.texto}</li>)}
          </ul>
        )}
      </section>
    </div>
  )
}

// Seguimiento: plan individual (objetivos con estado) y observaciones del
// cuerpo técnico, firmadas y con visibilidad, en una sola ficha compartida.
export function PlayerSeguimientoPanel({ player, onPlayerChange }) {
  const perfil = getPerfilActivo()
  const org = getOrganizacion()
  const [obj, setObj] = useState({ texto: '', area: 'Técnica', fechaLimite: '' })
  const [obs, setObs] = useState({ texto: '', area: 'General', visibilidad: 'cuerpo_tecnico' })
  const objetivos = player.objetivos || []
  const observaciones = (player.observaciones || []).filter((o) => puedeVer(o, perfil, ROLES_SANITARIOS))
  const ocultas = (player.observaciones || []).length - observaciones.length

  function apply(updated) {
    if (updated) onPlayerChange(updated)
  }

  return (
    <div className="pf">
      <section className="pf-block">
        <div className="pf-block__title"><Target size={15} /> Plan individual · objetivos</div>
        <div className="pf-form">
          <input type="text" value={obj.texto} onChange={(e) => setObj({ ...obj, texto: e.target.value })} placeholder="Ej. Perfilarse para recibir orientado hacia portería contraria" aria-label="Objetivo" />
          <select value={obj.area} onChange={(e) => setObj({ ...obj, area: e.target.value })} aria-label="Área">
            {AREAS_SEGUIMIENTO.map((a) => <option key={a}>{a}</option>)}
          </select>
          <input type="date" value={obj.fechaLimite} onChange={(e) => setObj({ ...obj, fechaLimite: e.target.value })} aria-label="Fecha de revisión" />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!obj.texto.trim()}
            onClick={() => { apply(addPlayerObjetivo(player.id, { ...obj, texto: obj.texto.trim() })); setObj({ ...obj, texto: '', fechaLimite: '' }) }}
          >
            <Plus size={14} /> Añadir
          </button>
        </div>
        {objetivos.length === 0 && <p className="ops-empty">Sin objetivos individuales todavía.</p>}
        <ul className="pf-goals">
          {objetivos.map((o) => (
            <li key={o.id} className={`pf-goal pf-goal--${o.estado}`}>
              <div style={{ minWidth: 0 }}>
                <div><span className="pf-area">{o.area}</span> {o.texto}</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {autorDe(o, org)} · {fechaCorta(o.creado)}{o.fechaLimite ? ` · revisar el ${fechaCorta(o.fechaLimite)}` : ''}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <select value={o.estado} onChange={(e) => apply(updatePlayerObjetivo(player.id, o.id, { estado: e.target.value }))} aria-label="Estado del objetivo">
                  {ESTADOS_OBJETIVO.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar objetivo" onClick={() => window.confirm('¿Borrar este objetivo?') && apply(removePlayerObjetivo(player.id, o.id))}>
                  <Trash2 size={13} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="pf-block">
        <div className="pf-block__title row spread"><span className="row" style={{ gap: 7 }}><MessageSquare size={15} /> Observaciones del cuerpo técnico</span><DictadoBoton onTexto={(t) => setObs((o) => ({ ...o, texto: `${o.texto ? `${o.texto} ` : ''}${t}` }))} /></div>
        <textarea rows={2} value={obs.texto} onChange={(e) => setObs({ ...obs, texto: e.target.value })} placeholder="Qué has visto, qué conviene trabajar, cómo responde…" aria-label="Observación" />
        <div className="pf-form" style={{ marginTop: 6 }}>
          <select value={obs.area} onChange={(e) => setObs({ ...obs, area: e.target.value })} aria-label="Área">
            {AREAS_SEGUIMIENTO.map((a) => <option key={a}>{a}</option>)}
          </select>
          <select value={obs.visibilidad} onChange={(e) => setObs({ ...obs, visibilidad: e.target.value })} aria-label="Quién puede verla">
            {VISIBILIDADES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!obs.texto.trim()}
            onClick={() => { apply(addPlayerObservacion(player.id, { ...obs, texto: obs.texto.trim() })); setObs({ ...obs, texto: '' }) }}
          >
            Publicar como {rolLabel(perfil.rol)}
          </button>
        </div>
        {ocultas > 0 && <p className="ops-note" style={{ marginTop: 8 }}><Lock size={12} /> {ocultas} observación{ocultas > 1 ? 'es' : ''} restringida{ocultas > 1 ? 's' : ''} para tu perfil.</p>}
        <ul className="pf-feed">
          {observaciones.map((o) => (
            <li key={o.id}>
              <div className="pf-feed__head">
                <strong>{autorDe(o, org)}</strong>
                <span className="pf-area">{o.area}</span>
                {o.visibilidad !== 'cuerpo_tecnico' && <span className="muted" style={{ fontSize: 12 }}><Lock size={11} /> {VISIBILIDADES.find((v) => v.id === o.visibilidad)?.label}</span>}
                <span className="muted" style={{ marginLeft: 'auto', fontSize: 12 }}>{fechaCorta(o.fecha)}</span>
                {(o.autorStaffId ? o.autorStaffId === perfil.staffId : o.autorRol === perfil.rol) && (
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar observación" onClick={() => window.confirm('¿Borrar esta observación?') && apply(removePlayerObservacion(player.id, o.id))}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
              <p>{o.texto}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
