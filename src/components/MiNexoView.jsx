import { useMemo, useState } from 'react'
import {
  Inbox, Plus, Trash2, ChevronDown, ChevronUp, Link2, Lightbulb, Gavel, StickyNote, Pin, Search, Clock, X, CalendarDays, Trophy, Sparkles,
} from 'lucide-react'
import {
  getPendientes, addPendiente, updatePendiente, removePendiente, getNotas, saveNota, removeNota, getAvisosOcultos, ocultarAviso,
  getPlayers, getMatches, getOpponents, getSesiones, getDocumentos, getPerfilActivo, getOrganizacion, rolLabel, getProyectos,
} from '../db.js'
import {
  agruparPorVencimiento, interpretarFecha, limpiarTitulo, prioridadDeTexto, buscarNotas, claveAviso, PRIORIDADES, TIPOS_NOTA, TIPOS_RELACION,
} from '../pendientes.js'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import ResumenHoyCard from './ResumenHoyCard.jsx'
import DashboardNexo from './DashboardNexo.jsx'
import CapturaRapidaBoton from './CapturaRapida.jsx'
import { getLastBackupAt, estadoCopiaAuto } from '../backup.js'
import { calcularAvisos, ASISTENTES, fechaCorta, cuando } from '../asistentesEngine.js'
import { buildSnapshot } from '../asistentesData.js'
import { toISODate, addDays, parseISODate } from '../dateUtils.js'

const GRUPOS = [
  ['vencidas', 'Vencidas'], ['hoy', 'Hoy'], ['semana', 'Próximos 7 días'], ['despues', 'Más adelante'], ['sinFecha', 'Sin fecha'], ['hechas', 'Hechas'],
]

function opcionesRelacion(tipo) {
  if (tipo === 'jugador') return getPlayers().map((p) => ({ id: p.id, etiqueta: p.nombre }))
  if (tipo === 'partido') {
    const opp = getOpponents()
    return getMatches().slice().sort((a, b) => a.date.localeCompare(b.date)).map((m) => ({ id: m.id, etiqueta: `${m.date} · ${opp.find((o) => o.id === m.opponentId)?.name || 'Rival'}` }))
  }
  if (tipo === 'sesion') return getSesiones().map((s) => ({ id: s.id, etiqueta: `${s.fecha} · ${s.titulo || s.objetivo || 'Sesión'}` }))
  if (tipo === 'rival') return getOpponents().map((o) => ({ id: o.id, etiqueta: o.name }))
  if (tipo === 'documento') return getDocumentos().map((d) => ({ id: d.id, etiqueta: d.nombre }))
  if (tipo === 'proyecto') return getProyectos().map((p) => ({ id: p.id, etiqueta: p.nombre }))
  return []
}

export function RelacionPicker({ value, onChange }) {
  const [tipo, setTipo] = useState(value?.tipo || '')
  const opciones = useMemo(() => (tipo ? opcionesRelacion(tipo) : []), [tipo])
  return (
    <div className="row" style={{ gap: 6 }}>
      <select value={tipo} onChange={(e) => { setTipo(e.target.value); if (!e.target.value) onChange(null) }} aria-label="Tipo de relación" style={{ width: 'auto' }}>
        <option value="">Sin relación</option>
        {TIPOS_RELACION.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      {tipo && (
        <select value={value?.tipo === tipo ? value.id : ''} onChange={(e) => { const o = opciones.find((x) => x.id === e.target.value); onChange(o ? { tipo, id: o.id, etiqueta: o.etiqueta } : null) }} aria-label="Elemento relacionado">
          <option value="">Elige…</option>
          {opciones.map((o) => <option key={o.id} value={o.id}>{o.etiqueta}</option>)}
        </select>
      )}
    </div>
  )
}

function TareaFila({ t, hoy, onChange, onNavigate }) {
  const [abierta, setAbierta] = useState(false)
  const [sub, setSub] = useState('')
  const hechas = (t.subtareas || []).filter((x) => x.hecha).length
  const vencida = t.estado !== 'hecha' && t.fecha && t.fecha < hoy
  const rel = TIPOS_RELACION.find((r) => r.id === t.relacion?.tipo)
  const upd = (patch) => onChange(updatePendiente(t.id, patch))
  return (
    <li className={`tarea${t.estado === 'hecha' ? ' is-done' : ''}`}>
      <div className="tarea__main">
        <input type="checkbox" checked={t.estado === 'hecha'} onChange={() => upd({ estado: t.estado === 'hecha' ? 'pendiente' : 'hecha' })} aria-label={`Completar ${t.titulo}`} />
        <span className={`prio prio--${t.prioridad}`} title={`Prioridad ${t.prioridad}`} />
        <button type="button" className="tarea__titulo" onClick={() => setAbierta((a) => !a)}>{t.titulo}</button>
        <span className="tarea__meta">
          {t.fecha && <span className={vencida ? 'low-text' : 'muted'}>{t.fecha === hoy ? 'hoy' : fechaCorta(t.fecha)}</span>}
          {rel && <button type="button" className="tag-soft tag-link" onClick={() => onNavigate(rel.seccion)}><Link2 size={10} /> {t.relacion.etiqueta}</button>}
          {(t.subtareas || []).length > 0 && <span className="muted">{hechas}/{t.subtareas.length}</span>}
          {t.origen === 'aviso' && <span className="tag-soft" title="Creada desde un aviso del cuerpo técnico virtual"><Sparkles size={10} /></span>}
          {t.origen === 'automatizacion' && <span className="tag-soft" title="Creada por una automatización">auto</span>}
        </span>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setAbierta((a) => !a)} aria-label="Detalles">{abierta ? <ChevronUp size={13} /> : <ChevronDown size={13} />}</button>
      </div>
      {abierta && (
        <div className="tarea__detalle">
          <input type="text" value={t.titulo} onChange={(e) => upd({ titulo: e.target.value })} aria-label="Título" />
          <textarea rows={2} value={t.notas || ''} onChange={(e) => upd({ notas: e.target.value })} placeholder="Notas" aria-label="Notas" />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <input type="date" value={t.fecha || ''} onChange={(e) => upd({ fecha: e.target.value })} aria-label="Fecha" style={{ width: 'auto' }} />
            <select value={t.prioridad} onChange={(e) => upd({ prioridad: e.target.value })} aria-label="Prioridad" style={{ width: 'auto' }}>
              {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>Prioridad {p.label.toLowerCase()}</option>)}
            </select>
            <select value={t.estado} onChange={(e) => upd({ estado: e.target.value })} aria-label="Estado" style={{ width: 'auto' }}>
              <option value="pendiente">Pendiente</option><option value="en_curso">En curso</option><option value="hecha">Hecha</option>
            </select>
            <RelacionPicker value={t.relacion} onChange={(relacion) => upd({ relacion })} />
          </div>
          <ul className="subtareas">
            {(t.subtareas || []).map((s) => (
              <li key={s.id}>
                <label><input type="checkbox" checked={s.hecha} onChange={() => upd({ subtareas: t.subtareas.map((x) => (x.id === s.id ? { ...x, hecha: !x.hecha } : x)) })} /> {s.texto}</label>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => upd({ subtareas: t.subtareas.filter((x) => x.id !== s.id) })} aria-label="Quitar subtarea"><X size={11} /></button>
              </li>
            ))}
          </ul>
          <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (sub.trim()) { upd({ subtareas: [...(t.subtareas || []), { id: `${Date.now()}`, texto: sub.trim(), hecha: false }] }); setSub('') } }}>
            <input type="text" value={sub} onChange={(e) => setSub(e.target.value)} placeholder="Añadir subtarea" style={{ flex: 1 }} />
            <button type="submit" className="btn btn-secondary btn-sm btn-icon" aria-label="Añadir subtarea"><Plus size={13} /></button>
          </form>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm(`¿Borrar «${t.titulo}»?`) && onChange(removePendiente(t.id))}><Trash2 size={13} /> Borrar</button>
          </div>
        </div>
      )}
    </li>
  )
}

// Mi Nexo: la bandeja de trabajo del día. Tareas con relación a jugadores,
// partidos o sesiones, sugerencias de los asistentes convertibles en tareas,
// y notas y decisiones recuperables.
export default function MiNexoView({ onNavigate }) {
  const hoy = toISODate(new Date())
  const perfil = getPerfilActivo()
  const org = getOrganizacion()
  const [tareas, setTareas] = useState(getPendientes)
  const [notas, setNotas] = useState(getNotas)
  const [ocultos, setOcultos] = useState(getAvisosOcultos)
  const [captura, setCaptura] = useState('')
  const [modo, setModo] = useState('tarea')
  const [filtro, setFiltro] = useState('todas')
  const [verHechas, setVerHechas] = useState(false)
  const [qNotas, setQNotas] = useState('')
  const [tipoNota, setTipoNota] = useState('')
  const snap = useMemo(() => buildSnapshot(), [])
  const avisos = useMemo(() => calcularAvisos(snap, org).filter((a) => {
    const h = ocultos[claveAviso(a)]
    return !h || h < hoy
  }), [snap, org, ocultos, hoy])

  const filtradas = tareas.filter((t) => {
    if (filtro === 'club') return (t.etiquetas || []).includes('club')
    if (filtro === 'personal') return (t.etiquetas || []).includes('personal')
    if (filtro === 'relacion') return !!t.relacion
    return true
  })
  const grupos = agruparPorVencimiento(filtradas, hoy)
  const abiertas = tareas.filter((t) => t.estado !== 'hecha').length
  const fechaPrevista = interpretarFecha(captura, hoy)

  function capturar(e) {
    e.preventDefault()
    if (!captura.trim()) return
    if (modo === 'tarea') {
      addPendiente({ titulo: limpiarTitulo(captura) || captura.trim(), fecha: fechaPrevista, prioridad: prioridadDeTexto(captura) })
      setTareas(getPendientes())
    } else {
      const texto = captura.trim()
      setNotas(saveNota({ titulo: texto.split(/[.\n]/)[0].slice(0, 80), texto, tipo: modo }))
    }
    setCaptura('')
  }

  function avisoATarea(a) {
    addPendiente({ titulo: a.titulo, notas: `${a.detalle ? `${a.detalle}\n` : ''}${a.consejo}`, fecha: hoy, prioridad: a.nivel === 'alta' ? 'alta' : 'media', origen: 'aviso', origenRef: claveAviso(a) })
    ocultarAviso(claveAviso(a), '9999-12-31')
    setTareas(getPendientes())
    setOcultos(getAvisosOcultos())
  }

  function aplazar(a, dias) {
    ocultarAviso(claveAviso(a), dias ? toISODate(addDays(parseISODate(hoy), dias)) : '9999-12-31')
    setOcultos(getAvisosOcultos())
  }

  const staffNombre = org.staff.find((m) => m.id === perfil.staffId)?.nombre

  const ultimaCopia = getLastBackupAt()
  const diasCopia = ultimaCopia ? Math.floor((Date.now() - new Date(ultimaCopia).getTime()) / 86400000) : null
  const sugCopia = !estadoCopiaAuto() && (diasCopia == null || diasCopia >= 7)
    ? [{ clave: `copia-${hoy.slice(0, 7)}-${diasCopia == null ? 'nunca' : Math.floor(diasCopia / 7)}`, nivel: 'media', texto: diasCopia == null ? 'Aún no has hecho ninguna copia de seguridad.' : `Tu última copia de seguridad es de hace ${diasCopia} días.`, detalle: 'Todo vive en este navegador: «Exportar» (abajo a la izquierda) o activa la copia diaria en una carpeta de Drive.' }]
    : []
  return (
    <div className="minexo">
      <header className="minexo__head">
        <div>
          <h1 className="minexo__title"><Inbox size={22} /> Mi Nexo</h1>
          <p className="muted">{staffNombre ? `${staffNombre} · ` : ''}{rolLabel(perfil.perspectiva || perfil.rol)} · {abiertas} pendiente{abiertas === 1 ? '' : 's'}{grupos.vencidas.length ? ` · ${grupos.vencidas.length} vencida${grupos.vencidas.length === 1 ? '' : 's'}` : ''}</p>
        </div>
        <CapturaRapidaBoton />
        <div className="minexo__hoy">
          {snap.proximoPartido && (
            <button type="button" className="mini-chip" onClick={() => onNavigate('jornada')}><Trophy size={13} /> Partido {cuando(snap.diasAlPartido)} · {snap.proximoPartido.rival || 'rival por confirmar'}</button>
          )}
          {snap.proximosEntrenos[0] && (
            <button type="button" className="mini-chip" onClick={() => onNavigate('pista')}><CalendarDays size={13} /> Entreno {cuando(snap.proximosEntrenos[0].dias)}{snap.proximosEntrenos[0].time ? ` ${snap.proximosEntrenos[0].time}` : ''}{snap.proximosEntrenos[0].preparada ? '' : ' · sin preparar'}</button>
          )}
        </div>
      </header>
      <ResumenHoyCard onNavigate={onNavigate} />
      <DashboardNexo onNavigate={onNavigate} />
      <SugerenciasPanel modulo="copias" titulo="Copia de seguridad" items={sugCopia} />

      <form className="captura" onSubmit={capturar}>
        <div className="segmented">
          <button type="button" className={modo === 'tarea' ? 'is-active' : ''} onClick={() => setModo('tarea')}>Tarea</button>
          <button type="button" className={modo === 'nota' ? 'is-active' : ''} onClick={() => setModo('nota')}>Nota</button>
          <button type="button" className={modo === 'decision' ? 'is-active' : ''} onClick={() => setModo('decision')}>Decisión</button>
        </div>
        <input
          id="captura-rapida"
          type="text"
          value={captura}
          onChange={(e) => setCaptura(e.target.value)}
          placeholder={modo === 'tarea' ? 'Apunta una tarea… («revisar vídeo del Coruxo el lunes !alta»)' : modo === 'decision' ? 'Qué se ha decidido y por qué' : 'Una idea, una observación…'}
          aria-label="Captura rápida"
        />
        {modo === 'tarea' && fechaPrevista && <span className="tag-soft"><Clock size={10} /> {fechaCorta(fechaPrevista)}</span>}
        <button type="submit" className="btn btn-primary btn-sm" disabled={!captura.trim()}><Plus size={14} /> Guardar</button>
      </form>

      <div className="minexo__grid">
        <section className="card" style={{ marginTop: 0 }}>
          <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h3 className="card-title" style={{ margin: 0 }}>Tareas</h3>
            <div className="chip-group">
              {[['todas', 'Todas'], ['club', 'Club'], ['personal', 'Personal'], ['relacion', 'Con relación']].map(([id, l]) => <button key={id} type="button" className={`chip chip--xs${filtro === id ? ' is-active' : ''}`} onClick={() => setFiltro(id)}>{l}</button>)}
            </div>
          </div>
          {filtradas.length === 0 && <p className="ops-empty" style={{ marginTop: 10 }}>Nada pendiente. Apunta arriba lo que tengas en la cabeza o convierte una sugerencia en tarea.</p>}
          {GRUPOS.filter(([k]) => k !== 'hechas' || verHechas).map(([k, label]) => grupos[k].length > 0 && (
            <div key={k} className="tarea-grupo">
              <h4 className={`group-title${k === 'vencidas' ? ' low-text' : ''}`}>{label} · {grupos[k].length}</h4>
              <ul className="tareas">{grupos[k].map((t) => <TareaFila key={t.id} t={t} hoy={hoy} onChange={setTareas} onNavigate={onNavigate} />)}</ul>
            </div>
          ))}
          {grupos.hechas.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVerHechas((v) => !v)}>{verHechas ? 'Ocultar hechas' : `Ver hechas (${grupos.hechas.length})`}</button>}
        </section>

        <div className="minexo__side">
          <section className="card" style={{ marginTop: 0 }}>
            <div className="row spread">
              <h3 className="card-title" style={{ margin: 0 }}><Lightbulb size={15} style={{ verticalAlign: -2 }} /> Sugerencias</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('asistentes')}>Asistentes</button>
            </div>
            {avisos.length === 0 && <p className="ops-empty" style={{ marginTop: 8 }}>Ninguna sugerencia pendiente.</p>}
            <ul className="sugerencias">
              {avisos.slice(0, 6).map((a) => (
                <li key={claveAviso(a)} className={`sugerencia sugerencia--${a.nivel}`}>
                  <span className="muted" style={{ fontSize: 11.5 }}>{ASISTENTES.find((x) => x.id === a.asistente)?.nombre}</span>
                  <strong>{a.titulo}</strong>
                  <span className="aviso__consejo">{a.consejo}</span>
                  <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => avisoATarea(a)}>Crear tarea</button>
                    {a.accion && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate(a.accion.section)}>{a.accion.label}</button>}
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => aplazar(a, 3)} title="No mostrar en 3 días">Aplazar</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => aplazar(a, 0)} title="No volver a mostrar">Descartar</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card" style={{ marginTop: 0 }}>
            <h3 className="card-title"><StickyNote size={15} style={{ verticalAlign: -2 }} /> Notas y decisiones</h3>
            <div className="row" style={{ gap: 6, marginBottom: 8 }}>
              <div className="input-icon" style={{ flex: 1 }}><Search size={13} /><input value={qNotas} onChange={(e) => setQNotas(e.target.value)} placeholder="Buscar en notas" aria-label="Buscar en notas" /></div>
              <select value={tipoNota} onChange={(e) => setTipoNota(e.target.value)} aria-label="Tipo de nota" style={{ width: 'auto' }}>
                <option value="">Todas</option>
                {TIPOS_NOTA.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            {notas.length === 0 && <p className="ops-empty">Guarda aquí decisiones («ante presión alta, salimos en 4-0») para recuperarlas cuando haga falta.</p>}
            <ul className="notas">
              {buscarNotas(notas, qNotas, tipoNota).slice(0, 12).map((n) => (
                <li key={n.id} className={`nota nota--${n.tipo}`}>
                  <div className="row spread">
                    <span className="tag-soft">{n.tipo === 'decision' ? <Gavel size={10} /> : null} {TIPOS_NOTA.find((t) => t.id === n.tipo)?.label}</span>
                    <span className="row" style={{ gap: 2 }}>
                      <span className="muted" style={{ fontSize: 11.5 }}>{fechaCorta(n.creado.slice(0, 10))}</span>
                      <button type="button" className={`btn btn-ghost btn-sm btn-icon${n.fijada ? ' is-fav' : ''}`} onClick={() => setNotas(saveNota({ ...n, fijada: !n.fijada }))} aria-label={n.fijada ? 'Desfijar' : 'Fijar'} aria-pressed={!!n.fijada}><Pin size={12} /></button>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => window.confirm('¿Borrar esta nota?') && setNotas(removeNota(n.id))} aria-label="Borrar nota"><Trash2 size={12} /></button>
                    </span>
                  </div>
                  <p>{n.texto}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
