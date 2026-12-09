import { useState } from 'react'
import { Save, Trash2 } from 'lucide-react'
import Modal from './Modal.jsx'
import FileDrop from './FileDrop.jsx'
import { addTarea, updateTarea, removeTarea, TAREA_MOMENTOS } from '../db.js'

export default function TareaModal({ tarea, onClose, onSaved }) {
  const isNew = !tarea?.id
  const [nombre, setNombre] = useState(tarea?.nombre || '')
  const [contenido, setContenido] = useState(tarea?.contenido || '')
  const [momento, setMomento] = useState(tarea?.momento || 'Principal')
  const [descripcion, setDescripcion] = useState(tarea?.descripcion || '')
  const [fotoFileId, setFotoFileId] = useState(tarea?.fotoFileId || null)
  const [videoUrl, setVideoUrl] = useState(tarea?.videoUrl || '')
  // Ficha completa (opcional): lo que traen las tareas importadas de una
  // biblioteca propia; todo editable, nada obligatorio.
  const [ficha, setFicha] = useState({
    objetivo: tarea?.objetivo || '', espacio: tarea?.espacio || '', duracion: tarea?.duracion || '', jugadores: tarea?.jugadores || '',
    estrategia: tarea?.estrategia || '', situacion: tarea?.situacion || '', accionTactica: tarea?.accionTactica || '',
    pautas: (tarea?.pautas || []).join('\n'),
  })
  const [verFicha, setVerFicha] = useState(() => !!(tarea?.objetivo || tarea?.pautas?.length || tarea?.espacio))
  const setF = (patch) => setFicha((f) => ({ ...f, ...patch }))

  function handleSave() {
    const patch = {
      nombre: nombre.trim(), contenido: contenido.trim(), momento, descripcion: descripcion.trim(), fotoFileId, videoUrl: videoUrl.trim(),
      ...ficha, duracion: ficha.duracion === '' ? '' : Number(ficha.duracion), jugadores: ficha.jugadores === '' ? '' : Number(ficha.jugadores),
      pautas: ficha.pautas.split('\n').map((x) => x.trim()).filter(Boolean),
    }
    if (isNew) addTarea(patch)
    else updateTarea(tarea.id, patch)
    onSaved()
  }

  function handleDelete() {
    removeTarea(tarea.id)
    onSaved()
  }

  return (
    <Modal
      title={isNew ? 'Nueva tarea' : 'Editar tarea'}
      onClose={onClose}
      maxWidth={560}
      footer={
        <>
          {!isNew && (
            <button type="button" className="btn btn-danger" onClick={handleDelete}>
              <Trash2 size={14} />
              Eliminar
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!nombre.trim()}>
            <Save size={14} />
            Guardar
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field__label">Nombre de la tarea</label>
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. 3c3 con porteros, transición rápida" />
        </div>

        <div className="grid cols-2">
          <div className="field">
            <label className="field__label">Contenido <span className="field__optional">(opcional)</span></label>
            <input type="text" value={contenido} onChange={(e) => setContenido(e.target.value)} placeholder="Ej. pivote, finalización, ABP…" />
          </div>
          <div className="field">
            <label className="field__label">Momento de la sesión</label>
            <div className="chip-group">
              {TAREA_MOMENTOS.map((m) => (
                <button key={m} type="button" className={`chip${momento === m ? ' is-active' : ''}`} onClick={() => setMomento(m)}>{m}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="field">
          <label className="field__label">Descripción <span className="field__optional">(opcional)</span></label>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Organización, reglas, variantes…" />
        </div>

        <button type="button" className="link-btn" onClick={() => setVerFicha((v) => !v)}>{verFicha ? 'Ocultar ficha completa' : 'Ficha completa (opcional): objetivo, espacio, tiempo, pautas…'}</button>
        {verFicha && (
          <div className="tarea-ficha stack">
            <div className="field"><label className="field__label">Objetivo</label><input value={ficha.objetivo} onChange={(e) => setF({ objetivo: e.target.value })} /></div>
            <div className="grid cols-3">
              <div className="field"><label className="field__label">Espacio</label><input value={ficha.espacio} onChange={(e) => setF({ espacio: e.target.value })} placeholder="28X20" /></div>
              <div className="field"><label className="field__label">Tiempo (min)</label><input type="number" min={0} value={ficha.duracion} onChange={(e) => setF({ duracion: e.target.value })} /></div>
              <div className="field"><label className="field__label">Nº jugadores</label><input type="number" min={0} value={ficha.jugadores} onChange={(e) => setF({ jugadores: e.target.value })} /></div>
            </div>
            <div className="grid cols-3">
              <div className="field"><label className="field__label">Estrategia</label><input value={ficha.estrategia} onChange={(e) => setF({ estrategia: e.target.value })} placeholder="Situaciones reducidas" /></div>
              <div className="field"><label className="field__label">Situación de juego</label><input value={ficha.situacion} onChange={(e) => setF({ situacion: e.target.value })} placeholder="Sectorial" /></div>
              <div className="field"><label className="field__label">Intención táctica</label><input value={ficha.accionTactica} onChange={(e) => setF({ accionTactica: e.target.value })} placeholder="2 vs 2" /></div>
            </div>
            <div className="field"><label className="field__label">Pautas (una por línea)</label><textarea rows={5} value={ficha.pautas} onChange={(e) => setF({ pautas: e.target.value })} /></div>
            {tarea?.origen && <p className="muted" style={{ fontSize: 12, margin: 0 }}>Importada de: {tarea.origen}</p>}
          </div>
        )}

        <div className="field">
          <label className="field__label">Diagrama o foto <span className="field__optional">(opcional)</span></label>
          <FileDrop fileId={fotoFileId} onChange={setFotoFileId} accept="image/*,.pdf" label="Subir imagen o PDF" />
        </div>

        <div className="field">
          <label className="field__label">Vídeo <span className="field__optional">(opcional)</span></label>
          <input type="text" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://…" />
        </div>
      </div>
    </Modal>
  )
}
