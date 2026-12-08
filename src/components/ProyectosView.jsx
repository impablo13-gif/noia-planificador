import { useState } from 'react'
import { FolderKanban, Plus, Trash2, Target, Flag, CheckCircle2 } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import DashboardProyectos from './DashboardProyectos.jsx'
import { getProyectos, saveProyecto, removeProyecto, getPendientes, addPendiente, updatePendiente } from '../db.js'
import { ESTADOS_PROYECTO, PLANTILLAS_PROYECTO, progresoProyecto, diasRestantes } from '../proyectos.js'
import { fechaCorta } from '../asistentesEngine.js'
import { toISODate } from '../dateUtils.js'

function ProyectoCard({ p, pendientes, hoy, onCambio }) {
  const [abierto, setAbierto] = useState(false)
  const [nueva, setNueva] = useState('')
  const prog = progresoProyecto(p.id, pendientes, hoy)
  const quedan = diasRestantes(p.plazo, hoy)
  const set = (patch) => onCambio(saveProyecto({ ...p, ...patch }))
  const relacion = { tipo: 'proyecto', id: p.id, etiqueta: p.nombre }

  return (
    <article className={`proyecto proyecto--${p.estado}`}>
      <button type="button" className="proyecto__head" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
        <div style={{ minWidth: 0 }}>
          <strong>{p.nombre || 'Proyecto sin nombre'}</strong>
          <span className="muted">{p.objetivo}</span>
        </div>
        <div className="proyecto__meta">
          <span className="tag-soft">{ESTADOS_PROYECTO.find((e) => e.id === p.estado)?.label}</span>
          {quedan != null && p.estado !== 'cerrado' && <span className={quedan < 0 ? 'low-text' : 'muted'}>{quedan < 0 ? `plazo superado hace ${-quedan} d` : `quedan ${quedan} d`}</span>}
        </div>
      </button>
      <div className="proyecto__barra"><span style={{ width: `${prog.pct}%` }} /></div>
      <span className="muted" style={{ fontSize: 12 }}>{prog.hechas}/{prog.total} tareas{prog.vencidas ? ` · ${prog.vencidas} vencida${prog.vencidas === 1 ? '' : 's'}` : ''}</span>

      {abierto && (
        <div className="proyecto__cuerpo">
          <div className="grid cols-2">
            <div className="field"><label className="field__label">Nombre</label><input value={p.nombre} onChange={(e) => set({ nombre: e.target.value })} /></div>
            <div className="field"><label className="field__label">Plazo</label><input type="date" value={p.plazo || ''} onChange={(e) => set({ plazo: e.target.value })} /></div>
          </div>
          <div className="field"><label className="field__label"><Target size={12} /> Objetivo</label><input value={p.objetivo} onChange={(e) => set({ objetivo: e.target.value })} /></div>
          <div className="field">
            <label className="field__label"><Flag size={12} /> Indicadores (uno por línea)</label>
            <textarea rows={3} value={(p.indicadores || []).join('\n')} onChange={(e) => set({ indicadores: e.target.value.split('\n') })} />
          </div>
          <div className="field">
            <label className="field__label">Tareas del proyecto</label>
            <ul className="tareas">
              {prog.tareas.map((t) => (
                <li key={t.id} className={`tarea${t.estado === 'hecha' ? ' is-done' : ''}`}>
                  <div className="tarea__main" style={{ gridTemplateColumns: 'auto minmax(0,1fr) auto' }}>
                    <input type="checkbox" checked={t.estado === 'hecha'} onChange={() => { updatePendiente(t.id, { estado: t.estado === 'hecha' ? 'pendiente' : 'hecha' }); onCambio(getProyectos()) }} aria-label={`Completar ${t.titulo}`} />
                    <span className="tarea__titulo" style={{ cursor: 'default' }}>{t.titulo}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{t.fecha ? fechaCorta(t.fecha) : ''}</span>
                  </div>
                </li>
              ))}
            </ul>
            <form className="row" style={{ gap: 6, marginTop: 6 }} onSubmit={(e) => { e.preventDefault(); if (nueva.trim()) { addPendiente({ titulo: nueva.trim(), relacion }); setNueva(''); onCambio(getProyectos()) } }}>
              <input type="text" value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Añadir tarea al proyecto (aparece también en Mi Nexo)" style={{ flex: 1 }} />
              <button type="submit" className="btn btn-secondary btn-sm btn-icon" aria-label="Añadir tarea"><Plus size={13} /></button>
            </form>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select value={p.estado} onChange={(e) => set({ estado: e.target.value })} style={{ width: 'auto' }} aria-label="Estado">
              {ESTADOS_PROYECTO.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm(`¿Eliminar el proyecto «${p.nombre}»? Sus tareas se conservan en Mi Nexo.`) && onCambio(removeProyecto(p.id))}><Trash2 size={13} /> Eliminar</button>
          </div>
          {p.estado === 'cerrado' && (
            <div className="field"><label className="field__label"><CheckCircle2 size={12} /> Resultado y aprendizajes</label><textarea rows={3} value={p.resultado || ''} onChange={(e) => set({ resultado: e.target.value })} placeholder="¿Se cumplió el objetivo? ¿Qué repetirías?" /></div>
          )}
        </div>
      )}
    </article>
  )
}

// Proyectos: trabajos de varias semanas con objetivo, plazo, indicadores y
// tareas (las mismas de Mi Nexo, enlazadas, sin duplicar).
export default function ProyectosView() {
  const hoy = toISODate(new Date())
  const [proyectos, setProyectos] = useState(getProyectos)
  const pendientes = getPendientes()

  function crear(base) {
    const lista = saveProyecto({ nombre: base?.nombre || 'Nuevo proyecto', objetivo: base?.objetivo || '', indicadores: base?.indicadores || [] })
    const nuevo = lista[0]
    ;(base?.tareas || []).forEach((t) => addPendiente({ titulo: t, relacion: { tipo: 'proyecto', id: nuevo.id, etiqueta: nuevo.nombre } }))
    setProyectos(getProyectos())
  }

  const activos = proyectos.filter((p) => p.estado !== 'cerrado')
  const cerrados = proyectos.filter((p) => p.estado === 'cerrado')

  return (
    <div>
      <PageHeader icon={FolderKanban} title="Proyectos" hint="Trabajos de varias semanas con objetivo, plazo, indicadores y tareas. Las tareas aparecen también en Mi Nexo.">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => crear(null)}><Plus size={14} /> Nuevo proyecto</button>
      </PageHeader>
      {proyectos.length > 0 && <DashboardProyectos proyectos={proyectos} />}

      {proyectos.length === 0 && (
        <section className="card">
          <h3 className="card-title">Empieza con una plantilla</h3>
          <div className="plantillas-auto">
            {PLANTILLAS_PROYECTO.map((t) => (
              <button key={t.nombre} type="button" className="plantilla-auto" onClick={() => crear(t)}>
                <strong>{t.nombre}</strong>
                <span>{t.objetivo}</span>
                <span className="muted">{t.tareas.length} tareas de partida</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="proyectos">
        {activos.map((p) => <ProyectoCard key={p.id} p={p} pendientes={pendientes} hoy={hoy} onCambio={setProyectos} />)}
      </div>

      {proyectos.length > 0 && (
        <details className="card" style={{ marginTop: 16 }}>
          <summary className="card-title" style={{ cursor: 'pointer', margin: 0 }}>Plantillas de proyecto</summary>
          <div className="plantillas-auto" style={{ marginTop: 12 }}>
            {PLANTILLAS_PROYECTO.map((t) => (
              <button key={t.nombre} type="button" className="plantilla-auto" onClick={() => crear(t)}><strong>{t.nombre}</strong><span>{t.objetivo}</span></button>
            ))}
          </div>
        </details>
      )}

      {cerrados.length > 0 && (
        <>
          <h4 className="group-title">Cerrados</h4>
          <div className="proyectos">{cerrados.map((p) => <ProyectoCard key={p.id} p={p} pendientes={pendientes} hoy={hoy} onCambio={setProyectos} />)}</div>
        </>
      )}
    </div>
  )
}
