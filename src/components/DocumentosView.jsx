import { useEffect, useMemo, useRef, useState } from 'react'
import { FolderOpen, Upload, Link2, Trash2, Search, FileText, ExternalLink, Download, AlertTriangle, Paperclip } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import IndiceCarpetas from './IndiceCarpetas.jsx'
import DashboardDocumentos from './DashboardDocumentos.jsx'
import { getDocumentos, saveDocumento, removeDocumento, saveFile, getFile, deleteFile, getOpponents, getMatches, getPlayers, getTrainingOverrides, getTareas } from '../db.js'
import { CARPETAS_POR_DEFECTO, adjuntosDeLaApp, filtrarDocumentos, documentosPorCaducar } from '../documentos.js'
import { toISODate } from '../dateUtils.js'

async function abrirArchivo(fileId, descargar = false) {
  const rec = await getFile(fileId)
  if (!rec) {
    window.alert('No se encuentra el archivo en este navegador (¿viene de otra copia?).')
    return
  }
  const url = URL.createObjectURL(rec.blob)
  if (descargar) {
    const a = document.createElement('a')
    a.href = url
    a.download = rec.name || 'documento'
    a.click()
  } else window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

function NombreArchivo({ fileId }) {
  const [n, setN] = useState('…')
  useEffect(() => {
    let vivo = true
    getFile(fileId).then((r) => vivo && setN(r?.name || 'archivo no disponible'))
    return () => { vivo = false }
  }, [fileId])
  return <span>{n}</span>
}

// Documentos del equipo: archivo propio con carpetas y etiquetas, y el índice
// de todo lo que ya está adjuntado en otras secciones.
export default function DocumentosView({ onNavigate }) {
  const [docs, setDocs] = useState(getDocumentos)
  const [filtro, setFiltro] = useState({ texto: '', carpeta: '', etiqueta: '' })
  const [nuevo, setNuevo] = useState(null)
  const [vista, setVista] = useState('propios')
  const fileRef = useRef(null)
  const hoy = toISODate(new Date())
  const adjuntos = useMemo(() => adjuntosDeLaApp({ opponents: getOpponents(), matches: getMatches(), players: getPlayers(), overrides: getTrainingOverrides(), tareas: getTareas() }), [])
  const etiquetas = [...new Set(docs.flatMap((d) => d.etiquetas || []))].sort()
  const lista = filtrarDocumentos(docs, filtro)
  const caducan = documentosPorCaducar(docs, hoy)
  const porCarpeta = CARPETAS_POR_DEFECTO.map((c) => ({ c, n: docs.filter((d) => d.carpeta === c).length }))

  async function elegirArchivo(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const fileId = await saveFile(file)
    setNuevo({ nombre: file.name.replace(/\.[^.]+$/, ''), carpeta: filtro.carpeta || CARPETAS_POR_DEFECTO[0], etiquetas: [], fileId, url: '', fecha: hoy, caduca: '', notas: '' })
  }

  function guardar() {
    if (!nuevo.nombre.trim() || (!nuevo.fileId && !/^https?:\/\//i.test(nuevo.url.trim()))) return
    setDocs(saveDocumento({ ...nuevo, nombre: nuevo.nombre.trim(), url: nuevo.url.trim() }))
    setNuevo(null)
  }

  async function cancelarNuevo() {
    if (nuevo?.fileId) await deleteFile(nuevo.fileId)
    setNuevo(null)
  }

  async function borrar(d) {
    if (!window.confirm(`¿Borrar «${d.nombre}»? ${d.fileId ? 'El archivo se elimina de este navegador.' : ''}`)) return
    if (d.fileId) await deleteFile(d.fileId)
    setDocs(removeDocumento(d.id))
  }

  return (
    <div>
      <PageHeader icon={FolderOpen} title="Documentos" hint="Actas, licencias, horarios, seguros, metodología… con carpetas, etiquetas y caducidad. Todo se guarda en este navegador y entra en la copia de seguridad.">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNuevo({ nombre: '', carpeta: filtro.carpeta || CARPETAS_POR_DEFECTO[0], etiquetas: [], fileId: null, url: '', fecha: hoy, caduca: '', notas: '' })}><Link2 size={14} /> Enlace</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Subir archivo</button>
        <input ref={fileRef} type="file" onChange={elegirArchivo} style={{ display: 'none' }} />
      </PageHeader>

      <DashboardDocumentos docs={docs} adjuntos={adjuntos} hoy={hoy} />

      {caducan.length > 0 && (
        <div className="aviso aviso--media" style={{ marginBottom: 14 }}>
          <AlertTriangle size={15} className="aviso__icon" />
          <div className="aviso__body"><strong>Documentos que caducan</strong><p className="aviso__consejo">{caducan.map((d) => `${d.nombre} (${d.dias < 0 ? `caducó hace ${-d.dias} días` : `en ${d.dias} días`})`).join(' · ')}</p></div>
        </div>
      )}

      {nuevo && (
        <section className="card sesion-editor">
          <div className="grid cols-3">
            <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Nombre</label><input autoFocus value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></div>
            <div className="field"><label className="field__label">Carpeta</label><select value={nuevo.carpeta} onChange={(e) => setNuevo({ ...nuevo, carpeta: e.target.value })}>{CARPETAS_POR_DEFECTO.map((c) => <option key={c}>{c}</option>)}</select></div>
            {!nuevo.fileId && <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Enlace</label><input type="url" value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value })} placeholder="https://… (Drive, federación, vídeo…)" /></div>}
            {nuevo.fileId && <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Archivo</label><span className="row" style={{ gap: 6 }}><Paperclip size={14} /> <NombreArchivo fileId={nuevo.fileId} /></span></div>}
            <div className="field"><label className="field__label">Caduca <span className="field__optional">(opcional)</span></label><input type="date" value={nuevo.caduca} onChange={(e) => setNuevo({ ...nuevo, caduca: e.target.value })} /></div>
            <div className="field" style={{ gridColumn: 'span 2' }}><label className="field__label">Etiquetas</label><input value={nuevo.etiquetas.join(', ')} onChange={(e) => setNuevo({ ...nuevo, etiquetas: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="Separadas por comas" /></div>
            <div className="field"><label className="field__label">Fecha</label><input type="date" value={nuevo.fecha} onChange={(e) => setNuevo({ ...nuevo, fecha: e.target.value })} /></div>
          </div>
          <div className="field"><label className="field__label">Notas</label><input value={nuevo.notas} onChange={(e) => setNuevo({ ...nuevo, notas: e.target.value })} /></div>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={cancelarNuevo}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={guardar}>Guardar</button>
          </div>
        </section>
      )}

      <div className="docs-layout">
        <aside className="card docs-folders" style={{ marginTop: 0 }}>
          <div className="segmented" style={{ marginBottom: 10 }}>
            <button type="button" className={vista === 'propios' ? 'is-active' : ''} onClick={() => setVista('propios')}>Mis documentos</button>
            <button type="button" className={vista === 'adjuntos' ? 'is-active' : ''} onClick={() => setVista('adjuntos')}>En la app ({adjuntos.length})</button>
            <button type="button" className={vista === 'disco' ? 'is-active' : ''} onClick={() => setVista('disco')}>En mi ordenador</button>
          </div>
          {vista === 'propios' && (
            <ul className="folder-list">
              <li><button type="button" className={!filtro.carpeta ? 'is-active' : ''} onClick={() => setFiltro({ ...filtro, carpeta: '' })}><FolderOpen size={14} /> Todas <span>{docs.length}</span></button></li>
              {porCarpeta.map(({ c, n }) => <li key={c}><button type="button" className={filtro.carpeta === c ? 'is-active' : ''} onClick={() => setFiltro({ ...filtro, carpeta: c })}><FolderOpen size={14} /> {c} <span>{n}</span></button></li>)}
            </ul>
          )}
          {vista === 'propios' && etiquetas.length > 0 && (
            <>
              <h4 className="group-title">Etiquetas</h4>
              <div className="chip-group">{etiquetas.map((t) => <button key={t} type="button" className={`chip${filtro.etiqueta === t ? ' is-active' : ''}`} onClick={() => setFiltro({ ...filtro, etiqueta: filtro.etiqueta === t ? '' : t })}>{t}</button>)}</div>
            </>
          )}
          {vista === 'adjuntos' && <p className="section-hint">Archivos que ya subiste en Rivales, partidos, sesiones, fichas y tareas. Se gestionan desde su sección.</p>}
        </aside>

        <section className="card" style={{ marginTop: 0 }}>
          {vista === 'propios' ? (
            <>
              <div className="input-icon" style={{ marginBottom: 10 }}><Search size={14} /><input value={filtro.texto} onChange={(e) => setFiltro({ ...filtro, texto: e.target.value })} placeholder="Buscar documentos" aria-label="Buscar documentos" /></div>
              {lista.length === 0 && <p className="ops-empty">{docs.length ? 'Nada coincide con el filtro.' : 'Sube el primer documento (acta, licencia, horario de pabellón…).'}</p>}
              <ul className="doc-rows">
                {lista.map((d) => (
                  <li key={d.id} className="doc-row">
                    <div className="doc-row__icon">{d.fileId ? <FileText size={18} /> : <Link2 size={18} />}</div>
                    <div className="doc-row__main">
                      <strong>{d.nombre}</strong>
                      <span className="muted">{d.carpeta} · {d.fecha}{d.caduca ? ` · caduca ${d.caduca}` : ''}{d.notas ? ` · ${d.notas}` : ''}</span>
                      {(d.etiquetas || []).length > 0 && <span>{d.etiquetas.map((t) => <span key={t} className="tag-soft">{t}</span>)}</span>}
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      {d.fileId ? (
                        <>
                          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => abrirArchivo(d.fileId)} aria-label="Abrir"><ExternalLink size={14} /></button>
                          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => abrirArchivo(d.fileId, true)} aria-label="Descargar"><Download size={14} /></button>
                        </>
                      ) : (
                        <a className="btn btn-ghost btn-sm btn-icon" href={d.url} target="_blank" rel="noopener noreferrer" aria-label="Abrir enlace"><ExternalLink size={14} /></a>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => borrar(d)} aria-label={`Borrar ${d.nombre}`}><Trash2 size={14} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : vista === 'disco' ? (
            <IndiceCarpetas />
          ) : (
            <ul className="doc-rows">
              {adjuntos.length === 0 && <p className="ops-empty">Todavía no hay archivos adjuntos en otras secciones.</p>}
              {adjuntos.map((a, i) => (
                <li key={`${a.fileId}-${i}`} className="doc-row">
                  <div className="doc-row__icon"><Paperclip size={18} /></div>
                  <div className="doc-row__main"><strong><NombreArchivo fileId={a.fileId} /></strong><span className="muted">{a.origen} · {a.donde}</span></div>
                  <div className="row" style={{ gap: 4 }}>
                    <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => abrirArchivo(a.fileId)} aria-label="Abrir"><ExternalLink size={14} /></button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate(a.seccion)}>Ir</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
