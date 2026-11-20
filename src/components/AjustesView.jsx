import { useState } from 'react'
import { Settings, Building2, Users, ShieldAlert, Plus, Trash2, Palette, Bot, UsersRound } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { updateOrganizacion, addStaffMember, updateStaffMember, removeStaffMember, ROLES, ROLES_SANITARIOS, rolLabel, getTrainingRule, saveTrainingRule } from '../db.js'
import { BRAND } from '../brand.js'
import { EQUIPOS_CLUB_POR_DEFECTO } from '../movimientos.js'
import { IaAjustes } from './IaComponents.jsx'

const PALETA = ['#3355d1', '#0f766e', '#7c3aed', '#c2410c', '#be123c', '#15803d', '#1e293b', '#b45309']

const DIAS_SEMANA = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [7, 'D']]

// Regla de entrenos recurrentes (antes fija en el código: L-M-J desde el
// 14/09). Los cambios puntuales de un día se siguen haciendo en el calendario.
function EntrenosHabituales() {
  const [rule, setRule] = useState(getTrainingRule)
  function patch(p) {
    const next = { ...rule, ...p }
    setRule(next)
    saveTrainingRule(next)
  }
  const dias = rule.daysOfWeek || []
  return (
    <section className="card">
      <h3 className="card-title">Entrenamientos habituales</h3>
      <div className="row" style={{ gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ margin: 0 }}>
          <label className="field__label">Días</label>
          <div className="chip-group">
            {DIAS_SEMANA.map(([n, l]) => (
              <button key={n} type="button" className={`chip${dias.includes(n) ? ' is-active' : ''}`} onClick={() => patch({ daysOfWeek: dias.includes(n) ? dias.filter((d) => d !== n) : [...dias, n].sort() })} aria-pressed={dias.includes(n)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field" style={{ margin: 0 }}><label className="field__label">Hora</label><input type="time" value={rule.time || ''} onChange={(e) => patch({ time: e.target.value })} /></div>
        <div className="field" style={{ margin: 0 }}><label className="field__label">Desde</label><input type="date" value={rule.fromDate || ''} onChange={(e) => patch({ fromDate: e.target.value })} /></div>
        <div className="field" style={{ margin: 0 }}><label className="field__label">Hasta (fin de temporada)</label><input type="date" value={rule.toDate || ''} onChange={(e) => patch({ toDate: e.target.value })} /></div>
      </div>
      <p className="section-hint">Genera los entrenos del calendario. Para cancelar, mover o añadir un día concreto, hazlo desde el propio calendario.</p>
    </section>
  )
}

// Ficha de la organización que usa la app (marca blanca): nada del club está
// escrito en el código; un club nuevo solo rellena esta pantalla.
export default function AjustesView({ org, onChange, perfil, onPerfilChange }) {
  const [draft, setDraft] = useState(org)

  function patch(p) {
    const next = { ...draft, ...p }
    setDraft(next)
    onChange(updateOrganizacion(p))
  }

  function refreshStaff(updated) {
    setDraft(updated)
    onChange(updated)
  }

  const field = (key, label, placeholder) => (
    <div className="field">
      <label className="field__label">{label}</label>
      <input type="text" value={draft[key] || ''} placeholder={placeholder} onChange={(e) => patch({ [key]: e.target.value })} />
    </div>
  )

  return (
    <div>
      <PageHeader icon={Settings} title="Ajustes" hint={`${BRAND.name} · ${BRAND.tagline}`} />

      <section className="card">
        <h3 className="card-title"><Building2 size={16} style={{ verticalAlign: -3 }} /> Organización</h3>
        <div className="grid cols-2">
          {field('clubNombre', 'Nombre del club', 'Ej. Club Deportivo Futsal')}
          {field('clubCorto', 'Siglas (escudo provisional)', 'Ej. CDF')}
          {field('equipo', 'Equipo', 'Ej. Primer equipo, Juvenil División de Honor')}
          {field('equipoCorto', 'Equipo (abreviado)', 'Ej. Juvenil DH')}
          {field('temporada', 'Temporada', 'Ej. 2026-27')}
          {field('equipacion', 'Equipación habitual', 'Ej. Camiseta roja, pantalón negro')}
          <div className="field">
            <label className="field__label">Pabellón local</label>
            <input type="text" value={draft.pabellonLocal?.nombre || ''} onChange={(e) => patch({ pabellonLocal: { ...draft.pabellonLocal, nombre: e.target.value } })} placeholder="Nombre del pabellón" />
          </div>
          <div className="field">
            <label className="field__label">Dirección del pabellón</label>
            <input type="text" value={draft.pabellonLocal?.direccion || ''} onChange={(e) => patch({ pabellonLocal: { ...draft.pabellonLocal, direccion: e.target.value } })} placeholder="Calle, número, localidad" />
          </div>
          <div className="field">
            <label className="field__label">Ciclo de amarillas para sanción</label>
            <input type="number" min={0} value={draft.cicloAmarillas ?? 5} onChange={(e) => patch({ cicloAmarillas: Number(e.target.value) })} />
            <span className="section-hint">Compruébalo en el reglamento de tu competición. 0 = no avisar.</span>
          </div>
          <div className="field">
            <label className="field__label">Inicio de temporada (para los contadores)</label>
            <input type="date" value={draft.inicioTemporada || ''} onChange={(e) => patch({ inicioTemporada: e.target.value })} />
          </div>
          <div className="field">
            <label className="field__label">Máximo de sesiones por semana (sumando otros equipos)</label>
            <input type="number" min={0} value={draft.maxSesionesSemana ?? 5} onChange={(e) => patch({ maxSesionesSemana: Number(e.target.value) })} />
          </div>
          <div className="field">
            <label className="field__label">Máximo de convocados</label>
            <input type="number" min={5} value={draft.maxConvocados ?? 12} onChange={(e) => patch({ maxConvocados: Number(e.target.value) })} />
          </div>
        </div>
        <div className="field">
          <label className="field__label"><Palette size={13} style={{ verticalAlign: -2 }} /> Color de la interfaz</label>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`swatch${!draft.colorMarca ? ' is-active' : ''}`} style={{ background: BRAND.accent }} onClick={() => patch({ colorMarca: '' })} title={`Color de ${BRAND.name}`} aria-label={`Color de ${BRAND.name}`} />
            {PALETA.slice(1).map((c) => (
              <button key={c} type="button" className={`swatch${draft.colorMarca === c ? ' is-active' : ''}`} style={{ background: c }} onClick={() => patch({ colorMarca: c })} aria-label={`Color ${c}`} />
            ))}
            <label className="swatch swatch--custom" title="Color del club">
              <input type="color" value={draft.colorMarca || BRAND.accent} onChange={(e) => patch({ colorMarca: e.target.value })} aria-label="Color personalizado" />
            </label>
          </div>
          <p className="section-hint">El escudo se cambia pulsando sobre él en la barra lateral.</p>
        </div>
      </section>

      <EntrenosHabituales />

      <section className="card">
        <h3 className="card-title">¿Cómo es tu cuerpo técnico?</h3>
        <div className="mode-picker">
          <button type="button" className={`mode-option${draft.modoTrabajo === 'solo' ? ' is-active' : ''}`} onClick={() => patch({ modoTrabajo: 'solo' })}>
            <Bot size={22} />
            <strong>Lo llevo yo solo</strong>
            <span>Ves todo sin cambiar de perfil. Preparación física, salud, análisis, porteros y metodología funcionan como asistentes virtuales que te avisan y te preparan el trabajo.</span>
          </button>
          <button type="button" className={`mode-option${draft.modoTrabajo === 'equipo' ? ' is-active' : ''}`} onClick={() => patch({ modoTrabajo: 'equipo' })}>
            <UsersRound size={22} />
            <strong>Somos varias personas</strong>
            <span>Cada integrante elige su perfil y su portada, y la información sanitaria se restringe. Los departamentos que no cubra nadie siguen como asistentes virtuales.</span>
          </button>
        </div>
        <h4 className="group-title">Otros equipos del club</h4>
        <div className="staff-list">
          {(draft.equiposClub?.length ? draft.equiposClub : EQUIPOS_CLUB_POR_DEFECTO).map((e, i, arr) => (
            <div key={e.id} className="staff-row" style={{ gridTemplateColumns: 'minmax(0,1fr) 180px auto' }}>
              <input type="text" value={e.nombre} onChange={(ev) => patch({ equiposClub: arr.map((x) => (x.id === e.id ? { ...x, nombre: ev.target.value } : x)) })} aria-label="Nombre del equipo" />
              <select value={e.relacion} onChange={(ev) => patch({ equiposClub: arr.map((x) => (x.id === e.id ? { ...x, relacion: ev.target.value } : x)) })} aria-label="Relación">
                <option value="superior">Superior al mío</option>
                <option value="inferior">Inferior al mío</option>
              </select>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${e.nombre}`} disabled={['primer', 'filial', 'juvb'].includes(e.id)} title={['primer', 'filial', 'juvb'].includes(e.id) ? 'Va ligado a los estados de Asistencia; renómbralo si hace falta' : undefined} onClick={() => window.confirm(`¿Quitar ${e.nombre}?`) && patch({ equiposClub: arr.filter((x) => x.id !== e.id) })}><Trash2 size={13} /></button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const arr = draft.equiposClub?.length ? draft.equiposClub : EQUIPOS_CLUB_POR_DEFECTO; patch({ equiposClub: [...arr, { id: `eq${Date.now()}`, nombre: 'Nuevo equipo', relacion: 'inferior' }] }) }}><Plus size={13} /> Añadir equipo</button>
        <p className="section-hint">Qué cubre cada persona o asistente, y cómo trabaja cada asistente, se ajusta en Cuerpo técnico virtual → Personalizar.</p>
      </section>

      <section className="card">
        <div className="row spread">
          <h3 className="card-title" style={{ margin: 0 }}><Users size={16} style={{ verticalAlign: -3 }} /> Cuerpo técnico</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refreshStaff(addStaffMember({}))}><Plus size={14} /> Añadir</button>
        </div>
        <p className="section-hint">Cada integrante elige su perfil en la barra lateral: el Centro de operaciones se adapta a su trabajo y la actividad queda firmada con su nombre.</p>
        {draft.staff.length === 0 && <p className="ops-empty">Aún no hay nadie dado de alta.</p>}
        <div className="staff-list">
          {draft.staff.map((m) => (
            <div key={m.id} className="staff-row">
              <input type="text" value={m.nombre} placeholder="Nombre" onChange={(e) => refreshStaff(updateStaffMember(m.id, { nombre: e.target.value }))} aria-label="Nombre" />
              <select value={m.rol} onChange={(e) => refreshStaff(updateStaffMember(m.id, { rol: e.target.value }))} aria-label="Rol">
                {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              <button
                type="button"
                className={`btn btn-sm ${perfil.staffId === m.id ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => onPerfilChange({ rol: m.rol, staffId: m.id })}
                disabled={perfil.solo}
                title={perfil.solo ? 'En modo «lo llevo yo solo» no se cambia de perfil' : undefined}
              >
                {perfil.staffId === m.id ? 'Soy yo' : 'Usar este perfil'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar a ${m.nombre || 'este integrante'}`} onClick={() => window.confirm(`¿Quitar a ${m.nombre || 'este integrante'} del cuerpo técnico?`) && refreshStaff(removeStaffMember(m.id))}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>

      <IaAjustes />

      <section className="card card--warn">
        <h3 className="card-title"><ShieldAlert size={16} style={{ verticalAlign: -3 }} /> Privacidad y límites (léelo)</h3>
        <ul className="plain-list">
          <li>Todos los datos se guardan <strong>solo en este navegador</strong>. No hay servidor ni cuentas: los perfiles ordenan la información, <strong>no son contraseñas</strong> y no impiden que alguien con acceso a este ordenador vea los datos.</li>
          <li>Los datos de salud se muestran completos solo a los perfiles {ROLES_SANITARIOS.map(rolLabel).join(', ')}; el resto ve el estado de disponibilidad. Es un filtro de pantalla, no un cifrado.</li>
          <li>Para compartir con el resto del cuerpo técnico usa la copia de seguridad (barra lateral). Trata ese archivo como confidencial: incluye datos de salud de menores si los hay registrados (RGPD, art. 9).</li>
          <li>Colaboración en tiempo real, cuentas y permisos reales requieren un servidor; está documentado como siguiente paso en el informe del proyecto.</li>
        </ul>
      </section>
    </div>
  )
}
