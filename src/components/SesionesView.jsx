import { useMemo, useState } from 'react'
import { NotebookPen, Plus, Copy, Trash2, Save, X, Search, CalendarPlus, Flame, ChevronDown, ChevronUp, CalendarRange, FileDown, ListChecks, UploadCloud, Zap } from 'lucide-react'
import { descargarHojaSesion } from './HojaSesion.js'
import SesionMinuto from './SesionMinuto.jsx'
import SemanaClic from './SemanaClic.jsx'
import PageHeader from './PageHeader.jsx'
import { DictadoBoton } from './IaComponents.jsx'
import { CamposForm } from './CamposPersonalizados.jsx'
import { getSesiones, saveSesion, removeSesion, getTareas, uid, getMatches, getPizarraAcciones, TAREA_MOMENTOS } from '../db.js'
import { FASES_CARGA, CONTENIDOS_BASE, minutosSesion, filtrarSesiones, planSemana } from '../sesionesEngine.js'
import { getEventsInRange } from '../eventsEngine.js'
import { rpeForDate } from '../bienestarStats.js'
import { toISODate, addDays } from '../dateUtils.js'
import { fechaLarga } from '../matchday.js'

const VACIA = { fecha: '', titulo: '', objetivo: '', faseCarga: '', duracion: '', contenidos: [], etiquetas: [], bloques: [], observaciones: '', valoracion: '', hora: '', lugar: '', material: '', ausencias: '', gestionCargas: '' }
const bloqueVacio = () => ({ id: uid(), nombre: '', minutos: '', contenido: '', tareaId: '', momento: 'Principal', objetivo: '', espacio: '', equipos: '', pautas: [], observaciones: '' })
const textoPautas = (p) => (Array.isArray(p) ? p.join('\n') : p || '')

function etiquetaContenido(id) {
  return CONTENIDOS_BASE.find((c) => c.id === id)?.label || id
}

function Editor({ inicial, tareas, onCancel, onSave }) {
  const acciones = getPizarraAcciones()
  const [s, setS] = useState({ ...VACIA, ...inicial, bloques: inicial.bloques?.length ? inicial.bloques : [bloqueVacio()] })
  const [detalle, setDetalle] = useState(null)
  const [masDatos, setMasDatos] = useState(false)
  const set = (patch) => setS((x) => ({ ...x, ...patch }))
  const setBloque = (id, patch) => set({ bloques: s.bloques.map((b) => (b.id === id ? { ...b, ...patch } : b)) })
  const toggleCont = (id) => set({ contenidos: s.contenidos.includes(id) ? s.contenidos.filter((c) => c !== id) : [...s.contenidos, id] })
  const total = s.bloques.reduce((a, b) => a + (Number(b.minutos) || 0), 0)

  function elegirTarea(bloqueId, nombre) {
    const t = tareas.find((x) => x.nombre === nombre)
    // Al elegir una tarea de la biblioteca se copia su ficha al bloque: lo que
    // se retoque aquí (pautas, tiempo, espacio) es solo para esta sesión.
    const b = s.bloques.find((x) => x.id === bloqueId)
    setBloque(bloqueId, t && t.id !== b?.tareaId ? {
      nombre, tareaId: t.id, contenido: b?.contenido || t.contenido || '', minutos: b?.minutos || t.duracion || '',
      momento: t.momento || b?.momento || 'Principal', objetivo: t.objetivo || '', espacio: t.espacio || '',
      pautas: t.pautas?.length ? t.pautas : String(t.descripcion || '').split('\n').filter(Boolean),
    } : { nombre, tareaId: t?.id || '' })
  }

  function guardar() {
    const bloques = s.bloques.filter((b) => b.nombre.trim() || Number(b.minutos)).map((b) => ({ ...b, pautas: Array.isArray(b.pautas) ? b.pautas.filter((x) => x.trim()) : String(b.pautas || '').split('\n').map((x) => x.trim()).filter(Boolean) }))
    const hecha = s.estado === 'planificada' && (s.valoracion || s.observaciones.trim()) ? { estado: 'hecha' } : {}
    onSave({ ...s, ...hecha, bloques, duracion: s.duracion === '' ? '' : Number(s.duracion) })
  }

  return (
    <section className="card sesion-editor">
      <div className="grid cols-3">
        <div className="field"><label className="field__label">Fecha</label><input type="date" value={s.fecha} onChange={(e) => set({ fecha: e.target.value })} /></div>
        <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Título</label><input type="text" value={s.titulo} onChange={(e) => set({ titulo: e.target.value })} placeholder="Ej. Estimulación · ataque contra 2-2" /></div>
      </div>
      <div className="field"><label className="field__label">Objetivo de la sesión</label><input type="text" value={s.objetivo} onChange={(e) => set({ objetivo: e.target.value })} placeholder="Qué querías conseguir" /></div>
      <button type="button" className="link-btn" onClick={() => setMasDatos((v) => !v)} style={{ marginBottom: 8 }}>{masDatos ? 'Ocultar' : 'Más datos para la hoja (opcional): hora, lugar, material, ausencias…'}</button>
      {masDatos && (
        <div className="grid cols-3" style={{ marginBottom: 8 }}>
          <div className="field"><label className="field__label">Hora</label><input type="time" value={s.hora || ''} onChange={(e) => set({ hora: e.target.value })} /></div>
          <div className="field"><label className="field__label">Lugar</label><input value={s.lugar || ''} onChange={(e) => set({ lugar: e.target.value })} placeholder="Pabellón" /></div>
          <div className="field"><label className="field__label">Material</label><input value={s.material || ''} onChange={(e) => set({ material: e.target.value })} placeholder="Petos, balones, conos" /></div>
          <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Ausencias / lesionados</label><input value={s.ausencias || ''} onChange={(e) => set({ ausencias: e.target.value })} placeholder="Vacío = Nexo lo rellena con la lista o la disponibilidad" /></div>
          <div className="field"><label className="field__label">Gestión de cargas</label><input value={s.gestionCargas || ''} onChange={(e) => set({ gestionCargas: e.target.value })} placeholder="Vacío = jugadores con restricciones" /></div>
          <label className="range-label"><input type="checkbox" checked={!!s.plantilla} onChange={(e) => set({ plantilla: e.target.checked })} /> Guardar como plantilla (sin fecha)</label>
        </div>
      )}
      <div className="grid cols-2">
        <div className="field">
          <label className="field__label">Fase de carga</label>
          <div className="chip-group">
            {FASES_CARGA.map((f) => <button key={f.id} type="button" className={`chip${s.faseCarga === f.id ? ' is-active' : ''}`} onClick={() => set({ faseCarga: s.faseCarga === f.id ? '' : f.id })}>{f.label}</button>)}
          </div>
        </div>
        <div className="field">
          <label className="field__label">Duración total (min)</label>
          <input type="number" min={0} value={s.duracion} onChange={(e) => set({ duracion: e.target.value })} placeholder={total ? `${total} (suma de bloques)` : 'Ej. 90'} />
        </div>
      </div>
      <div className="field">
        <label className="field__label">Contenidos trabajados</label>
        <div className="chip-group">
          {CONTENIDOS_BASE.map((c) => <button key={c.id} type="button" className={`chip${s.contenidos.includes(c.id) ? ' is-active' : ''}`} onClick={() => toggleCont(c.id)}>{c.label}</button>)}
        </div>
        <input
          type="text"
          style={{ marginTop: 8 }}
          value={s.etiquetas.join(', ')}
          onChange={(e) => set({ etiquetas: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
          placeholder="Principios propios, separados por comas (ej. fijación y cruce, salida de presión 3-1)"
        />
      </div>

      <div className="field">
        <label className="field__label">Bloques / tareas</label>
        <datalist id="tareas-lista">{tareas.map((t) => <option key={t.id} value={t.nombre} />)}</datalist>
        <div className="bloques">
          {s.bloques.map((b, i) => (
            <div key={b.id} className="bloque-row">
              <span className="bloque-row__n">{i + 1}</span>
              <input type="text" list="tareas-lista" value={b.nombre} onChange={(e) => elegirTarea(b.id, e.target.value)} placeholder="Tarea (elige de la biblioteca o escribe)" aria-label={`Bloque ${i + 1}`} />
              <select value={b.contenido} onChange={(e) => setBloque(b.id, { contenido: e.target.value })} aria-label="Contenido del bloque">
                <option value="">Contenido…</option>
                {CONTENIDOS_BASE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input type="number" min={0} value={b.minutos} onChange={(e) => setBloque(b.id, { minutos: e.target.value })} placeholder="min" aria-label="Minutos" style={{ width: 70 }} />
              {acciones.length > 0 && (
                <select className="bloque-row__jugada" value={b.accionId || ''} onChange={(e) => setBloque(b.id, { accionId: e.target.value })} aria-label="Jugada de la pizarra">
                  <option value="">Sin jugada</option>
                  {acciones.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                </select>
              )}
              <button type="button" className={`btn btn-sm btn-icon ${detalle === b.id ? 'btn-secondary' : 'btn-ghost'}`} aria-label="Ficha del bloque: pautas, objetivo, espacio" title="Pautas, objetivo, espacio…" onClick={() => setDetalle(detalle === b.id ? null : b.id)}><ListChecks size={13} /></button>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Quitar bloque" onClick={() => set({ bloques: s.bloques.filter((x) => x.id !== b.id) })}><X size={13} /></button>
              {detalle === b.id && (
                <div className="bloque-detalle">
                  <div className="grid cols-3">
                    <div className="field"><label className="field__label">Parte</label><select value={b.momento || 'Principal'} onChange={(e) => setBloque(b.id, { momento: e.target.value })}>{TAREA_MOMENTOS.map((m) => <option key={m}>{m}</option>)}</select></div>
                    <div className="field"><label className="field__label">Espacio</label><input value={b.espacio || ''} onChange={(e) => setBloque(b.id, { espacio: e.target.value })} placeholder="28X20" /></div>
                    <div className="field"><label className="field__label">Equipos</label><input value={b.equipos || ''} onChange={(e) => setBloque(b.id, { equipos: e.target.value })} placeholder="2 equipos de 5 + porteros" /></div>
                  </div>
                  <div className="field"><label className="field__label">Objetivo de la tarea</label><input value={b.objetivo || ''} onChange={(e) => setBloque(b.id, { objetivo: e.target.value })} /></div>
                  <div className="field"><label className="field__label row spread">Pautas (una por línea) <DictadoBoton onTexto={(t) => setBloque(b.id, { pautas: `${textoPautas(b.pautas)}${textoPautas(b.pautas) ? '\n' : ''}${t}` })} /></label><textarea rows={4} value={textoPautas(b.pautas)} onChange={(e) => setBloque(b.id, { pautas: e.target.value })} placeholder="2 toques en campo propio&#10;Gol de primeras vale doble" /></div>
                  <div className="field"><label className="field__label">Observaciones</label><input value={b.observaciones || ''} onChange={(e) => setBloque(b.id, { observaciones: e.target.value })} placeholder="Material, colaboradores, variantes" /></div>
                  {b.tareaId && <p className="muted" style={{ fontSize: 12 }}>Copiado de la biblioteca: los cambios aquí no modifican la tarea original.</p>}
                </div>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ bloques: [...s.bloques, bloqueVacio()] })}><Plus size={13} /> Añadir bloque</button>
      </div>

      <div className="grid cols-2">
        <div className="field">
          <label className="field__label">¿Cómo fue?</label>
          <div className="chip-group">
            {['Muy bien', 'Bien', 'Regular', 'Mal'].map((v) => <button key={v} type="button" className={`chip${s.valoracion === v ? ' is-active' : ''}`} onClick={() => set({ valoracion: s.valoracion === v ? '' : v })}>{v}</button>)}
          </div>
        </div>
        <div className="field"><label className="field__label row spread">Observaciones <DictadoBoton onTexto={(t) => set({ observaciones: `${s.observaciones ? `${s.observaciones} ` : ''}${t}` })} /></label><textarea rows={2} value={s.observaciones} onChange={(e) => set({ observaciones: e.target.value })} placeholder="Qué funcionó, qué cambiarías, incidencias" /></div>
      </div>
      <CamposForm entidad="sesion" valores={s.campos} onChange={(campos) => set({ campos })} />
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>Cancelar</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={guardar} disabled={!s.fecha && !s.plantilla}><Save size={14} /> Guardar sesión</button>
      </div>
    </section>
  )
}

// Biblioteca de sesiones: registro de lo que realmente se ha entrenado,
// reutilizable y conectado con el calendario y con el RPE de los jugadores.
export function abrirJugada(id, onNavigate) {
  try {
    sessionStorage.setItem('nexo:pizarra-abrir', id)
  } catch {
    // Sin almacenamiento la pizarra abre vacía.
  }
  onNavigate('pizarra')
}

export default function SesionesView({ onNavigate }) {
  const [sesiones, setSesiones] = useState(getSesiones)
  const [editando, setEditando] = useState(null)
  const [texto, setTexto] = useState('')
  const [contenido, setContenido] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [minuto, setMinuto] = useState(false)
  const [semanaClic, setSemanaClic] = useState(false)
  const tareas = useMemo(() => getTareas(), [])

  // Entrenos del calendario de las últimas 3 semanas que aún no tienen sesión registrada.
  const pendientes = useMemo(() => {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const ev = getEventsInRange(addDays(hoy, -21), hoy)
    const hechas = new Set(sesiones.map((s) => s.fecha))
    return Object.entries(ev)
      .flatMap(([iso, d]) => d.trainings.filter((t) => !t.cancelled).map((t) => ({ ...t, iso })))
      .filter((t) => !hechas.has(t.iso))
      .sort((a, b) => (a.iso < b.iso ? 1 : -1))
  }, [sesiones])

  const lista = filtrarSesiones(sesiones, texto, contenido)
  const [plan, setPlan] = useState(null)

  // Borradores para los entrenos de los próximos 7 días con la fase de carga
  // sugerida y el foco del último post-partido como objetivo.
  function prepararSemana() {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const ev = getEventsInRange(hoy, addDays(hoy, 7))
    const entrenos = Object.entries(ev).flatMap(([iso, d]) => d.trainings.filter((t) => !t.cancelled).map(() => ({ fecha: iso }))).sort((a, b) => a.fecha.localeCompare(b.fecha))
    const matches = getMatches().slice().sort((a, b) => a.date.localeCompare(b.date))
    const foco = [...matches].reverse().find((m) => m.debrief?.foco?.trim())?.debrief.foco || ''
    setPlan(planSemana(entrenos, matches.map((m) => m.date), sesiones, foco))
  }

  function confirmarPlan() {
    let next = sesiones
    plan.forEach((p) => { next = saveSesion(p) })
    setSesiones(next)
    setPlan(null)
  }

  function guardar(s) {
    setSesiones(saveSesion(s))
    setEditando(null)
  }

  return (
    <div>
      <PageHeader icon={NotebookPen} title="Sesiones" hint="Lo que realmente se ha entrenado: objetivo, fase de carga, tareas y contenidos. La carga se calcula con el RPE de los jugadores (RPE × minutos).">
        {onNavigate && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('importar-docs')}><UploadCloud size={14} /> Importar biblioteca</button>}
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSemanaClic(true)}><CalendarRange size={14} /> Semana en un clic</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMinuto(true)}><Zap size={14} /> Sesión en un minuto</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={prepararSemana}><CalendarRange size={14} /> Planificar la semana</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditando({ ...VACIA, fecha: toISODate(new Date()) })}><Plus size={14} /> Nueva sesión</button>
      </PageHeader>

      {plan && (
        <section className="card sesion-editor">
          <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>Plan de la semana</h3><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setPlan(null)} aria-label="Cerrar"><X size={14} /></button></div>
          {plan.length === 0 ? (
            <p className="ops-empty">No hay entrenos sin sesión en los próximos 7 días.</p>
          ) : (
            <>
              <p className="section-hint">Fase de carga sugerida según la distancia al partido{plan[0].objetivo ? ' y el foco del último post-partido como objetivo' : ''}. Cámbialo aquí o después en cada sesión.</p>
              <ul className="plan-list">
                {plan.map((p, i) => (
                  <li key={p.fecha}>
                    <strong>{fechaLarga(p.fecha)}</strong>
                    <select value={p.faseCarga} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, faseCarga: e.target.value } : x)))} aria-label="Fase de carga">
                      {FASES_CARGA.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                    <input type="text" value={p.objetivo} onChange={(e) => setPlan(plan.map((x, j) => (j === i ? { ...x, objetivo: e.target.value } : x)))} placeholder="Objetivo de la sesión" aria-label="Objetivo" />
                  </li>
                ))}
              </ul>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPlan(null)}>Cancelar</button>
                <button type="button" className="btn btn-primary btn-sm" onClick={confirmarPlan}>Crear {plan.length} borrador{plan.length === 1 ? '' : 'es'}</button>
              </div>
            </>
          )}
        </section>
      )}

      {semanaClic && !editando && <SemanaClic onCerrar={() => setSemanaClic(false)} onHecho={(lista) => { setSesiones(lista); setSemanaClic(false) }} />}
      {minuto && !editando && <SesionMinuto onCerrar={() => setMinuto(false)} onAceptar={(s) => { setMinuto(false); setEditando(s) }} />}
      {editando && <Editor inicial={editando} tareas={tareas} onCancel={() => setEditando(null)} onSave={guardar} />}

      {!editando && pendientes.length > 0 && (
        <section className="card">
          <h3 className="card-title"><CalendarPlus size={15} style={{ verticalAlign: -2 }} /> Entrenos sin registrar ({pendientes.length})</h3>
          <div className="chip-group">
            {pendientes.slice(0, 8).map((t) => (
              <button
                key={t.iso}
                type="button"
                className="chip"
                onClick={() => setEditando({ ...VACIA, fecha: t.iso, titulo: t.label && t.label !== 'Entreno' ? t.label : '', objetivo: t.sessionGoals || '', observaciones: t.sessionText || '' })}
              >
                {fechaLarga(t.iso)} {t.time ? `· ${t.time}` : ''}
              </button>
            ))}
          </div>
          <p className="section-hint" style={{ marginTop: 8 }}>Al registrar se trae lo que escribiste en el entreno del calendario.</p>
        </section>
      )}

      <section className="card">
        <div className="row spread" style={{ gap: 10, flexWrap: 'wrap' }}>
          <h3 className="card-title" style={{ margin: 0 }}>Registradas ({sesiones.length})</h3>
          <div className="row" style={{ gap: 8 }}>
            <div className="input-icon"><Search size={14} /><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar" aria-label="Buscar sesiones" /></div>
            <select value={contenido} onChange={(e) => setContenido(e.target.value)} aria-label="Filtrar por contenido" style={{ width: 'auto' }}>
              <option value="">Todos los contenidos</option>
              {CONTENIDOS_BASE.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        </div>
        {sesiones.length === 0 && <p className="ops-empty" style={{ marginTop: 10 }}>Registra tus sesiones para tener el control de lo que trabajas y reutilizarlas.</p>}
        <ul className="sesion-list">
          {lista.map((s) => {
            const rpe = rpeForDate(s.fecha).avg
            const min = minutosSesion(s)
            const open = abierta === s.id
            return (
              <li key={s.id} className="sesion-item">
                <button type="button" className="sesion-item__head" onClick={() => setAbierta(open ? null : s.id)} aria-expanded={open}>
                  <span className="sesion-item__date">{s.fecha ? fechaLarga(s.fecha) : 'Plantilla'}{s.equipo ? <span className="muted"> · {s.equipo}</span> : null}</span>
                  <span className="sesion-item__title">{s.titulo || s.objetivo || 'Sesión'}</span>
                  <span className="sesion-item__tags">
                    {s.estado === 'planificada' && <span className="tag-plan">Planificada</span>}
                    {s.faseCarga && <span className="pf-area">{FASES_CARGA.find((f) => f.id === s.faseCarga)?.label}</span>}
                    {(s.contenidos || []).slice(0, 4).map((c) => <span key={c} className="tag-soft">{etiquetaContenido(c)}</span>)}
                  </span>
                  <span className="muted sesion-item__nums">
                    {min ? `${min}'` : ''}{rpe != null ? <> · <Flame size={12} /> {rpe.toFixed(1)} · {Math.round(rpe * min)} UA</> : ''}
                  </span>
                  {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {open && (
                  <div className="sesion-item__body">
                    {s.objetivo && <p><strong>Objetivo:</strong> {s.objetivo}</p>}
                    {(s.bloques || []).length > 0 && (
                      <ol>{s.bloques.map((b) => <li key={b.id}>{b.nombre || 'Bloque'}{b.contenido ? <span className="tag-soft">{etiquetaContenido(b.contenido)}</span> : null}{b.minutos ? <span className="muted"> · {b.minutos}'</span> : null}{b.accionId && onNavigate && <button type="button" className="tag-soft tag-link" onClick={() => abrirJugada(b.accionId, onNavigate)}>▶ jugada</button>}</li>)}</ol>
                    )}
                    {(s.etiquetas || []).length > 0 && <p className="muted">Principios: {s.etiquetas.join(', ')}</p>}
                    {s.valoracion && <p><strong>Cómo fue:</strong> {s.valoracion}</p>}
                    {s.observaciones && <p style={{ whiteSpace: 'pre-wrap' }}>{s.observaciones}</p>}
                    {s.fecha && rpe == null && <p className="muted" style={{ fontSize: 12.5 }}>Sin RPE registrado ese día: la carga no se puede calcular.</p>}
                    <div className="row" style={{ gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditando(s)}>Editar</button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => descargarHojaSesion(s)} title="Hoja de sesión en Word, con campogramas, para retocar pautas y tareas"><FileDown size={13} /> Hoja (Word)</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditando({ ...s, id: undefined, plantilla: false, estado: 'planificada', origen: undefined, fecha: toISODate(new Date()), observaciones: '', valoracion: '', bloques: (s.bloques || []).map((b) => ({ ...b, id: uid() })) })}>
                        <Copy size={13} /> Reutilizar
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm('¿Borrar esta sesión del registro?') && setSesiones(removeSesion(s.id))}><Trash2 size={13} /> Borrar</button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
