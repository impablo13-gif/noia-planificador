import { useMemo, useState } from 'react'
import { Waypoints, Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { getModeloJuego, updateModeloJuego, getSesiones, getTareas, getPlaybookJugadas, getAnalisisAtalaya, getDocumentos, uid } from '../db.js'
import { etiquetasAtalaya } from '../informesEngine.js'
import { vinculosPrincipio } from '../analisisEquipo.js'
import { clipsTema, mmss } from '../staffVirtual.js'
import { CONTENIDOS_BASE } from '../sesionesEngine.js'

// Principios del modelo como piezas (opcional): con escribir el nombre y unas
// palabras clave, Nexo encuentra solo en qué sesiones, tareas, jugadas y
// etiquetas de vídeo aparece cada uno. No hay que enlazar nada a mano.
export default function PrincipiosModelo({ onNavigate }) {
  const [principios, setPrincipios] = useState(() => getModeloJuego().principios || [])
  const [abierto, setAbierto] = useState(null)
  const [nuevo, setNuevo] = useState({ nombre: '', fase: 'AP', palabras: '' })
  const fuentes = useMemo(() => ({ sesiones: getSesiones(), tareas: getTareas(), jugadas: getPlaybookJugadas(), etiquetas: etiquetasAtalaya(getAnalisisAtalaya()), documentos: getDocumentos(), analisis: getAnalisisAtalaya() }), [])
  const guardar = (lista) => { setPrincipios(lista); updateModeloJuego({ principios: lista }) }
  const hace = (iso) => Math.round((Date.now() - new Date(iso).getTime()) / 86400000)

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h4 style={{ margin: '0 0 4px', fontSize: 14 }}><Waypoints size={14} /> Principios (opcional)</h4>
      <p className="section-hint" style={{ margin: '0 0 10px' }}>Escribe un principio y sus palabras clave: Nexo te dice dónde aparece (sesiones, tareas, jugadas, vídeo) y cuándo se trabajó por última vez.</p>
      {principios.length > 0 && (
        <ul className="princ">
          {principios.map((p) => {
            const v = vinculosPrincipio(p, fuentes)
            const ultima = v.sesiones[0]?.fecha
            const abiertoAqui = abierto === p.id
            return (
              <li key={p.id} className="princ__item">
                <button type="button" className="princ__head" onClick={() => setAbierto(abiertoAqui ? null : p.id)}>
                  <span className="tag-soft">{p.fase}</span>
                  <strong>{p.nombre}</strong>
                  <span className="muted">{v.sesiones.length} sesiones · {v.tareas.length} tareas · {v.jugadas.length} jugadas · {v.etiquetas.length} etiquetas de vídeo{v.documentos.length ? ` · ${v.documentos.length} en tu material` : ''}{ultima ? ` · última vez hace ${hace(ultima)} d` : ' · sin trabajar aún'}</span>
                  {abiertoAqui ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {abiertoAqui && (
                  <div className="princ__cuerpo">
                    {v.sesiones.length > 0 && <p><strong>Sesiones:</strong> {v.sesiones.slice(0, 8).map((s) => `${s.fecha} ${s.titulo || s.objetivo || ''}`.trim()).join(' · ')}</p>}
                    {v.tareas.length > 0 && <p><strong>Tareas:</strong> {v.tareas.slice(0, 8).map((t) => t.nombre).join(' · ')}</p>}
                    {v.jugadas.length > 0 && <p><strong>Jugadas:</strong> {v.jugadas.slice(0, 8).map((j) => j.nombre).join(' · ')}</p>}
                    {v.etiquetas.length > 0 && <p><strong>Etiquetas de Atalaya:</strong> {v.etiquetas.join(' · ')}</p>}
                    {v.etiquetas.length > 0 && (() => { const cl = v.etiquetas.flatMap((e) => clipsTema(fuentes.analisis || [], e, { max: 3 })).slice(0, 6); return cl.length > 0 && <p><strong>Clips:</strong> {cl.map((c) => `${c.analisis} ${mmss(c.t)}`).join(' · ')}</p> })()}
                    {v.documentos.length > 0 && <p><strong>En tu material de formación:</strong> {v.documentos.slice(0, 8).map((d) => `${d.nombre}${d.etiquetas?.[0] ? ` (${d.etiquetas[0]})` : ''}`).join(' · ')}{v.documentos.length > 8 ? ` y ${v.documentos.length - 8} más` : ''}</p>}
                    <div className="row" style={{ gap: 6 }}>
                      <input defaultValue={p.palabras} onBlur={(e) => guardar(principios.map((x) => (x.id === p.id ? { ...x, palabras: e.target.value } : x)))} placeholder="Palabras clave separadas por comas" style={{ flex: 1 }} aria-label="Palabras clave" />
                      {onNavigate && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('tareas')}>Ver tareas</button>}
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar principio" onClick={() => window.confirm(`¿Borrar «${p.nombre}»?`) && guardar(principios.filter((x) => x.id !== p.id))}><Trash2 size={13} /></button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <form className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (!nuevo.nombre.trim()) return; guardar([...principios, { ...nuevo, id: uid(), nombre: nuevo.nombre.trim() }]); setNuevo({ ...nuevo, nombre: '', palabras: '' }) }}>
        <select value={nuevo.fase} onChange={(e) => setNuevo({ ...nuevo, fase: e.target.value })} style={{ width: 'auto' }} aria-label="Fase">
          {CONTENIDOS_BASE.filter((c) => ['AP', 'DP', 'TO', 'TD', 'ABP', '5x4', 'POR'].includes(c.id)).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Principio (p. ej. Fijar y romper)" style={{ flex: '1 1 200px' }} aria-label="Principio" />
        <input value={nuevo.palabras} onChange={(e) => setNuevo({ ...nuevo, palabras: e.target.value })} placeholder="Palabras clave (opcional): fijación, 2x1" style={{ flex: '1 1 200px' }} aria-label="Palabras clave nuevas" />
        <button type="submit" className="btn btn-secondary btn-sm" disabled={!nuevo.nombre.trim()}><Plus size={13} /> Añadir</button>
      </form>
    </div>
  )
}
