import { useState } from 'react'
import { Zap, Plus, Trash2, Play, FlaskConical, History } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getAutomatizaciones, saveAutomatizaciones, uid } from '../db.js'
import { DISPARADORES, PLANTILLAS_AUTOMATIZACION } from '../automatizaciones.js'
import { simularAutomatizaciones, ejecutarAutomatizaciones } from '../automatizacionesRunner.js'
import { PRIORIDADES } from '../pendientes.js'

// Automatizaciones: reglas que crean tareas solas en el momento justo (una
// sola vez cada una). Se ejecutan al abrir la app y cada 30 minutos.
export default function AutomatizacionesView() {
  const [datos, setDatos] = useState(getAutomatizaciones)
  const [prueba, setPrueba] = useState(null)
  const [msg, setMsg] = useState('')

  const guardar = (next) => setDatos(saveAutomatizaciones(next))
  const setRegla = (id, patch) => guardar({ ...datos, reglas: datos.reglas.map((r) => (r.id === id ? { ...r, ...patch } : r)) })
  const añadir = (base) => guardar({ ...datos, reglas: [...datos.reglas, { id: uid(), activa: true, nombre: base.nombre, disparador: base.disparador, valor: base.valor ?? DISPARADORES.find((d) => d.id === base.disparador)?.def ?? null, titulo: base.titulo, prioridad: base.prioridad || 'media' }] })
  const nombreRegla = (id) => datos.reglas.find((r) => r.id === id)?.nombre || 'Regla eliminada'

  return (
    <div>
      <PageHeader icon={Zap} title="Automatizaciones" hint="Reglas que crean tareas en Mi Nexo en el momento justo y nunca dos veces. Se revisan al abrir la app y cada 30 minutos.">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPrueba(simularAutomatizaciones())}><FlaskConical size={14} /> Probar</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => { const n = ejecutarAutomatizaciones(); setDatos(getAutomatizaciones()); setPrueba(null); setMsg(n ? `${n} tarea${n === 1 ? '' : 's'} creada${n === 1 ? '' : 's'} en Mi Nexo` : 'Nada que hacer ahora mismo'); setTimeout(() => setMsg(''), 2500) }}><Play size={14} /> Ejecutar ahora</button>
      </PageHeader>
      {msg && <div className="toast-inline" role="status">{msg}</div>}

      {prueba && (
        <section className="card sesion-editor">
          <h3 className="card-title">Si se ejecutaran ahora, crearían:</h3>
          {prueba.length === 0 ? <p className="ops-empty">Nada (o ya se hizo antes).</p> : (
            <ul className="pf-list">{prueba.map((a) => <li key={a.clave}><strong>{a.titulo}</strong> <span className="muted">· {a.fecha || 'sin fecha'} · {nombreRegla(a.reglaId)}</span></li>)}</ul>
          )}
        </section>
      )}

      <section className="card">
        <h3 className="card-title">Mis reglas ({datos.reglas.length})</h3>
        {datos.reglas.length === 0 && <p className="ops-empty">Ninguna todavía. Empieza por una plantilla de abajo.</p>}
        <div className="reglas">
          {datos.reglas.map((r) => {
            const disp = DISPARADORES.find((d) => d.id === r.disparador)
            return (
              <div key={r.id} className={`regla${r.activa ? '' : ' is-off'}`}>
                <label className="switch" title={r.activa ? 'Activa' : 'Desactivada'}>
                  <input type="checkbox" checked={r.activa} onChange={(e) => setRegla(r.id, { activa: e.target.checked })} aria-label={`Activar ${r.nombre}`} />
                  <span />
                </label>
                <div className="regla__cuerpo">
                  <input type="text" className="regla__nombre" value={r.nombre} onChange={(e) => setRegla(r.id, { nombre: e.target.value })} aria-label="Nombre de la regla" />
                  <div className="regla__fila">
                    <span className="muted">Cuando</span>
                    <select value={r.disparador} onChange={(e) => setRegla(r.id, { disparador: e.target.value, valor: DISPARADORES.find((d) => d.id === e.target.value)?.def ?? null })} aria-label="Disparador">
                      {DISPARADORES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                    </select>
                    {disp?.param && <label className="range-label">{disp.paramLabel} <input type="number" min={1} value={r.valor ?? ''} onChange={(e) => setRegla(r.id, { valor: Number(e.target.value) })} style={{ width: 70 }} /></label>}
                  </div>
                  <div className="regla__fila">
                    <span className="muted">crear tarea</span>
                    <input type="text" value={r.titulo} onChange={(e) => setRegla(r.id, { titulo: e.target.value })} aria-label="Título de la tarea" style={{ flex: 1 }} />
                    <select value={r.prioridad} onChange={(e) => setRegla(r.id, { prioridad: e.target.value })} aria-label="Prioridad" style={{ width: 'auto' }}>
                      {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>En el título puedes usar {'{rival}'} y {'{fecha}'}.</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => window.confirm(`¿Eliminar la regla «${r.nombre}»?`) && guardar({ ...datos, reglas: datos.reglas.filter((x) => x.id !== r.id) })} aria-label={`Eliminar ${r.nombre}`}><Trash2 size={13} /></button>
              </div>
            )
          })}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => añadir({ nombre: 'Nueva regla', disparador: 'semanal', titulo: 'Tarea semanal', prioridad: 'media' })}><Plus size={13} /> Regla en blanco</button>
      </section>

      <section className="card">
        <h3 className="card-title">Plantillas</h3>
        <div className="plantillas-auto">
          {PLANTILLAS_AUTOMATIZACION.map((p) => {
            const ya = datos.reglas.some((r) => r.nombre === p.nombre)
            return (
              <button key={p.nombre} type="button" className="plantilla-auto" disabled={ya} onClick={() => añadir(p)}>
                <strong>{p.nombre}</strong>
                <span>{DISPARADORES.find((d) => d.id === p.disparador)?.label}{p.valor ? ` (${p.valor})` : ''} → «{p.titulo}»</span>
                <span className="muted">{ya ? 'Ya añadida' : 'Añadir'}</span>
              </button>
            )
          })}
        </div>
      </section>

      {datos.historial.length > 0 && (
        <section className="card">
          <h3 className="card-title"><History size={15} style={{ verticalAlign: -2 }} /> Historial</h3>
          <ul className="pf-list">
            {datos.historial.slice(0, 20).map((h, i) => <li key={i}><span className="muted">{h.at.slice(0, 16).replace('T', ' ')}</span> · <strong>{h.titulo}</strong> <span className="muted">({nombreRegla(h.reglaId)})</span></li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
