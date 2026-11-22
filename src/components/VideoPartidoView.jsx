import { useMemo, useRef, useState } from 'react'
import { Film, FolderOpen, Flag, Play, ListVideo, Square } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getPartidosNpa, getAnalisisAtalaya, getVideoInicios, setVideoInicios } from '../db.js'
import { tiemposVideo } from '../futsalPro.js'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const ANTES = 5
const DESPUES = 6

// Vídeo del partido dentro de Nexo: abres el archivo (no se copia ni se
// sube: se reproduce desde tu disco), marcas cuándo empieza cada parte (o se
// toma del análisis de Atalaya) y saltas al minuto de cada acción de Quinteto.
export default function VideoPartidoView() {
  const partidos = useMemo(() => getPartidosNpa().sort((a, b) => (a.date < b.date ? 1 : -1)), [])
  const [id, setId] = useState(partidos[0]?.id || '')
  const [src, setSrc] = useState(null)
  const [nombreVideo, setNombreVideo] = useState('')
  const [inicios, setIni] = useState(() => getVideoInicios())
  const [filtro, setFiltro] = useState('')
  const [lista, setLista] = useState(null)
  const video = useRef(null)
  const m = partidos.find((p) => p.id === id)
  const atalaya = getAnalisisAtalaya().find((a) => a.partidoId === id && a.inicios)
  const ini = inicios[id] || atalaya?.inicios || null
  const acciones = m && ini?.[1] != null ? tiemposVideo(m, { 1: ini[1], 2: ini[2] ?? null }) : []
  const tipos = [...new Set(acciones.map((a) => a.tipo))]
  const visibles = acciones.filter((a) => !filtro || a.tipo === filtro)

  function abrir(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (src) URL.revokeObjectURL(src)
    setSrc(URL.createObjectURL(f))
    setNombreVideo(f.name)
  }
  const marcar = (h) => { if (!video.current) return; setIni(setVideoInicios(id, { [h]: Math.round(video.current.currentTime) })) }
  const ir = (t) => { if (!video.current) return; video.current.currentTime = Math.max(0, t - ANTES); video.current.play() }
  function reproducirLista() {
    const cola = visibles.map((a) => a.video)
    if (!cola.length || !video.current) return
    setLista({ cola, i: 0 })
    ir(cola[0])
  }
  function alAvanzar() {
    if (!lista || !video.current) return
    if (video.current.currentTime >= lista.cola[lista.i] + DESPUES) {
      const i = lista.i + 1
      if (i >= lista.cola.length) { video.current.pause(); setLista(null); return }
      setLista({ ...lista, i })
      ir(lista.cola[i])
    }
  }

  return (
    <div>
      <PageHeader icon={Film} title="Vídeo del partido" hint="Abre el vídeo desde tu ordenador (no se copia ni se sube), marca el inicio de cada parte y salta al minuto de cada gol, tiro o pérdida registrados en Quinteto.">
        <select value={id} onChange={(e) => { setId(e.target.value); setLista(null) }} style={{ width: 'auto' }} aria-label="Partido">{partidos.map((p) => <option key={p.id} value={p.id}>{p.date} · {p.rivalName} {p.teamGoals}-{p.rivalScore}</option>)}</select>
        <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}><FolderOpen size={14} /> {src ? 'Cambiar vídeo' : 'Abrir vídeo'}<input type="file" accept="video/*" hidden onChange={abrir} /></label>
      </PageHeader>
      {partidos.length === 0 ? <p className="ops-empty">Importa partidos de Quinteto para enlazar sus acciones con el vídeo.</p> : (
        <div className="vp-layout">
          <section className="card" style={{ marginTop: 0 }}>
            {src ? <video ref={video} src={src} controls className="vp-video" onTimeUpdate={alAvanzar} /> : <div className="vp-vacio"><Film size={36} /><p>Abre el archivo del vídeo de este partido.</p></div>}
            {src && <p className="muted" style={{ fontSize: 12 }}>{nombreVideo}</p>}
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!src} onClick={() => marcar(1)}><Flag size={13} /> Aquí empieza la 1ª parte{ini?.[1] != null ? ` (${mmss(ini[1])})` : ''}</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!src} onClick={() => marcar(2)}><Flag size={13} /> Aquí empieza la 2ª parte{ini?.[2] != null ? ` (${mmss(ini[2])})` : ''}</button>
              {atalaya && !inicios[id] && <span className="muted" style={{ fontSize: 12 }}>Inicios tomados de Atalaya.</span>}
            </div>
          </section>
          <section className="card" style={{ marginTop: 0 }}>
            <div className="row spread" style={{ gap: 6, flexWrap: 'wrap' }}>
              <strong><ListVideo size={14} /> Acciones ({visibles.length})</strong>
              <select value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ width: 'auto' }} aria-label="Tipo de acción"><option value="">Todas</option>{tipos.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
            {ini?.[1] == null ? <p className="muted" style={{ fontSize: 13 }}>Pon el vídeo en el saque inicial y pulsa «Aquí empieza la 1ª parte» (y lo mismo con la 2ª). Se guarda para la próxima vez.</p> : (
              <>
                <button type="button" className="btn btn-ghost btn-sm" disabled={!src || !visibles.length} onClick={lista ? () => { setLista(null); video.current?.pause() } : reproducirLista}>{lista ? <><Square size={13} /> Parar lista</> : <><Play size={13} /> Ver todas seguidas</>}</button>
                <ul className="vp-acciones">
                  {visibles.map((a, i) => (
                    <li key={i}><button type="button" disabled={!src} className={lista && lista.cola[lista.i] === a.video ? 'is-on' : ''} onClick={() => { setLista(null); ir(a.video) }}><strong>{mmss(a.video)}</strong> {a.tipo}{a.detalle ? <span className="muted"> · {a.detalle}</span> : null}</button></li>
                  ))}
                </ul>
                {ini?.[2] == null && <p className="muted" style={{ fontSize: 12 }}>Falta el inicio de la 2ª parte para situar sus acciones.</p>}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
