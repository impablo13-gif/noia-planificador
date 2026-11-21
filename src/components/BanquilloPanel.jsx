import { useState } from 'react'
import { Minus, Plus, Hand, StickyNote, Trash2 } from 'lucide-react'
import { getMatches, updateMatch } from '../db.js'
import { DictadoBoton } from './IaComponents.jsx'

const VACIO = { faltas: { 1: 0, 2: 0 }, tm: { 1: false, 2: false }, notas: [] }

// Banquillo (tablet, día de partido): faltas acumuladas, tiempo muerto y
// notas rápidas por parte. Las notas aparecen luego en el post-partido.
// Todo opcional: si no se toca, no pasa nada. Las estadísticas siguen en
// Quinteto.
export default function BanquilloPanel({ matchId }) {
  const [match, setMatch] = useState(() => getMatches().find((m) => m.id === matchId))
  const [parte, setParte] = useState(1)
  const [nota, setNota] = useState('')
  if (!match) return null
  const b = { ...VACIO, ...(match.banquillo || {}) }
  const guardar = (patch) => {
    updateMatch(match.id, { banquillo: { ...b, ...patch } })
    setMatch(getMatches().find((m) => m.id === matchId))
  }
  const faltas = b.faltas[parte] || 0
  const anotar = () => {
    if (!nota.trim()) return
    guardar({ notas: [...b.notas, { id: Date.now().toString(36), parte, texto: nota.trim(), hora: new Date().toTimeString().slice(0, 5) }] })
    setNota('')
  }
  return (
    <section className="banq">
      <div className="segmented">
        {[1, 2].map((p) => <button key={p} type="button" className={parte === p ? 'is-active' : ''} onClick={() => setParte(p)}>{p}ª parte</button>)}
      </div>
      <div className="banq__faltas">
        <span className="muted">Faltas</span>
        <button type="button" className="btn btn-secondary btn-icon" aria-label="Quitar falta" onClick={() => guardar({ faltas: { ...b.faltas, [parte]: Math.max(0, faltas - 1) } })}><Minus size={18} /></button>
        <strong className={faltas >= 5 ? 'neg' : faltas === 4 ? 'banq__aviso' : ''}>{faltas}</strong>
        <button type="button" className="btn btn-primary btn-icon" aria-label="Sumar falta" onClick={() => guardar({ faltas: { ...b.faltas, [parte]: faltas + 1 } })}><Plus size={18} /></button>
        {faltas >= 5 && <span className="neg" style={{ fontSize: 12.5 }}>La siguiente: doble penalti</span>}
      </div>
      <button type="button" className={`btn ${b.tm[parte] ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => guardar({ tm: { ...b.tm, [parte]: !b.tm[parte] } })}><Hand size={15} /> Tiempo muerto {b.tm[parte] ? 'usado' : 'disponible'}</button>
      <form className="banq__nota" onSubmit={(e) => { e.preventDefault(); anotar() }}>
        <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota rápida (cambio, ajuste, idea para el descanso…)" aria-label="Nota rápida" />
        <DictadoBoton onTexto={(t) => setNota((n) => `${n} ${t}`.trim())} />
        <button type="submit" className="btn btn-primary btn-sm"><StickyNote size={14} /> Anotar</button>
      </form>
      {b.notas.length > 0 && (
        <ul className="banq__notas">
          {b.notas.map((n) => (
            <li key={n.id}><span className="muted">{n.parte}ª · {n.hora}</span> {n.texto} <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar nota" onClick={() => guardar({ notas: b.notas.filter((x) => x.id !== n.id) })}><Trash2 size={12} /></button></li>
          ))}
        </ul>
      )}
    </section>
  )
}
