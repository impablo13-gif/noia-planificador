import { useState } from 'react'
import { Plus, Trash2, ListPlus, AlertTriangle } from 'lucide-react'
import { getOrganizacion, updateOrganizacion } from '../db.js'
import { ENTIDADES_CAMPOS, TIPOS_CAMPO, nuevoCampo, normalizarValor, formatearValor, camposIncompletos } from '../camposPersonalizados.js'

export function definicionesDe(entidad, org = getOrganizacion()) {
  return org.camposPersonalizados?.[entidad] || []
}

// Formulario de valores para una entidad. `onChange(campos)` recibe el
// objeto completo ya normalizado.
export function CamposForm({ entidad, valores = {}, onChange, org }) {
  const defs = definicionesDe(entidad, org)
  if (defs.length === 0) return null
  const faltan = camposIncompletos(defs, valores)
  const set = (campo, v) => {
    const n = normalizarValor(campo, v)
    const next = { ...valores }
    if (n === undefined) delete next[campo.id]
    else next[campo.id] = n
    onChange(next)
  }
  return (
    <div className="campos-form">
      {faltan.length > 0 && <p className="aviso aviso--media" style={{ margin: 0 }}><AlertTriangle size={14} /> Faltan campos obligatorios: {faltan.map((c) => c.nombre).join(', ')}</p>}
      <div className="grid cols-2">
        {defs.map((c) => (
          <div key={c.id} className="field">
            <label className="field__label">{c.nombre}{c.obligatorio ? ' *' : ''}</label>
            {c.tipo === 'texto' && <input type="text" value={valores[c.id] ?? ''} onChange={(e) => set(c, e.target.value)} />}
            {c.tipo === 'numero' && <input type="text" inputMode="decimal" value={valores[c.id] ?? ''} onChange={(e) => set(c, e.target.value)} />}
            {c.tipo === 'fecha' && <input type="date" value={valores[c.id] ?? ''} onChange={(e) => set(c, e.target.value)} />}
            {c.tipo === 'casilla' && <label className="range-label"><input type="checkbox" checked={!!valores[c.id]} onChange={(e) => set(c, e.target.checked)} /> Sí</label>}
            {c.tipo === 'selector' && (
              <select value={valores[c.id] ?? ''} onChange={(e) => set(c, e.target.value)}>
                <option value="">—</option>
                {c.opciones.map((o) => <option key={o}>{o}</option>)}
              </select>
            )}
            {c.tipo === 'etiquetas' && (
              <div className="chip-group">
                {c.opciones.map((o) => {
                  const on = (valores[c.id] || []).includes(o)
                  return <button key={o} type="button" className={`chip chip--xs${on ? ' is-active' : ''}`} aria-pressed={on} onClick={() => set(c, on ? (valores[c.id] || []).filter((x) => x !== o) : [...(valores[c.id] || []), o])}>{o}</button>
                })}
              </div>
            )}
            {c.tipo === 'escala' && (
              <div className="escala">
                {Array.from({ length: c.max - c.min + 1 }, (_, i) => c.min + i).map((n) => (
                  <button key={n} type="button" className={`rpe-btn${valores[c.id] === n ? ' is-on' : ''}`} style={{ '--h': `${200 - (n - c.min) * (120 / Math.max(1, c.max - c.min))}`, width: 34, height: 32 }} onClick={() => set(c, valores[c.id] === n ? '' : n)}>{n}</button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// Valores en solo lectura (para fichas y resúmenes).
export function CamposResumen({ entidad, valores = {} }) {
  const defs = definicionesDe(entidad).filter((c) => c.visible)
  if (defs.length === 0) return null
  return (
    <dl className="campos-resumen">
      {defs.map((c) => (
        <div key={c.id}><dt>{c.nombre}</dt><dd>{formatearValor(c, valores[c.id])}</dd></div>
      ))}
    </dl>
  )
}

// Editor de definiciones (Ajustes).
export function CamposEditor({ org, onChange }) {
  const [entidad, setEntidad] = useState('jugador')
  const todas = org.camposPersonalizados || {}
  const defs = todas[entidad] || []
  const guardar = (lista) => onChange(updateOrganizacion({ camposPersonalizados: { ...todas, [entidad]: lista } }))
  const upd = (id, patch) => guardar(defs.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  return (
    <section className="card">
      <h3 className="card-title"><ListPlus size={16} style={{ verticalAlign: -3 }} /> Campos personalizados</h3>
      <p className="section-hint">Añade los datos que tu club necesita y la app no trae. Aparecen en la ficha del jugador (pestaña Campos), en el editor de sesiones y en el post-partido.</p>
      <div className="segmented" style={{ margin: '8px 0 12px' }}>
        {ENTIDADES_CAMPOS.map((e) => <button key={e.id} type="button" className={entidad === e.id ? 'is-active' : ''} onClick={() => setEntidad(e.id)}>{e.label} ({(todas[e.id] || []).length})</button>)}
      </div>
      {defs.length === 0 && <p className="ops-empty">Sin campos propios para {ENTIDADES_CAMPOS.find((e) => e.id === entidad).label.toLowerCase()}.</p>}
      <div className="campos-editor">
        {defs.map((c) => (
          <div key={c.id} className="campos-editor__row">
            <input type="text" value={c.nombre} onChange={(e) => upd(c.id, { nombre: e.target.value })} placeholder="Nombre del campo" aria-label="Nombre del campo" />
            <select value={c.tipo} onChange={(e) => upd(c.id, { tipo: e.target.value })} aria-label="Tipo">
              {TIPOS_CAMPO.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            {(c.tipo === 'selector' || c.tipo === 'etiquetas') && (
              <input type="text" value={c.opciones.join(', ')} onChange={(e) => upd(c.id, { opciones: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="Opciones, separadas por comas" aria-label="Opciones" />
            )}
            {c.tipo === 'escala' && (
              <span className="row" style={{ gap: 4 }}>
                <input type="number" value={c.min} onChange={(e) => upd(c.id, { min: Number(e.target.value) })} style={{ width: 60 }} aria-label="Mínimo" /> a
                <input type="number" value={c.max} onChange={(e) => upd(c.id, { max: Number(e.target.value) })} style={{ width: 60 }} aria-label="Máximo" />
              </span>
            )}
            <label className="range-label"><input type="checkbox" checked={c.obligatorio} onChange={(e) => upd(c.id, { obligatorio: e.target.checked })} /> Obligatorio</label>
            <label className="range-label"><input type="checkbox" checked={c.visible} onChange={(e) => upd(c.id, { visible: e.target.checked })} /> En resumen</label>
            <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${c.nombre || 'campo'}`} onClick={() => window.confirm(`¿Quitar el campo «${c.nombre || 'sin nombre'}»? Los valores ya guardados no se borran, pero dejan de mostrarse.`) && guardar(defs.filter((x) => x.id !== c.id))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={() => guardar([...defs, nuevoCampo()])}><Plus size={14} /> Añadir campo</button>
    </section>
  )
}
