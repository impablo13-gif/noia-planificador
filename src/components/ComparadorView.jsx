import { useMemo, useState } from 'react'
import { Scale, X } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import { getPlayers, getPartidosNpa, getAnalisisAtalaya, getAsistencia, getBienestar, disponibilidadDe, getInjuries, DISPONIBILIDAD_ESTADOS } from '../db.js'
import { wellnessScore } from '../bienestarStats.js'
import { construirTabla, formatear, catalogoMetricas } from '../informesEngine.js'

const COLORES = ['#3355d1', '#d9480f', '#0f9d58']
const BASE = ['pj', 'minutos', 'minPorPartido', 'goals', 'assists', 'tiros', 'pctPuerta', 'recoveries', 'turnovers', 'fouls', 'masMenos', 'asis:pct', 'bien:rpe', 'bien:score']
const PORTERO = ['pj', 'minutos', 'saves', 'gkOneVsOne', 'gkInterceptions', 'pctDistribucion', 'gcPista', 'masMenos', 'asis:pct', 'bien:rpe']
const MENOS_ES_MEJOR = new Set(['turnovers', 'fouls', 'gcPista', 'bien:rpe'])

// Comparador: 2 o 3 jugadores lado a lado con los datos que ya existen
// (Quinteto, Atalaya, asistencia, bienestar). Útil para decidir y para
// hablar con el club; no requiere preparar nada.
export default function ComparadorView() {
  const players = useMemo(() => getPlayers(), [])
  const [sel, setSel] = useState(() => players.slice(0, 2).map((p) => p.id))
  const [por40, setPor40] = useState(false)
  const [finales, setFinales] = useState(false)
  const datos = useMemo(() => ({
    partidos: getPartidosNpa(), analisis: getAnalisisAtalaya(), players, asistencia: getAsistencia(),
    bienestar: getBienestar().map((e) => ({ ...e, score: wellnessScore(e) })),
  }), [players])
  const elegidos = sel.map((id) => players.find((p) => p.id === id)).filter(Boolean)
  const todosPorteros = elegidos.length > 0 && elegidos.every((p) => p.posicion === 'Portero')
  const atalaya = catalogoMetricas(datos.analisis).filter((m) => m.fuente === 'atalaya').slice(0, 8).map((m) => m.id)
  const metricas = [...(todosPorteros ? PORTERO : BASE), ...atalaya]
  const tabla = useMemo(() => construirTabla(datos, { metricas, jugadores: sel, agrupar: 'jugador', por40, ...(finales ? { tramos: ['1:3', '2:3'], tramoMin: 5 } : {}) }), [datos, sel, por40, finales, metricas.join()])
  const fila = (id) => tabla.filas.find((f) => f.id === id)
  const inj = getInjuries()

  return (
    <div>
      <PageHeader icon={Scale} title="Comparar jugadores" hint="Hasta 3 jugadores con todos sus datos lado a lado. En verde, el mejor de cada fila." />
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {elegidos.map((p, i) => (
          <span key={p.id} className="cmp-chip" style={{ '--c': COLORES[i] }}>
            {p.nombre}
            <button type="button" aria-label={`Quitar ${p.nombre}`} onClick={() => setSel(sel.filter((x) => x !== p.id))}><X size={12} /></button>
          </span>
        ))}
        {sel.length < 3 && (
          <select value="" onChange={(e) => e.target.value && setSel([...sel, e.target.value])} style={{ width: 'auto' }} aria-label="Añadir jugador">
            <option value="">+ Añadir jugador</option>
            {players.filter((p) => !sel.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.nombre} · {p.posicion}</option>)}
          </select>
        )}
        <label className="range-label"><input type="checkbox" checked={por40} onChange={(e) => setPor40(e.target.checked)} /> Por 40'</label>
        <label className="range-label"><input type="checkbox" checked={finales} onChange={(e) => setFinales(e.target.checked)} /> Solo últimos 5' de cada parte</label>
      </div>

      {elegidos.length < 2 ? <p className="ops-empty">Elige al menos dos jugadores.</p> : (
        <div className="card table-scroll">
          <table className="eval-table ib-tabla cmp-tabla">
            <thead>
              <tr>
                <th />
                {elegidos.map((p, i) => {
                  const d = DISPONIBILIDAD_ESTADOS.find((e) => e.id === disponibilidadDe(p.id, inj).estado)
                  return (
                    <th key={p.id} style={{ borderBottom: `3px solid ${COLORES[i]}` }}>
                      <span className="cmp-head"><PlayerAvatar fileId={p.fotoFileId} size="sm" /> <span><strong>{p.nombre}</strong><br /><span className="muted">{p.posicion}{p.dorsal !== '' && p.dorsal != null ? ` · ${p.dorsal}` : ''} · <span style={{ color: d?.color }}>{d?.label}</span></span></span></span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {tabla.columnas.map((c) => {
                const vals = elegidos.map((p) => fila(p.id)?.valores[c.id])
                const nums = vals.filter((v) => typeof v === 'number')
                const mejor = nums.length > 1 && new Set(nums).size > 1 ? (MENOS_ES_MEJOR.has(c.id) ? Math.min(...nums) : Math.max(...nums)) : null
                const maxAbs = Math.max(1, ...nums.map(Math.abs))
                return (
                  <tr key={c.id}>
                    <td>{c.label}</td>
                    {vals.map((v, i) => (
                      <td key={i} className={`num${v != null && v === mejor ? ' cmp-mejor' : ''}`}>
                        <span className="cmp-val"><span className="cmp-bar" style={{ width: `${(Math.abs(v ?? 0) / maxAbs) * 100}%`, background: COLORES[i] }} />{formatear(v, c.fmt)}</span>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {tabla.notas.map((n, i) => <p key={i} className="muted" style={{ fontSize: 12 }}>{n}</p>)}
        </div>
      )}
    </div>
  )
}
