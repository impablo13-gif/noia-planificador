import { useState } from 'react'
import { Save, Trash2, Plus, X } from 'lucide-react'
import Modal from './Modal.jsx'
import { addInjury, updateInjury, removeInjury } from '../db.js'

import { ZONAS_LESION as ZONAS, LADOS } from '../cuerpoLesiones.js'
import CuerpoSelector from './CuerpoSelector.jsx'
const TIPOS = ['Sobrecarga muscular', 'Rotura fibrilar', 'Esguince', 'Contractura', 'Tendinitis', 'Fractura', 'Contusión', 'Otra']
const ESTADOS = ['Activa', 'En recuperación', 'De alta']

export default function InjuryModal({ injury, players, onClose, onSaved }) {
  const [playerId, setPlayerId] = useState(injury.playerId || players[0]?.id || '')
  const [zona, setZona] = useState(injury.zona || 'Muslo')
  const [lado, setLado] = useState(injury.lado || '')
  const [citas, setCitas] = useState(injury.citas || [])
  const [cita, setCita] = useState({ fecha: '', hora: '', texto: '' })
  const anadirCita = () => {
    if (!cita.fecha) return
    setCitas((l) => [...l, { id: `${Date.now().toString(36)}${l.length}`, ...cita, hecha: false }].sort((a, b) => a.fecha.localeCompare(b.fecha)))
    setCita({ fecha: '', hora: '', texto: '' })
  }
  const [tipo, setTipo] = useState(injury.tipo || TIPOS[0])
  const [estado, setEstado] = useState(injury.estado || 'Activa')
  const [fechaLesion, setFechaLesion] = useState(injury.fechaLesion || '')
  const [fechaAltaEstimada, setFechaAltaEstimada] = useState(injury.fechaAltaEstimada || '')
  const [fechaAltaReal, setFechaAltaReal] = useState(injury.fechaAltaReal || '')
  const [notas, setNotas] = useState(injury.notas || '')

  function handleSave() {
    if (!playerId) return
    const patch = { playerId, zona, lado, citas, tipo, estado, fechaLesion, fechaAltaEstimada, fechaAltaReal, notas }
    if (injury.id) {
      updateInjury(injury.id, patch)
    } else {
      addInjury(patch)
    }
    onSaved()
  }

  function handleDelete() {
    if (injury.id) removeInjury(injury.id)
    onSaved()
  }

  return (
    <Modal
      title={injury.id ? 'Editar lesión' : 'Nueva lesión'}
      onClose={onClose}
      footer={
        <>
          {injury.id && (
            <button type="button" className="btn btn-danger" onClick={handleDelete}>
              <Trash2 size={14} />
              Eliminar
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={!playerId}>
            <Save size={14} />
            Guardar
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field__label">Jugador</label>
          <select value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
            {players.length === 0 && <option value="">Sin jugadores en la plantilla</option>}
            {players.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}{p.equipo ? ` · ${p.equipo}` : ''}</option>
            ))}
          </select>
        </div>

        <CuerpoSelector zona={zona} lado={lado} onPick={(z, l) => { setZona(z); setLado(l || '') }} />

        <div className="field">
          <label className="field__label">Lado</label>
          <div className="chip-group">
            {['', ...LADOS].map((l) => (
              <button key={l || 'sin'} type="button" className={`chip${lado === l ? ' is-active' : ''}`} onClick={() => setLado(l)}>{l || 'Sin indicar'}</button>
            ))}
          </div>
        </div>

        <div className="grid cols-2">
          <div className="field">
            <label className="field__label">Zona</label>
            <select value={zona} onChange={(e) => setZona(e.target.value)}>
              {ZONAS.map((z) => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label">Tipo</label>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field__label">Estado</label>
          <div className="chip-group">
            {ESTADOS.map((e) => (
              <button key={e} type="button" className={`chip${estado === e ? ' is-active' : ''}`} onClick={() => setEstado(e)}>
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="grid cols-3">
          <div className="field">
            <label className="field__label">Fecha lesión</label>
            <input type="date" value={fechaLesion} onChange={(e) => setFechaLesion(e.target.value)} />
          </div>
          <div className="field">
            <label className="field__label">Alta estimada</label>
            <input type="date" value={fechaAltaEstimada} onChange={(e) => setFechaAltaEstimada(e.target.value)} />
          </div>
          <div className="field">
            <label className="field__label">Alta real</label>
            <input type="date" value={fechaAltaReal} onChange={(e) => setFechaAltaReal(e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label className="field__label">Citas con fisio o médico (opcional)</label>
          {citas.map((c) => (
            <div key={c.id} className="cita-fila">
              <label className="row" style={{ gap: 6, flex: 1 }}>
                <input type="checkbox" checked={!!c.hecha} onChange={() => setCitas((l) => l.map((x) => (x.id === c.id ? { ...x, hecha: !x.hecha } : x)))} />
                <span style={c.hecha ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{c.fecha.slice(8, 10)}/{c.fecha.slice(5, 7)}{c.hora ? ` ${c.hora}` : ''} · {c.texto || 'cita'}</span>
              </label>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setCitas((l) => l.filter((x) => x.id !== c.id))} aria-label="Quitar cita"><X size={14} /></button>
            </div>
          ))}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input type="date" value={cita.fecha} onChange={(e) => setCita({ ...cita, fecha: e.target.value })} aria-label="Fecha de la cita" style={{ width: 'auto' }} />
            <input type="time" value={cita.hora} onChange={(e) => setCita({ ...cita, hora: e.target.value })} aria-label="Hora" style={{ width: 'auto' }} />
            <input type="text" value={cita.texto} onChange={(e) => setCita({ ...cita, texto: e.target.value })} placeholder="Ecografía, fisio, revisión…" style={{ flex: 1, minWidth: 140 }} />
            <button type="button" className="btn btn-secondary btn-sm" onClick={anadirCita} disabled={!cita.fecha}><Plus size={13} /> Añadir</button>
          </div>
        </div>

        <div className="field">
          <label className="field__label">Notas</label>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Diagnóstico, tratamiento, pruebas de imagen, evolución…" />
        </div>
      </div>
    </Modal>
  )
}
