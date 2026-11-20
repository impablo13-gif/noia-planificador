import { useState } from 'react'
import { Activity, Lock } from 'lucide-react'
import {
  getPlayers, getInjuries, disponibilidadDe, setDisponibilidad, clearDisponibilidad, DISPONIBILIDAD_ESTADOS, ROLES_SANITARIOS,
} from '../db.js'
import PlayerAvatar from './PlayerAvatar.jsx'

export function EstadoPill({ estado }) {
  const e = DISPONIBILIDAD_ESTADOS.find((x) => x.id === estado) || DISPONIBILIDAD_ESTADOS[0]
  return (
    <span className="status-pill" style={{ color: e.color, background: e.bg }}>
      <span className="status-pill__dot" style={{ background: e.color }} />
      {e.label}
    </span>
  )
}

// Estado de disponibilidad de la plantilla, pensado para organizar el
// entrenamiento: qué jugadores no pueden entrenar normal y con qué
// restricción funcional. El detalle clínico (zona, tipo de lesión) solo se
// muestra a los perfiles sanitarios; el resto ve únicamente el estado.
export default function DisponibilidadPanel({ perfil, compact = false }) {
  const [refresh, setRefresh] = useState(0)
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState({ estado: 'disponible', restriccion: '' })
  const players = getPlayers()
  const injuries = getInjuries()
  const sanitario = ROLES_SANITARIOS.includes(perfil.rol)

  const rows = players.map((p) => ({ p, d: disponibilidadDe(p.id, injuries), lesion: injuries.find((i) => i.playerId === p.id && i.estado !== 'De alta') }))
  const conIncidencia = rows.filter((r) => r.d.estado !== 'disponible')
  const disponibles = rows.length - conIncidencia.filter((r) => r.d.estado === 'no_disponible').length
  void refresh

  function startEdit(r) {
    setEditing(r.p.id)
    setDraft({ estado: r.d.estado, restriccion: r.d.restriccion || '' })
  }

  function save() {
    if (draft.estado === 'disponible' && !draft.restriccion.trim()) clearDisponibilidad(editing)
    else setDisponibilidad(editing, { estado: draft.estado, restriccion: draft.restriccion.trim() })
    setEditing(null)
    setRefresh((x) => x + 1)
  }

  function reset(id) {
    clearDisponibilidad(id)
    setEditing(null)
    setRefresh((x) => x + 1)
  }

  const listed = compact ? conIncidencia : rows

  return (
    <div className="ops-card">
      <div className="ops-card__head">
        <div className="ops-card__title">
          <Activity size={16} /> Disponibilidad
        </div>
        <span className="ops-card__meta">
          {players.length === 0 ? 'Sin plantilla' : `${disponibles}/${players.length} pueden jugar`}
        </span>
      </div>
      {!sanitario && (
        <p className="ops-note">
          <Lock size={12} /> Solo ves el estado y la restricción funcional. El detalle clínico es visible para fisioterapia, preparación física y el entrenador principal.
        </p>
      )}
      {players.length === 0 && <p className="ops-empty">Da de alta la plantilla para controlar la disponibilidad.</p>}
      {players.length > 0 && listed.length === 0 && <p className="ops-empty">Toda la plantilla está disponible.</p>}
      <div className="avail-list">
        {listed.map((r) => (
          <div key={r.p.id} className="avail-row">
            <div className="avail-row__main">
              <PlayerAvatar fileId={r.p.fotoFileId} size="sm" />
              <div style={{ minWidth: 0 }}>
                <div className="avail-row__name">{r.p.nombre}</div>
                <div className="avail-row__detail">
                  {r.d.restriccion && <span>{r.d.restriccion}</span>}
                  {sanitario && r.lesion && <span>{[r.lesion.zona, r.lesion.tipo].filter(Boolean).join(' · ')}</span>}
                  {r.d.origen === 'lesion' && <span className="muted">Según Lesiones</span>}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <EstadoPill estado={r.d.estado} />
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(r)}>Cambiar</button>
            </div>
            {editing === r.p.id && (
              <div className="avail-edit">
                <div className="chip-group">
                  {DISPONIBILIDAD_ESTADOS.map((e) => (
                    <button key={e.id} type="button" className={`chip${draft.estado === e.id ? ' is-active' : ''}`} onClick={() => setDraft({ ...draft, estado: e.id })}>
                      {e.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={draft.restriccion}
                  onChange={(e) => setDraft({ ...draft, restriccion: e.target.value })}
                  placeholder="Restricción funcional (ej. sin contacto, solo trabajo aeróbico, máx. 45')"
                />
                <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                  {r.d.origen === 'manual' && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => reset(r.p.id)}>Volver a lo que diga Lesiones</button>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={save}>Guardar</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
