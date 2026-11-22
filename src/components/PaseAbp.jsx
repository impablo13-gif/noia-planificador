import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { getPlaybookJugadas, getPlaybookCarpetas, getFile } from '../db.js'

// Pase de ABP a pantalla completa para el vestuario: las jugadas elegidas
// para el partido, una a una, con su vídeo si lo tienen. Flechas o clic.
export default function PaseAbp({ ids, onCerrar }) {
  const jugadas = ids.map((id) => getPlaybookJugadas().find((j) => j.id === id)).filter(Boolean)
  const carpetas = getPlaybookCarpetas()
  const [i, setI] = useState(0)
  const [video, setVideo] = useState(null)
  const j = jugadas[i]
  useEffect(() => {
    let url = null
    setVideo(null)
    if (j?.videoSourceType === 'file' && j.videoFileId) getFile(j.videoFileId).then((r) => { if (r) { url = URL.createObjectURL(r.blob); setVideo(url) } })
    else if (j?.videoUrl) setVideo(j.videoUrl)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [j])
  useEffect(() => {
    const k = (e) => { if (e.key === 'ArrowRight') setI((x) => Math.min(jugadas.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); if (e.key === 'Escape') onCerrar() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [jugadas.length, onCerrar])
  if (!j) return null
  return (
    <div className="pase-abp">
      <button type="button" className="pase-abp__cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={22} /></button>
      <div className="pase-abp__titulo">
        <small>{i + 1} / {jugadas.length}{j.carpetaId ? ` · ${carpetas.find((c) => c.id === j.carpetaId)?.nombre || ''}` : ''}</small>
        <h2>{j.nombre}</h2>
      </div>
      <div className="pase-abp__media">
        {video && /^blob:|\.(mp4|webm|mov)(\?|$)/i.test(video) ? <video src={video} controls autoPlay loop muted /> : video ? <a href={video} target="_blank" rel="noreferrer" className="btn btn-primary">Abrir vídeo</a> : <p>{j.descripcion || j.notas || 'Sin vídeo'}</p>}
      </div>
      <button type="button" className="pase-abp__nav pase-abp__nav--izq" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0} aria-label="Anterior"><ChevronLeft size={36} /></button>
      <button type="button" className="pase-abp__nav pase-abp__nav--der" onClick={() => setI((x) => Math.min(jugadas.length - 1, x + 1))} disabled={i === jugadas.length - 1} aria-label="Siguiente"><ChevronRight size={36} /></button>
    </div>
  )
}
