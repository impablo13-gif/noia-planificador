import { useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowUpRight, ArrowDownLeft, AlertTriangle, Plus, Trash2, UserPlus, X, Save, ChevronLeft, ChevronRight } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import {
  getPlayers, getAsistencia, getMatches, getJugadoresExternos, saveJugadorExterno, removeJugadorExterno, getMovimientosManuales, addMovimiento,
  removeMovimiento, inicioTemporada, PUESTOS,
} from '../db.js'
import { listaMovimientos, contadores, cargaSemanalJugadores, EQUIPOS_CLUB_POR_DEFECTO } from '../movimientos.js'
import { toISODate } from '../dateUtils.js'
import { fechaCorta } from '../asistentesEngine.js'

function masDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

const FORM_VACIO = { sentido: 'sale', playerId: '', externoId: '', equipo: 'primer', actividad: 'entreno', fecha: '', nota: '' }

// Movimientos puntuales entre equipos del club: quién de los nuestros se va a
// entrenar o jugar con otro equipo, quién viene de otro equipo, y la carga
// real de la semana sumando ambos lados.
export default function MovimientosView({ org }) {
  const hoy = toISODate(new Date())
  const equiposClub = org.equiposClub?.length ? org.equiposClub : EQUIPOS_CLUB_POR_DEFECTO
  const nombreEquipo = (id) => equiposClub.find((e) => e.id === id)?.nombre || id
  const players = useMemo(() => getPlayers(), [])
  const [externos, setExternos] = useState(getJugadoresExternos)
  const [manuales, setManuales] = useState(getMovimientosManuales)
  const [form, setForm] = useState(null)
  const [nuevoExt, setNuevoExt] = useState(null)
  const [semana, setSemana] = useState(hoy)

  const matches = useMemo(() => getMatches(), [])
  const asistencia = useMemo(() => getAsistencia(), [])
  const movs = useMemo(() => listaMovimientos({ asistencia, manuales, matches, desde: inicioTemporada() }), [asistencia, manuales, matches])
  const { salidas, entradas } = useMemo(() => contadores(movs), [movs])
  const carga = useMemo(
    () => cargaSemanalJugadores({ asistencia, movs, fechasPartidoPropias: matches.map((m) => m.date), playerIds: players.map((p) => p.id), diaISO: semana, maxSesiones: Number(org.maxSesionesSemana ?? 5) }),
    [asistencia, movs, matches, players, semana, org.maxSesionesSemana],
  )
  const conActividad = carga.filter((c) => c.total > 0).sort((a, b) => b.total - a.total)
  const maxTotal = Math.max(1, ...conActividad.map((c) => c.total))
  const alertas = carga.filter((c) => c.alerta)
  const totalSalidas = movs.filter((m) => m.sentido === 'sale').length
  const totalEntradas = movs.filter((m) => m.sentido === 'entra').length
  const porEquipo = equiposClub.map((e) => ({ ...e, sale: movs.filter((m) => m.sentido === 'sale' && m.equipo === e.id).length, entra: movs.filter((m) => m.sentido === 'entra' && (m.equipo === e.id || externos.find((x) => x.id === m.externoId)?.equipo === e.id)).length }))
  const maxEquipo = Math.max(1, ...porEquipo.map((e) => e.sale + e.entra))
  const nombre = (m) => (m.playerId ? players.find((p) => p.id === m.playerId)?.nombre : externos.find((x) => x.id === m.externoId)?.nombre) || '—'
  const lunes = (() => {
    const [y, m, d] = semana.split('-').map(Number)
    const t = new Date(Date.UTC(y, m - 1, d))
    t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7))
    return t.toISOString().slice(0, 10)
  })()
  const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`

  function guardarMovimiento() {
    if (!form.fecha || (form.sentido === 'sale' ? !form.playerId : !form.externoId)) return
    const { playerId, externoId, ...rest } = form
    setManuales(addMovimiento(form.sentido === 'sale' ? { ...rest, playerId } : { ...rest, externoId, equipo: externos.find((x) => x.id === externoId)?.equipo || rest.equipo }))
    setForm(null)
  }

  function guardarExterno() {
    if (!nuevoExt.nombre.trim()) return
    const next = saveJugadorExterno({ ...nuevoExt, nombre: nuevoExt.nombre.trim() })
    setExternos(next)
    if (form) setForm({ ...form, externoId: next[next.length - 1].id })
    setNuevoExt(null)
  }

  return (
    <div>
      <PageHeader icon={ArrowLeftRight} title="Movimientos entre equipos" hint="Jugadores tuyos que entrenan o juegan con otros equipos del club, y jugadores de otros equipos que vienen contigo. Las salidas marcadas en Asistencia ya cuentan solas.">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setForm({ ...FORM_VACIO, fecha: hoy })}><Plus size={14} /> Registrar movimiento</button>
      </PageHeader>

      <section className="kpi-row" aria-label="Resumen de la temporada">
        <div className="kpi"><span className="kpi__label"><ArrowUpRight size={14} /> Salidas esta temporada</span><span className="kpi__value">{totalSalidas}</span><span className="kpi__sub">{pl(Object.keys(salidas).length, 'jugador tuyo', 'jugadores tuyos')} con otro equipo</span></div>
        <div className="kpi"><span className="kpi__label"><ArrowDownLeft size={14} /> Entradas esta temporada</span><span className="kpi__value">{totalEntradas}</span><span className="kpi__sub">{pl(Object.keys(entradas).length, 'jugador', 'jugadores')} de otros equipos</span></div>
        <div className={`kpi${alertas.length ? ' kpi--warn' : ''}`}><span className="kpi__label"><AlertTriangle size={14} /> Avisos de carga</span><span className="kpi__value">{alertas.length}</span><span className="kpi__sub">en la semana mostrada</span></div>
        <div className="kpi"><span className="kpi__label">Jugadores de fuera</span><span className="kpi__value">{externos.length}</span><span className="kpi__sub">con ficha ligera</span></div>
      </section>

      {form && (
        <section className="card sesion-editor" style={{ marginTop: 16 }}>
          <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>Nuevo movimiento</h3><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setForm(null)} aria-label="Cerrar"><X size={14} /></button></div>
          <div className="segmented" style={{ margin: '10px 0' }}>
            <button type="button" className={form.sentido === 'sale' ? 'is-active' : ''} onClick={() => setForm({ ...form, sentido: 'sale' })}><ArrowUpRight size={13} /> Sale uno mío</button>
            <button type="button" className={form.sentido === 'entra' ? 'is-active' : ''} onClick={() => setForm({ ...form, sentido: 'entra' })}><ArrowDownLeft size={13} /> Viene uno de fuera</button>
          </div>
          <div className="grid cols-3">
            {form.sentido === 'sale' ? (
              <div className="field"><label className="field__label">Jugador</label>
                <select value={form.playerId} onChange={(e) => setForm({ ...form, playerId: e.target.value })}><option value="">Elige…</option>{players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
              </div>
            ) : (
              <div className="field"><label className="field__label">Jugador de fuera</label>
                <div className="row" style={{ gap: 6 }}>
                  <select value={form.externoId} onChange={(e) => setForm({ ...form, externoId: e.target.value })} style={{ flex: 1 }}><option value="">Elige…</option>{externos.map((x) => <option key={x.id} value={x.id}>{x.nombre} · {nombreEquipo(x.equipo)}</option>)}</select>
                  <button type="button" className="btn btn-secondary btn-sm btn-icon" onClick={() => setNuevoExt({ nombre: '', equipo: 'juvb', posicion: '', dorsal: '' })} aria-label="Nuevo jugador de fuera"><UserPlus size={14} /></button>
                </div>
              </div>
            )}
            {form.sentido === 'sale' && (
              <div className="field"><label className="field__label">Con qué equipo</label>
                <select value={form.equipo} onChange={(e) => setForm({ ...form, equipo: e.target.value })}>{equiposClub.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select>
              </div>
            )}
            <div className="field"><label className="field__label">Para</label>
              <div className="chip-group">{['entreno', 'partido'].map((a) => <button key={a} type="button" className={`chip${form.actividad === a ? ' is-active' : ''}`} onClick={() => setForm({ ...form, actividad: a })}>{a === 'entreno' ? 'Entrenar' : 'Jugar partido'}</button>)}</div>
            </div>
            <div className="field"><label className="field__label">Fecha</label><input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Nota</label><input type="text" value={form.nota} onChange={(e) => setForm({ ...form, nota: e.target.value })} placeholder="Ej. jugó 12 minutos; vuelve con molestias" /></div>
          </div>
          <p className="section-hint">Si ese día ya marcaste en Asistencia «1º Equipo», «Filial» o «Juvenil B», no hace falta registrarlo: ya cuenta. Úsalo para lo que Asistencia no recoge (un partido del domingo con el primer equipo, uno del Juvenil B que viene a entrenar…).</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-primary btn-sm" onClick={guardarMovimiento}><Save size={14} /> Guardar</button></div>
        </section>
      )}

      {nuevoExt && (
        <section className="card" style={{ marginTop: 12 }}>
          <h3 className="card-title">Jugador de otro equipo</h3>
          <div className="grid cols-3">
            <div className="field"><label className="field__label">Nombre</label><input value={nuevoExt.nombre} onChange={(e) => setNuevoExt({ ...nuevoExt, nombre: e.target.value })} /></div>
            <div className="field"><label className="field__label">Equipo</label><select value={nuevoExt.equipo} onChange={(e) => setNuevoExt({ ...nuevoExt, equipo: e.target.value })}>{equiposClub.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></div>
            <div className="field"><label className="field__label">Puesto</label><select value={nuevoExt.posicion} onChange={(e) => setNuevoExt({ ...nuevoExt, posicion: e.target.value })}><option value="">—</option>{PUESTOS.map((p) => <option key={p}>{p}</option>)}</select></div>
          </div>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNuevoExt(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={guardarExterno} disabled={!nuevoExt.nombre.trim()}>Añadir</button>
          </div>
        </section>
      )}

      <div className="mov-grid">
        <section className="card" style={{ marginTop: 0 }}>
          <div className="row spread">
            <h3 className="card-title" style={{ margin: 0 }}>Carga de la semana · ambos equipos</h3>
            <div className="row" style={{ gap: 4 }}>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setSemana(masDias(semana, -7))} aria-label="Semana anterior"><ChevronLeft size={15} /></button>
              <span className="muted" style={{ fontSize: 12.5 }}>semana del {fechaCorta(lunes)}</span>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setSemana(masDias(semana, 7))} aria-label="Semana siguiente"><ChevronRight size={15} /></button>
            </div>
          </div>
          <div className="legend" style={{ marginTop: 10 }}>
            <span><i style={{ background: 'var(--accent-600)' }} />Sesiones con nosotros</span>
            <span><i style={{ background: 'var(--accent-900)' }} />Partidos con nosotros</span>
            <span><i style={{ background: '#f59e0b' }} />Sesiones con otro equipo</span>
            <span><i style={{ background: '#b45309' }} />Partidos con otro equipo</span>
          </div>
          {conActividad.length === 0 && <p className="ops-empty">Sin asistencia ni movimientos registrados esa semana.</p>}
          <div className="load-rows">
            {conActividad.map((c) => {
              const p = players.find((x) => x.id === c.playerId)
              const seg = [['var(--accent-600)', c.sesionesPropias], ['var(--accent-900)', c.partidosPropios], ['#f59e0b', c.sesionesFuera], ['#b45309', c.partidosFuera]]
              return (
                <div key={c.playerId} className={`load-row${c.alerta ? ' is-alert' : ''}`}>
                  <span className="load-row__name">{p?.nombre}</span>
                  <span className="load-row__bar" style={{ width: `${(c.total / maxTotal) * 100}%` }}>
                    {seg.map(([col, n], i) => n > 0 && <span key={i} style={{ flexGrow: n, background: col }} title={String(n)} />)}
                  </span>
                  <span className="load-row__n">{c.total}</span>
                  {c.alerta && (
                    <span className="load-row__flags">
                      {c.dosPartidosFinde && <span className="flag">2 partidos en el finde</span>}
                      {!c.dosPartidosFinde && c.partidosConsecutivos && <span className="flag">partidos en días seguidos</span>}
                      {c.excesoSesiones && <span className="flag">más de {org.maxSesionesSemana ?? 5} sesiones</span>}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Flujo por equipo (temporada)</h3>
          <div className="flow">
            {porEquipo.map((e) => (
              <div key={e.id} className="flow-row">
                <span className="flow-row__name">{e.nombre} <span className="muted">· {e.relacion === 'superior' ? 'superior' : 'inferior'}</span></span>
                <div className="flow-row__bars">
                  <span className="flow-bar flow-bar--sale" style={{ width: `${(e.sale / maxEquipo) * 100}%` }}>{e.sale > 0 && `${e.sale} salen`}</span>
                  <span className="flow-bar flow-bar--entra" style={{ width: `${(e.entra / maxEquipo) * 100}%` }}>{e.entra > 0 && `${e.entra} vienen`}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mov-grid">
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><ArrowUpRight size={15} style={{ verticalAlign: -2 }} /> Los míos con otros equipos</h3>
          {Object.keys(salidas).length === 0 ? <p className="ops-empty">Nadie esta temporada.</p> : (
            <table className="eval-table">
              <thead><tr><th>Jugador</th><th>Entrenos</th><th>Partidos</th><th>Con quién</th><th>Última</th></tr></thead>
              <tbody>
                {Object.entries(salidas).sort((a, b) => b[1].total - a[1].total).map(([id, c]) => (
                  <tr key={id}>
                    <td><strong>{players.find((p) => p.id === id)?.nombre || '—'}</strong></td>
                    <td>{c.entreno || 0}</td><td>{c.partido || 0}</td>
                    <td>{Object.entries(c.porEquipo).map(([eq, n]) => `${nombreEquipo(eq)} ${n}`).join(' · ')}</td>
                    <td className="muted">{fechaCorta(c.ultima)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <div className="row spread">
            <h3 className="card-title" style={{ margin: 0 }}><ArrowDownLeft size={15} style={{ verticalAlign: -2 }} /> De otros equipos conmigo</h3>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNuevoExt({ nombre: '', equipo: 'juvb', posicion: '', dorsal: '' })}><UserPlus size={13} /> Añadir</button>
          </div>
          {externos.length === 0 ? <p className="ops-empty">Añade a los jugadores de otros equipos que suelen venir; podrás convocarlos en la Jornada de partido.</p> : (
            <table className="eval-table">
              <thead><tr><th>Jugador</th><th>Equipo</th><th>Entrenos</th><th>Partidos</th><th></th></tr></thead>
              <tbody>
                {externos.map((x) => {
                  const c = entradas[x.id] || {}
                  return (
                    <tr key={x.id}>
                      <td><strong>{x.nombre}</strong> <span className="muted">{x.posicion}</span></td>
                      <td>{nombreEquipo(x.equipo)}</td><td>{c.entreno || 0}</td><td>{c.partido || 0}</td>
                      <td><button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar a ${x.nombre}`} onClick={() => window.confirm(`¿Quitar a ${x.nombre}? Sus movimientos ya registrados se mantienen.`) && setExternos(removeJugadorExterno(x.id))}><Trash2 size={12} /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="card">
        <h3 className="card-title">Últimos movimientos</h3>
        {movs.length === 0 && <p className="ops-empty">Todavía no hay movimientos esta temporada.</p>}
        <ul className="pf-list">
          {movs.slice(0, 25).map((m) => (
            <li key={m.id} className="row spread">
              <span>
                {m.sentido === 'sale' ? <ArrowUpRight size={13} color="#b45309" /> : <ArrowDownLeft size={13} color="var(--accent-600)" />}{' '}
                <strong>{nombre(m)}</strong> {m.sentido === 'sale' ? `con ${nombreEquipo(m.equipo)}` : `viene (${nombreEquipo(externos.find((x) => x.id === m.externoId)?.equipo || m.equipo)})`} · {m.actividad === 'partido' ? 'partido' : 'entreno'} · <span className="muted">{fechaCorta(m.fecha)}{m.nota ? ` · ${m.nota}` : ''}</span>
              </span>
              {m.origen === 'manual' ? (
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar movimiento" onClick={() => window.confirm('¿Borrar este movimiento?') && setManuales(removeMovimiento(m.id))}><Trash2 size={12} /></button>
              ) : <span className="tag-soft">{m.origen === 'asistencia' ? 'desde Asistencia' : 'desde convocatoria'}</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
