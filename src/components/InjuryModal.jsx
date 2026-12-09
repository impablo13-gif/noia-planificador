import { useState } from 'react'
import { Save, Trash2, Plus, X, Copy, Check, Sparkles } from 'lucide-react'
import Modal from './Modal.jsx'
import { addInjury, updateInjury, removeInjury } from '../db.js'

import { ZONAS_LESION as ZONAS, LADOS } from '../cuerpoLesiones.js'
import CuerpoSelector from './CuerpoSelector.jsx'
import { interpretarNombre, buscarLesiones, lesionesTipicasDeZona, fichaDeLesion, puntoDeZona, detectarLado, promptLesion, AVISO_SANITARIO, FASES_VUELTA, CRITERIOS_ALTA, ALARMAS_GENERALES, PRIMEROS_AUXILIOS } from '../lesionesConocimiento.js'
const TIPOS = ['Sobrecarga muscular', 'Rotura fibrilar', 'Esguince', 'Contractura', 'Tendinitis', 'Fractura', 'Contusión', 'Otra']
const ESTADOS = ['Activa', 'En recuperación', 'De alta']

export default function InjuryModal({ injury, players, onClose, onSaved }) {
  const [playerId, setPlayerId] = useState(injury.playerId || players[0]?.id || '')
  const [zona, setZona] = useState(injury.zona || 'Muslo')
  const [lado, setLado] = useState(injury.lado || '')
  const [nombre, setNombre] = useState(injury.nombre || '')
  const [punto, setPunto] = useState(injury.punto || null)
  const [fichaId, setFichaId] = useState(injury.fichaId || '')
  const [puntoManual, setPuntoManual] = useState(!!injury.punto)
  const [copiado, setCopiado] = useState(false)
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

  // Al escribir el nombre se deducen zona, lado, tipo y se coloca la marca.
  function cambiarNombre(v) {
    setNombre(v)
    const r = interpretarNombre(v)
    if (!r) { setFichaId(''); return }
    setZona(r.zona)
    if (r.lado) setLado(r.lado)
    if (r.tipo) setTipo(r.tipo)
    setFichaId(r.fichaId || '')
    if (!puntoManual && r.punto) setPunto(r.punto)
  }
  function elegirSugerencia(x) {
    const l = detectarLado(nombre) || lado
    setNombre(x.nombre); setZona(x.zona); setTipo(x.tipo); setFichaId(x.id); setLado(l)
    if (!puntoManual) setPunto(puntoDeZona(x.zona, l))
  }
  const cambiarZona = (z) => { setZona(z); setFichaId(''); if (!puntoManual) setPunto(puntoDeZona(z, lado)) }
  const cambiarLado = (l) => { setLado(l); if (!puntoManual) setPunto(puntoDeZona(zona, l)) }
  const lesionActual = { nombre, zona, lado, tipo, estado, fechaLesion, fechaAltaEstimada, notas, fichaId }
  const ficha = fichaDeLesion(lesionActual)
  const sugerencias = nombre.trim().length >= 3 && !(ficha && ficha.id === fichaId && nombre === ficha.nombre) ? buscarLesiones(nombre, 4) : nombre.trim() ? [] : lesionesTipicasDeZona(zona).slice(0, 6)
  async function copiarPregunta() {
    const texto = promptLesion({ lesion: lesionActual, jugador: players.find((p) => p.id === playerId), hoy: new Date().toISOString().slice(0, 10) })
    try { await navigator.clipboard.writeText(texto) } catch { /* sin permiso del navegador */ }
    setCopiado(true); setTimeout(() => setCopiado(false), 1800)
  }

  function handleSave() {
    if (!playerId) return
    const patch = { playerId, nombre: nombre.trim(), punto, fichaId, zona, lado, citas, tipo, estado, fechaLesion, fechaAltaEstimada, fechaAltaReal, notas }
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

        <div className="field">
          <label className="field__label">Nombre de la lesión</label>
          <input type="text" value={nombre} onChange={(e) => cambiarNombre(e.target.value)} placeholder="Ej.: rotura de isquios izquierdo, esguince de tobillo derecho…" />
          {sugerencias.length > 0 && (
            <div className="chip-group" style={{ marginTop: 6 }}>
              {!nombre.trim() && <span className="muted" style={{ fontSize: 12.5, alignSelf: 'center' }}>Típicas en {zona.toLowerCase()}:</span>}
              {sugerencias.map((x) => <button key={x.id} type="button" className="chip" onClick={() => elegirSugerencia(x)}>{x.nombre}</button>)}
            </div>
          )}
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>Si escribes el nombre, la zona y el punto se marcan solos; también puedes tocar el cuerpo para afinar el punto.</p>
        </div>

        <CuerpoSelector zona={zona} lado={lado} punto={punto} onPick={(z, l, p) => { setZona(z); setLado(l || ''); setPunto(p); setPuntoManual(true); setFichaId((f) => (zona === z ? f : '')) }} />

        <div className="field">
          <label className="field__label">Lado</label>
          <div className="chip-group">
            {['', ...LADOS].map((l) => (
              <button key={l || 'sin'} type="button" className={`chip${lado === l ? ' is-active' : ''}`} onClick={() => cambiarLado(l)}>{l || 'Sin indicar'}</button>
            ))}
          </div>
        </div>

        <div className="grid cols-2">
          <div className="field">
            <label className="field__label">Zona</label>
            <select value={zona} onChange={(e) => cambiarZona(e.target.value)}>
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

        <details className="lesion-guia" open={!!ficha}>
          <summary><Sparkles size={14} /> {ficha ? `Guía: ${ficha.nombre}` : 'Guía y ayuda de la IA'}</summary>
          {ficha ? (
            <dl className="lesion-guia__lista">
              <dt>Qué es</dt><dd>{ficha.que}</dd>
              <dt>Por qué pasa en fútbol sala</dt><dd>{ficha.futsal}</dd>
              <dt>Qué hacer al principio</dt><dd>{ficha.inicio}</dd>
              <dt>Tiempos orientativos</dt><dd>{ficha.tiempos}</dd>
              <dt>Cuándo ir al médico</dt><dd>{ficha.alarma}</dd>
              <dt>Cómo prevenirla</dt><dd>{ficha.prevencion}</dd>
            </dl>
          ) : <p className="muted" style={{ margin: '6px 0' }}>Escribe el nombre de la lesión o elige una de las sugerencias para ver qué es y qué hacer. Si no aparece, la IA te lo explica igualmente.</p>}
          <details className="lesion-guia__mas">
            <summary>Fases de vuelta, criterios de alta y señales de alarma</summary>
            <p><strong>Al principio.</strong> {PRIMEROS_AUXILIOS}</p>
            <p><strong>Fases de vuelta</strong></p>
            <ul>{FASES_VUELTA.map((f) => <li key={f}>{f}</li>)}</ul>
            <p><strong>Para darle el alta</strong></p>
            <ul>{CRITERIOS_ALTA.map((f) => <li key={f}>{f}</li>)}</ul>
            <p><strong>Ir al médico si…</strong></p>
            <ul>{ALARMAS_GENERALES.map((f) => <li key={f}>{f}</li>)}</ul>
          </details>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={copiarPregunta}>
              {copiado ? <Check size={13} /> : <Copy size={13} />} {copiado ? 'Copiado' : 'Copiar pregunta para la IA'}
            </button>
            <span className="muted" style={{ fontSize: 12.5 }}>Pégala en tu IA: te lo explica sin tecnicismos y te da el plan de vuelta.</span>
          </div>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>{AVISO_SANITARIO}</p>
        </details>

        <div className="field">
          <label className="field__label">Notas</label>
          <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Diagnóstico, tratamiento, pruebas de imagen, evolución…" />
        </div>
      </div>
    </Modal>
  )
}
