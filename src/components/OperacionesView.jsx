import { esNuestroEquipo } from '../marca.js'
import { useMemo, useState } from 'react'
import {
  Gauge, CalendarDays, Trophy, HeartPulse, ListTodo, History, ArrowRight, House, Plane, HelpCircle, Dumbbell, BarChart3,
  Video, ShieldHalf, Presentation, Wand2, Users, UserSearch, Bandage, ClipboardCheck, Compass, LayoutGrid, Activity, SlidersHorizontal,
} from 'lucide-react'
import {
  getMatches, getOpponents, getPlayers, getPartidosNpa, getActividad, agendaClub, getMercadoJugadores, MERCADO_ESTADOS,
  esSanitario, rolLabel,
} from '../db.js'
import { getEventsInRange } from '../eventsEngine.js'
import { teamRiskPlayers } from '../bienestarStats.js'
import { summarize } from '../statsEngine.js'
import { toISODate, parseISODate, addDays, formatDateLong } from '../dateUtils.js'
import DisponibilidadPanel from './DisponibilidadPanel.jsx'
import { getUiPrefs, setUiPrefs, bloquesPanel } from '../uiPrefs.js'
import { AvisoItem, ICONOS_ASISTENTE } from './AsistentesView.jsx'
import { calcularAvisos, rutinaDelDia, ASISTENTES } from '../asistentesEngine.js'
import { buildSnapshot } from '../asistentesData.js'

// Accesos rápidos según el trabajo de cada perfil.
const QUICK = {
  entrenador: ['calendario', 'pizarra', 'generador', 'rivales', 'estadisticas', 'modelo'],
  segundo: ['calendario', 'tareas', 'generador', 'pizarra', 'asistencia', 'playbook'],
  analista: ['estadisticas', 'analisis', 'rivales', 'pizarra', 'playbook', 'calendario'],
  fisico: ['evaluaciones', 'bienestar', 'asistencia', 'lesiones', 'calendario', 'mesociclos'],
  fisio: ['lesiones', 'bienestar', 'asistencia', 'calendario'],
  porteros: ['tareas', 'generador', 'pizarra', 'estadisticas', 'analisis', 'calendario'],
  metodologia: ['modelo', 'tareas', 'generador', 'mesociclos', 'playbook', 'pizarra'],
  director: ['plantilla', 'mercado', 'estadisticas', 'calendario', 'rivales', 'lesiones'],
  scouting: ['mercado', 'rivales', 'plantilla', 'analisis', 'estadisticas', 'calendario'],
  coordinador: ['informes', 'plantilla', 'movimientos', 'sesiones', 'contenidos', 'calendario'],
}
const SECTION_META = {
  calendario: ['Calendario', CalendarDays], pizarra: ['Pizarra táctica', Presentation], generador: ['Generador de tareas', Wand2],
  rivales: ['Rivales', ShieldHalf], estadisticas: ['Estadísticas', BarChart3], modelo: ['Modelo de juego', Compass],
  tareas: ['Tareas', Dumbbell], asistencia: ['Asistencia', ClipboardCheck], playbook: ['Playbook', LayoutGrid],
  analisis: ['Vídeo', Video], bienestar: ['Bienestar y carga', HeartPulse], lesiones: ['Lesiones', Bandage],
  mesociclos: ['Mesociclos', LayoutGrid], evaluaciones: ['Evaluaciones físicas', Activity], informes: ['Informes', BarChart3], movimientos: ['Movimientos', Users], sesiones: ['Sesiones', Dumbbell], contenidos: ['Control de contenidos', LayoutGrid], plantilla: ['Plantilla', Users], mercado: ['Mercado', UserSearch],
}

function saludo() {
  const h = new Date().getHours()
  if (h < 13) return 'Buenos días'
  if (h < 21) return 'Buenas tardes'
  return 'Buenas noches'
}

function haceCuanto(ts) {
  const min = Math.round((Date.now() - ts) / 60000)
  if (min < 1) return 'ahora mismo'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} días`
}

function Venue({ isHome }) {
  if (isHome === true) return <><House size={13} /> En casa</>
  if (isHome === false) return <><Plane size={13} /> Fuera</>
  return <><HelpCircle size={13} /> Sede por confirmar</>
}

// Los avisos de bienestar llevan la zona de la lesión o del dolor: solo los
// perfiles sanitarios la ven; el resto ve un aviso genérico.
function flagsPara(flags, sanitario) {
  if (sanitario) return flags
  return flags.map((f) => (f.startsWith('Lesión activa') ? 'Baja médica' : f.startsWith('Dolor en') ? 'Molestia reportada' : f))
}

// Bloques del panel. Cada perspectiva tiene su orden y visibilidad por
// defecto; el usuario puede cambiarlos y se guardan por perspectiva.
const CATALOGO_BLOQUES = [
  { id: 'kpis', label: 'Indicadores (partido, entreno, bienestar, temporada)' },
  { id: 'virtual', label: 'Cuerpo técnico virtual' },
  { id: 'semana', label: 'Próximos 7 días' },
  { id: 'vigilar', label: 'A vigilar (bienestar)' },
  { id: 'disponibilidad', label: 'Disponibilidad' },
  { id: 'pendientes', label: 'Pendientes del cuerpo técnico' },
  { id: 'actividad', label: 'Actividad reciente' },
  { id: 'plantilla', label: 'Plantilla y mercado' },
]
const ANCHO_COMPLETO = new Set(['kpis', 'virtual'])
const ORDEN_PERSPECTIVA = {
  fisico: ['kpis', 'disponibilidad', 'vigilar', 'virtual', 'semana', 'pendientes', 'actividad', 'plantilla'],
  fisio: ['kpis', 'disponibilidad', 'vigilar', 'virtual', 'semana', 'pendientes', 'actividad', 'plantilla'],
  analista: ['kpis', 'semana', 'virtual', 'actividad', 'pendientes', 'vigilar', 'disponibilidad', 'plantilla'],
  director: ['kpis', 'plantilla', 'virtual', 'disponibilidad', 'semana', 'actividad', 'pendientes', 'vigilar'],
  scouting: ['kpis', 'plantilla', 'semana', 'virtual', 'disponibilidad', 'actividad', 'pendientes', 'vigilar'],
  coordinador: ['kpis', 'plantilla', 'virtual', 'actividad', 'semana', 'pendientes', 'disponibilidad', 'vigilar'],
}
const CON_PLANTILLA = new Set(['director', 'scouting', 'coordinador'])

function catalogoPara(perspectiva) {
  const orden = ORDEN_PERSPECTIVA[perspectiva] || CATALOGO_BLOQUES.map((b) => b.id)
  return orden.map((id) => ({ ...CATALOGO_BLOQUES.find((b) => b.id === id), porDefecto: id !== 'plantilla' || CON_PLANTILLA.has(perspectiva) }))
}

export default function OperacionesView({ perfil, org, onNavigate, onGoToRival }) {
  const [ui, setUi] = useState(getUiPrefs)
  const [editando, setEditando] = useState(false)
  const [agenda, setAgenda] = useState(() => agendaClub.get())
  const [nuevaTarea, setNuevaTarea] = useState('')
  const sanitario = esSanitario(perfil)
  const staffMember = org.staff.find((s) => s.id === perfil.staffId)

  const data = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayISO = toISODate(today)
    const opponents = getOpponents()
    const players = getPlayers()
    const nextMatch = getMatches().filter((m) => m.date >= todayISO).sort((a, b) => a.date.localeCompare(b.date))[0] || null
    const rival = nextMatch ? opponents.find((o) => o.id === nextMatch.opponentId) : null
    const diasPartido = nextMatch ? Math.round((parseISODate(nextMatch.date) - today) / 86400000) : null

    const events = getEventsInRange(today, addDays(today, 6))
    const semana = []
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, i)
      const iso = toISODate(d)
      const day = events[iso]
      if (!day) continue
      day.trainings.filter((t) => !t.cancelled).forEach((t) => semana.push({ iso, d, tipo: 'entreno', label: t.label || 'Entreno', time: t.time, hasSession: !!(t.sessionText || t.sessionFileId) }))
      day.matches.forEach((m) => semana.push({ iso, d, tipo: 'partido', label: opponents.find((o) => o.id === m.opponentId)?.name || 'Rival por confirmar', time: m.time, competition: m.competition }))
    }
    const proximoEntreno = semana.find((e) => e.tipo === 'entreno') || null

    const riesgo = teamRiskPlayers(players).filter((r) => r.enRiesgo)
    const temporada = summarize(getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || '')))
    const mercado = getMercadoJugadores()
    const mercadoPorEstado = MERCADO_ESTADOS.map((e) => ({ ...e, n: mercado.filter((j) => j.estado === e.id).length })).filter((e) => e.n > 0)
    const porPuesto = players.reduce((acc, p) => ({ ...acc, [p.posicion || 'Sin puesto']: (acc[p.posicion || 'Sin puesto'] || 0) + 1 }), {})
    return { today, nextMatch, rival, diasPartido, semana, proximoEntreno, riesgo, temporada, mercadoPorEstado, porPuesto, players }
  }, [])

  const virtual = useMemo(() => {
    const snap = buildSnapshot()
    return { avisos: calcularAvisos(snap, org), rutina: rutinaDelDia(snap) }
  }, [org])
  const actividad = getActividad().slice(0, 8)
  const pendientes = agenda.filter((t) => !t.done)

  function addTarea(e) {
    e.preventDefault()
    if (!nuevaTarea.trim()) return
    setAgenda(agendaClub.add(nuevaTarea.trim()))
    setNuevaTarea('')
  }

  const quick = QUICK[perfil.perspectiva] || QUICK[perfil.rol] || QUICK.entrenador
  const perspectiva = perfil.perspectiva || perfil.rol
  const bloques = bloquesPanel(catalogoPara(perspectiva), ui.paneles?.[perspectiva])

  function guardarBloques(lista) {
    const paneles = { ...(getUiPrefs().paneles || {}) }
    if (lista) paneles[perspectiva] = lista
    else delete paneles[perspectiva]
    setUi(setUiPrefs({ paneles }))
  }

  function moverBloque(i, dir) {
    const lista = [...bloques]
    ;[lista[i], lista[i + dir]] = [lista[i + dir], lista[i]]
    guardarBloques(lista)
  }
  const { nextMatch, rival, diasPartido, semana, proximoEntreno, riesgo, temporada } = data

  const render = {
    kpis: (
      <section className="kpi-row" aria-label="Indicadores">
        <button type="button" className="kpi kpi--accent" onClick={() => onNavigate(nextMatch ? 'jornada' : 'calendario')}>
          <span className="kpi__label"><Trophy size={14} /> Próximo partido</span>
          {nextMatch ? (
            <>
              <span className="kpi__value">{diasPartido === 0 ? 'Hoy' : diasPartido === 1 ? 'Mañana' : `En ${diasPartido} días`}</span>
              <span className="kpi__sub">{rival?.name || 'Rival por confirmar'} · <Venue isHome={nextMatch.isHome} /></span>
            </>
          ) : (
            <span className="kpi__sub">Sin partidos programados</span>
          )}
        </button>
        <button type="button" className="kpi" onClick={() => onNavigate('calendario')}>
          <span className="kpi__label"><CalendarDays size={14} /> Próximo entreno</span>
          {proximoEntreno ? (
            <>
              <span className="kpi__value">{proximoEntreno.iso === toISODate(data.today) ? 'Hoy' : proximoEntreno.d.toLocaleDateString('es-ES', { weekday: 'long' })}</span>
              <span className="kpi__sub">{proximoEntreno.time || 'Hora por definir'} · {proximoEntreno.hasSession ? 'sesión preparada' : 'sesión sin preparar'}</span>
            </>
          ) : (
            <span className="kpi__sub">Ningún entreno en los próximos 7 días</span>
          )}
        </button>
        <button type="button" className="kpi" onClick={() => onNavigate('bienestar')}>
          <span className="kpi__label"><HeartPulse size={14} /> Avisos de bienestar</span>
          <span className="kpi__value">{riesgo.length}</span>
          <span className="kpi__sub">{riesgo.length === 0 ? 'Nadie en zona de riesgo' : 'jugadores a vigilar (última respuesta)'}</span>
        </button>
        <button type="button" className="kpi" onClick={() => onNavigate('estadisticas')}>
          <span className="kpi__label"><BarChart3 size={14} /> Temporada</span>
          {temporada.partidos > 0 ? (
            <>
              <span className="kpi__value">{temporada.victorias}-{temporada.empates}-{temporada.derrotas}</span>
              <span className="kpi__sub">{temporada.partidos} partidos importados · {temporada.goles} GF / {temporada.encajados} GC</span>
            </>
          ) : (
            <span className="kpi__sub">Aún no hay partidos importados</span>
          )}
        </button>
      </section>
    ),
    virtual: virtual.avisos.length > 0 || virtual.rutina.length > 0 ? (

        <section className="ops-card ops-card--virtual">
          <div className="ops-card__head">
            <div className="ops-card__title"><Gauge size={16} /> Tu cuerpo técnico virtual</div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('asistentes')}>Ver todos <ArrowRight size={13} /></button>
          </div>
          {virtual.rutina.length > 0 && (
            <div className="virtual-rutina">
              {virtual.rutina.map((r, i) => {
                const Icon = ICONOS_ASISTENTE[r.asistente]
                return <span key={i} className="virtual-rutina__item"><Icon size={13} /> {r.texto}</span>
              })}
            </div>
          )}
          <ul className="aviso-list">
            {virtual.avisos.slice(0, 5).map((a) => (
              <AvisoItem key={a.id} aviso={{ ...a, titulo: `${ASISTENTES.find((x) => x.id === a.asistente)?.nombre}: ${a.titulo}` }} onNavigate={onNavigate} />
            ))}
          </ul>
          {virtual.avisos.length > 5 && <p className="muted" style={{ fontSize: 12.5 }}>Y {virtual.avisos.length - 5} avisos más.</p>}
        </section>
      
    ) : null,
    semana: (
          <div className="ops-card">
            <div className="ops-card__head">
              <div className="ops-card__title"><CalendarDays size={16} /> Próximos 7 días</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('calendario')}>Calendario <ArrowRight size={13} /></button>
            </div>
            {semana.length === 0 && <p className="ops-empty">Semana sin entrenos ni partidos.</p>}
            <ol className="timeline">
              {semana.map((e, i) => (
                <li key={`${e.iso}-${i}`} className={`timeline__item timeline__item--${e.tipo}`}>
                  <span className="timeline__date">{e.d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</span>
                  <span className="timeline__dot" />
                  <span className="timeline__body">
                    <strong>{e.tipo === 'partido' ? `Partido · ${e.label}` : e.label}</strong>
                    <span className="muted">{[e.time, e.competition, e.tipo === 'entreno' && !e.hasSession ? 'sin sesión' : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
    ),
    disponibilidad: <DisponibilidadPanel perfil={perfil} compact />,
    plantilla: (
<div className="ops-card">
              <div className="ops-card__head">
                <div className="ops-card__title"><Users size={16} /> Plantilla y mercado</div>
              </div>
              <div className="mini-bars">
                {Object.entries(data.porPuesto).map(([k, v]) => (
                  <div key={k} className="mini-bars__row">
                    <span>{k}</span>
                    <span className="mini-bars__track"><span style={{ width: `${(v / Math.max(1, data.players.length)) * 100}%` }} /></span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              {data.mercadoPorEstado.length > 0 && (
                <div className="chip-group" style={{ marginTop: 12 }}>
                  {data.mercadoPorEstado.map((e) => (
                    <span key={e.id} className="status-pill" style={{ color: e.color, background: e.bg }}>{e.label}: {e.n}</span>
                  ))}
                </div>
              )}
            </div>
          
    ),
    vigilar: (
<div className="ops-card">
            <div className="ops-card__head">
              <div className="ops-card__title"><HeartPulse size={16} /> A vigilar</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('bienestar')}>Bienestar <ArrowRight size={13} /></button>
            </div>
            {riesgo.length === 0 && <p className="ops-empty">Sin avisos en las últimas respuestas registradas.</p>}
            <ul className="alert-list">
              {riesgo.slice(0, 6).map((r) => (
                <li key={r.player.id}>
                  <strong>{r.player.nombre}</strong>
                  <span>{flagsPara(r.flags, sanitario).join(' · ')}</span>
                  {r.entry?.fecha && <span className="muted">Respuesta del {parseISODate(r.entry.fecha).toLocaleDateString('es-ES')}</span>}
                </li>
              ))}
            </ul>
          </div>
    ),
    pendientes: (
<div className="ops-card">
            <div className="ops-card__head">
              <div className="ops-card__title"><ListTodo size={16} /> Pendientes del cuerpo técnico</div>
              <span className="ops-card__meta">{pendientes.length}</span>
            </div>
            <form onSubmit={addTarea} className="row" style={{ gap: 8, marginBottom: 10 }}>
              <input type="text" value={nuevaTarea} onChange={(e) => setNuevaTarea(e.target.value)} placeholder="Añadir pendiente compartido…" style={{ flex: 1 }} />
              <button type="submit" className="btn btn-primary btn-sm" disabled={!nuevaTarea.trim()}>Añadir</button>
            </form>
            {pendientes.length === 0 && <p className="ops-empty">Nada pendiente.</p>}
            <ul className="todo-list">
              {pendientes.slice(0, 8).map((t) => (
                <li key={t.id}>
                  <label>
                    <input type="checkbox" checked={t.done} onChange={() => setAgenda(agendaClub.toggle(t.id))} />
                    {t.text}
                  </label>
                </li>
              ))}
            </ul>
          </div>
    ),
    actividad: (
<div className="ops-card">
            <div className="ops-card__head">
              <div className="ops-card__title"><History size={16} /> Actividad reciente</div>
            </div>
            {actividad.length === 0 && <p className="ops-empty">Los cambios que haga el cuerpo técnico aparecerán aquí.</p>}
            <ul className="activity-list">
              {actividad.map((a, i) => {
                const autor = org.staff.find((s) => s.id === a.staffId)?.nombre || rolLabel(a.rol)
                return (
                  <li key={i}>
                    <span className="activity-list__area">{a.area}</span>
                    <span>{autor}{a.n > 1 ? ` · ${a.n} cambios` : ''}</span>
                    <span className="muted">{haceCuanto(a.at)}</span>
                  </li>
                )
              })}
            </ul>
          </div>
    ),
  }

  return (
    <div className="ops">
      <header className="ops-hero">
        <div>
          <div className="ops-hero__eyebrow"><Gauge size={14} /> Centro de operaciones · {rolLabel(perfil.perspectiva || perfil.rol)}{perfil.solo ? ' · entrenador único' : ''}</div>
          <h1 className="ops-hero__title">{saludo()}{staffMember?.nombre ? `, ${staffMember.nombre.split(' ')[0]}` : ''}</h1>
          <p className="ops-hero__date">{formatDateLong(new Date())}</p>
        </div>
        <div className="quick-actions">
          {quick.map((id) => {
            const [label, Icon] = SECTION_META[id]
            return (
              <button key={id} type="button" className="quick-action" onClick={() => onNavigate(id)}>
                <Icon size={16} />
                {label}
              </button>
            )
          })}
        </div>
      </header>

      <div className="panel-tools">
        <button type="button" className={`btn btn-sm ${editando ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setEditando((e) => !e)}>
          <SlidersHorizontal size={14} /> {editando ? 'Listo' : 'Personalizar panel'}
        </button>
      </div>
      {editando && (
        <section className="card panel-editor">
          <p className="section-hint" style={{ marginTop: 0 }}>Disposición para la perspectiva «{rolLabel(perspectiva)}». Cada perspectiva guarda la suya en este dispositivo.</p>
          <ul>
            {bloques.map((b, i) => (
              <li key={b.id} className={b.visible ? '' : 'is-hidden'}>
                <label><input type="checkbox" checked={b.visible} onChange={() => guardarBloques(bloques.map((x) => (x.id === b.id ? { ...x, visible: !x.visible } : x)))} /> {CATALOGO_BLOQUES.find((c) => c.id === b.id)?.label}</label>
                <span className="row" style={{ gap: 2 }}>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" disabled={i === 0} onClick={() => moverBloque(i, -1)} aria-label="Subir">↑</button>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" disabled={i === bloques.length - 1} onClick={() => moverBloque(i, 1)} aria-label="Bajar">↓</button>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => guardarBloques(null)}>Restablecer la disposición de esta perspectiva</button>
        </section>
      )}

      <div className="panel-grid">
        {bloques.filter((b) => b.visible && render[b.id]).map((b) => (
          <div key={b.id} className={`panel-block${ANCHO_COMPLETO.has(b.id) ? ' panel-block--full' : ''}`}>{render[b.id]}</div>
        ))}
      </div>
    </div>
  )
}
