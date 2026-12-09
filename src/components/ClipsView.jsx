import { useMemo, useState } from 'react'
import { Clapperboard, Copy, Check } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getAnalisisAtalaya, getPlayers } from '../db.js'
import { etiquetasAtalaya } from '../informesEngine.js'
import { clipsTema, mmss } from '../staffVirtual.js'

// Clips para la charla: las jugadas de un tema (etiqueta de Atalaya), con el
// minuto de vídeo para abrirlas directamente en Atalaya.
export default function ClipsView() {
  const analisis = useMemo(() => getAnalisisAtalaya(), [])
  const players = useMemo(() => getPlayers(), [])
  const etiquetas = etiquetasAtalaya(analisis)
  const [etq, setEtq] = useState(etiquetas[0] || '')
  const [jug, setJug] = useState('')
  const [max, setMax] = useState(5)
  const [copiado, setCopiado] = useState(false)
  const clips = clipsTema(analisis, etq, { playerId: jug || null, max })
  const nombre = (id) => players.find((p) => p.id === id)?.nombre || ''
  const texto = clips.map((c, i) => `${i + 1}. ${c.analisis} · vídeo ${mmss(c.t)}${c.h ? ` (${c.h}ª parte, min ${mmss(c.o)})` : ''}${c.p.length ? ` · ${c.p.map(nombre).join(', ')}` : ''}`).join('\n')
  return (
    <div>
      <PageHeader icon={Clapperboard} title="Clips para la charla" hint="Elige un tema y Nexo te da la lista de jugadas con su minuto en el vídeo para abrirlas en Atalaya." />
      {etiquetas.length === 0 ? <p className="ops-empty">Importa análisis de Atalaya (Herramientas) para tener clips por etiqueta.</p> : (
        <section className="card">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <select value={etq} onChange={(e) => setEtq(e.target.value)} style={{ width: 'auto' }} aria-label="Tema">{etiquetas.map((e) => <option key={e}>{e}</option>)}</select>
            <select value={jug} onChange={(e) => setJug(e.target.value)} style={{ width: 'auto' }} aria-label="Jugador"><option value="">Todos los jugadores</option>{players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
            <select value={max} onChange={(e) => setMax(Number(e.target.value))} style={{ width: 'auto' }} aria-label="Cuántos">{[3, 5, 8, 12].map((n) => <option key={n} value={n}>{n} clips</option>)}</select>
            <button type="button" className="btn btn-ghost btn-sm" disabled={!clips.length} onClick={async () => { await navigator.clipboard.writeText(`${etq}\n${texto}`).catch(() => {}); setCopiado(true); setTimeout(() => setCopiado(false), 1500) }}>{copiado ? <Check size={13} /> : <Copy size={13} />} Copiar lista</button>
          </div>
          {clips.length === 0 ? <p className="ops-empty" style={{ marginTop: 10 }}>Sin jugadas con ese filtro (si el análisis se importó antes de esta versión, vuelve a importarlo para tener los minutos).</p> : (
            <ol className="clips">
              {clips.map((c, i) => <li key={i}><strong>{mmss(c.t)}</strong> <span className="muted">{c.analisis}{c.h ? ` · ${c.h}ª parte, min ${mmss(c.o)}` : ''}</span>{c.p.length ? ` · ${c.p.map(nombre).join(', ')}` : ''}</li>)}
            </ol>
          )}
        </section>
      )}
    </div>
  )
}
