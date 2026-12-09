import { useState } from 'react'
import { Lightbulb, X, ChevronDown, ChevronUp, EyeOff } from 'lucide-react'
import { moduloActivo, setModuloActivo, filtrarDescartadas, descartar } from '../sugerencias.js'

// Lista discreta de sugerencias: plegada si hay muchas, cada una con
// «descartar» y, si quiere, un botón de acción. El módulo entero se puede
// apagar. Si no hay nada que sugerir, no ocupa sitio.
export default function SugerenciasPanel({ modulo, titulo = 'Sugerencias', items, max = 3 }) {
  const [, setVer] = useState(0)
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(() => moduloActivo(modulo))
  if (!activo) {
    return (
      <p className="sug-off muted">
        Sugerencias de «{titulo}» apagadas. <button type="button" className="link-btn" onClick={() => { setModuloActivo(modulo, true); setActivo(true) }}>Encender</button>
      </p>
    )
  }
  const visibles = filtrarDescartadas(items || [])
  if (!visibles.length) return null
  const mostradas = abierto ? visibles : visibles.slice(0, max)
  return (
    <section className="sug">
      <div className="sug__head">
        <span><Lightbulb size={14} /> {titulo} <span className="muted">· opcionales</span></span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setModuloActivo(modulo, false); setActivo(false) }} title="No volver a mostrar estas sugerencias"><EyeOff size={12} /> Apagar</button>
      </div>
      <ul>
        {mostradas.map((s) => (
          <li key={s.clave} className={`sug__item sug__item--${s.nivel || 'info'}`}>
            <span className="sug__texto">{s.texto}{s.detalle && <span className="muted"> {s.detalle}</span>}</span>
            {s.accion && <button type="button" className="btn btn-secondary btn-sm" onClick={() => { s.accion.fn(); setVer((v) => v + 1) }}>{s.accion.label}</button>}
            <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Descartar" title="Descartar" onClick={() => { descartar(s.clave); setVer((v) => v + 1) }}><X size={13} /></button>
          </li>
        ))}
      </ul>
      {visibles.length > max && (
        <button type="button" className="link-btn" onClick={() => setAbierto((a) => !a)}>
          {abierto ? <><ChevronUp size={12} /> Ver menos</> : <><ChevronDown size={12} /> Ver {visibles.length - max} más</>}
        </button>
      )}
    </section>
  )
}
