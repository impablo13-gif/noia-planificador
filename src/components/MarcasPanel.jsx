import { useEffect, useState } from 'react'
import { Play, Pause, Download, Copy, Check, Trash2, RotateCcw } from 'lucide-react'
import { TIPOS_MARCA, segundosDeParte, formatoMinuto, marcasACsv, marcasATexto } from '../marcas.js'

// Marcas rápidas en el banquillo (tablet): un toque guarda el minuto de la
// jugada para buscarla después en el vídeo (Atalaya o cualquier editor).
export default function MarcasPanel({ match, onMatchPatch }) {
  const marcas = match.marcas || []
  const [reloj, setReloj] = useState(() => match.relojMarcas || { parte: 1, inicio: null, acumulado: 0 })
  const [ahora, setAhora] = useState(Date.now())
  const [nota, setNota] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!reloj.inicio) return undefined
    const id = setInterval(() => setAhora(Date.now()), 500)
    return () => clearInterval(id)
  }, [reloj.inicio])

  const seg = segundosDeParte(reloj, ahora)

  function guardarReloj(next) {
    setReloj(next)
    onMatchPatch({ relojMarcas: next })
  }

  function toggle() {
    if (reloj.inicio) guardarReloj({ ...reloj, inicio: null, acumulado: segundosDeParte(reloj, Date.now()) })
    else guardarReloj({ ...reloj, inicio: Date.now() })
  }

  function marcar(tipo) {
    onMatchPatch({ marcas: [...marcas, { id: `${Date.now()}`, parte: reloj.parte, segundo: segundosDeParte(reloj, Date.now()), tipo, nota: nota.trim() }] })
    setNota('')
  }

  function descargarCsv() {
    const blob = new Blob(['﻿', marcasACsv(marcas)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `marcas-${match.date}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="jornada-grid">
      <section className="card" style={{ marginTop: 0 }}>
        <div className="marcas-reloj">
          <div className="segmented">
            {[1, 2].map((p) => (
              <button key={p} type="button" className={reloj.parte === p ? 'is-active' : ''} onClick={() => guardarReloj({ parte: p, inicio: null, acumulado: 0 })}>{p}ª parte</button>
            ))}
          </div>
          <span className="marcas-reloj__t">{formatoMinuto(seg)}</span>
          <button type="button" className="crono-btn crono-btn--main" style={{ width: 60, height: 60 }} onClick={toggle} aria-label={reloj.inicio ? 'Parar reloj' : 'Arrancar reloj'}>
            {reloj.inicio ? <Pause size={24} /> : <Play size={24} />}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => guardarReloj({ ...reloj, inicio: null, acumulado: 0 })}><RotateCcw size={13} /> Reiniciar parte</button>
        </div>
        <p className="section-hint">Arranca y para el reloj con el del partido (tiempo efectivo). Ajusta la parte antes de empezar la segunda.</p>
        <input type="text" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota opcional para la próxima marca (dorsal, qué pasó…)" style={{ marginBottom: 10 }} />
        <div className="marcas-botones">
          {TIPOS_MARCA.map((t) => (
            <button key={t.id} type="button" className="marca-btn" style={{ background: t.color }} onClick={() => marcar(t.id)}>{t.label}</button>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginTop: 0 }}>
        <div className="row spread">
          <h3 className="card-title" style={{ margin: 0 }}>Marcas ({marcas.length})</h3>
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-ghost btn-sm" disabled={!marcas.length} onClick={async () => { await navigator.clipboard.writeText(marcasATexto(marcas)).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check size={13} /> : <Copy size={13} />} Texto</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={!marcas.length} onClick={descargarCsv}><Download size={13} /> CSV</button>
          </div>
        </div>
        {marcas.length === 0 && <p className="ops-empty">Pulsa un botón cuando pase algo: se guarda el minuto.</p>}
        <ul className="pf-list" style={{ marginTop: 10 }}>
          {[...marcas].sort((a, b) => a.parte - b.parte || a.segundo - b.segundo).map((m) => {
            const t = TIPOS_MARCA.find((x) => x.id === m.tipo)
            return (
              <li key={m.id} className="row spread">
                <span><strong>{m.parte}ª {formatoMinuto(m.segundo)}</strong> <span className="tag-soft" style={{ background: t?.color, color: '#fff' }}>{t?.label}</span>{m.nota ? ` ${m.nota}` : ''}</span>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar marca" onClick={() => onMatchPatch({ marcas: marcas.filter((x) => x.id !== m.id) })}><Trash2 size={12} /></button>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
