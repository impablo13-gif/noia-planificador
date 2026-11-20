import { useMemo, useState } from 'react'
import {
  Bot, Dumbbell, Stethoscope, ClipboardList, BarChart3, Hand, BookOpen, Copy, Check, SlidersHorizontal, MessageSquareText,
  AlertTriangle, Info, CircleAlert, CalendarClock, ArrowRight, UserRound, PowerOff,
} from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { ASISTENTES, configAsistente, calcularAvisos, rutinaDelDia, promptAsistente } from '../asistentesEngine.js'
import { buildSnapshot, contextoAsistente } from '../asistentesData.js'
import { updateOrganizacion, rolLabel } from '../db.js'
import { PreguntarAqui } from './IaComponents.jsx'

export const ICONOS_ASISTENTE = { fisico: Dumbbell, fisio: Stethoscope, segundo: ClipboardList, analista: BarChart3, porteros: Hand, metodologia: BookOpen }
const NIVEL_ICON = { alta: CircleAlert, media: AlertTriangle, info: Info }

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

export function AvisoItem({ aviso, onNavigate }) {
  const Icon = NIVEL_ICON[aviso.nivel]
  return (
    <li className={`aviso aviso--${aviso.nivel}`}>
      <Icon size={15} className="aviso__icon" />
      <div className="aviso__body">
        <strong>{aviso.titulo}</strong>
        {aviso.detalle && <span className="muted"> {aviso.detalle}</span>}
        <p className="aviso__consejo">{aviso.consejo}</p>
      </div>
      {aviso.accion && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate(aviso.accion.section)}>
          {aviso.accion.label} <ArrowRight size={12} />
        </button>
      )}
    </li>
  )
}

function AsistenteCard({ asistente, org, snapshot, avisos, onNavigate, onOrgChange }) {
  const cfg = configAsistente(org, asistente.id)
  const [panel, setPanel] = useState(null)
  const [pregunta, setPregunta] = useState('')
  const [copied, setCopied] = useState(false)
  const Icon = ICONOS_ASISTENTE[asistente.id]
  const persona = cfg.modo === 'persona' ? org.staff.find((s) => s.id === cfg.staffId) : null
  const prompt = useMemo(
    () => (panel === 'consulta' ? promptAsistente({ asistente, cfg, org, contexto: contextoAsistente(asistente.id, snapshot), avisos, pregunta }) : ''),
    [panel, asistente, cfg, org, snapshot, avisos, pregunta],
  )

  function guardar(patch) {
    const actual = org.asistentes?.[asistente.id] || {}
    onOrgChange(updateOrganizacion({ asistentes: { ...(org.asistentes || {}), [asistente.id]: { ...actual, ...patch } } }))
  }

  return (
    <article className={`asis-card${cfg.modo === 'off' ? ' is-off' : ''}`}>
      <header className="asis-card__head">
        <div className="asis-card__icon"><Icon size={20} /></div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3>{asistente.nombre}</h3>
          <span className="asis-card__who">
            {cfg.modo === 'off' ? <><PowerOff size={11} /> Desactivado</> : persona ? <><UserRound size={11} /> {persona.nombre || rolLabel(persona.rol)}</> : <><Bot size={11} /> Asistente virtual</>}
          </span>
        </div>
        {cfg.modo !== 'off' && <span className={`asis-count${avisos.length ? ' has' : ''}`}>{avisos.length}</span>}
      </header>
      <p className="asis-card__desc">{asistente.descripcion}</p>

      {cfg.modo !== 'off' && (
        <>
          {avisos.length === 0 ? (
            <p className="asis-ok"><Check size={14} /> Todo en orden por aquí.</p>
          ) : (
            <ul className="aviso-list">{avisos.map((a) => <AvisoItem key={a.id} aviso={a} onNavigate={onNavigate} />)}</ul>
          )}
        </>
      )}

      <div className="asis-card__actions">
        {cfg.modo !== 'off' && (
          <button type="button" className={`btn btn-sm ${panel === 'consulta' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setPanel(panel === 'consulta' ? null : 'consulta')}>
            <MessageSquareText size={14} /> Preparar consulta
          </button>
        )}
        <button type="button" className={`btn btn-sm ${panel === 'ajustes' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setPanel(panel === 'ajustes' ? null : 'ajustes')}>
          <SlidersHorizontal size={14} /> Personalizar
        </button>
      </div>

      {panel === 'consulta' && (
        <div className="asis-panel">
          <textarea rows={2} value={pregunta} onChange={(e) => setPregunta(e.target.value)} placeholder={`¿Qué le pides a tu ${asistente.rol}? (vacío = plan para esta semana)`} aria-label="Pregunta" />
          <textarea className="prompt-editor prompt-editor--sm" readOnly value={prompt} aria-label="Consulta preparada" />
          <div className="row spread">
            <span className="muted" style={{ fontSize: 12 }}>Pégala en tu IA (Claude, etc.). Lleva los datos reales del equipo.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await copiar(prompt); setCopied(true); setTimeout(() => setCopied(false), 1600) }}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copiada' : 'Copiar'}
            </button>
          </div>
          <PreguntarAqui prompt={prompt} />
        </div>
      )}

      {panel === 'ajustes' && (
        <div className="asis-panel">
          <label className="field__label">Quién cubre este departamento</label>
          <select
            value={cfg.modo === 'persona' ? `persona:${cfg.staffId}` : cfg.modo}
            onChange={(e) => {
              const [modo, staffId] = e.target.value.split(':')
              guardar({ modo, staffId: staffId || null })
            }}
            aria-label="Quién cubre este departamento"
          >
            <option value="asistente">Asistente virtual (avisos y consultas preparadas)</option>
            {org.staff.map((s) => <option key={s.id} value={`persona:${s.id}`}>{s.nombre || 'Sin nombre'} · {rolLabel(s.rol)}</option>)}
            <option value="off">Nadie: desactivar avisos</option>
          </select>
          {asistente.umbrales.map((u) => (
            <label key={u.key} className="range-label" style={{ justifyContent: 'space-between' }}>
              {u.label}
              <input type="number" min={0} value={cfg.umbrales[u.key]} onChange={(e) => guardar({ umbrales: { ...(org.asistentes?.[asistente.id]?.umbrales || {}), [u.key]: Number(e.target.value) } })} style={{ width: 80 }} />
            </label>
          ))}
          <label className="field__label" style={{ marginTop: 6 }}>Cómo trabajáis (se incluye en cada consulta)</label>
          <textarea
            rows={3}
            value={cfg.instrucciones}
            onChange={(e) => guardar({ instrucciones: e.target.value })}
            placeholder={asistente.id === 'fisico' ? 'Ej. 3 entrenos de 90 min, sin gimnasio, solo material de pista; jugadores estudiantes con exámenes en enero' : 'Ej. recursos, horarios, nivel del grupo, lo que priorizas…'}
          />
        </div>
      )}
    </article>
  )
}

// Cuerpo técnico virtual: para el entrenador que lleva solo el equipo (o los
// departamentos que el club no tiene cubiertos).
export default function AsistentesView({ org, onNavigate, onOrgChange }) {
  const snapshot = useMemo(() => buildSnapshot(), [])
  const avisos = useMemo(() => calcularAvisos(snapshot, org), [snapshot, org])
  const rutina = rutinaDelDia(snapshot)
  const activos = ASISTENTES.filter((a) => configAsistente(org, a.id).modo !== 'off')

  return (
    <div>
      <PageHeader
        icon={Bot}
        title="Cuerpo técnico virtual"
        hint="Cada departamento que no tienes cubierto trabaja como un asistente: revisa tus datos, te avisa de lo que haría ese profesional y te prepara la consulta para tu IA. Sin coste y sin enviar nada a ningún sitio."
      />

      <section className="asis-summary">
        <div className="pf-stat"><span className="pf-stat__value">{activos.length}</span><span className="pf-stat__label">Asistentes activos</span></div>
        <div className="pf-stat"><span className="pf-stat__value">{avisos.filter((a) => a.nivel === 'alta').length}</span><span className="pf-stat__label">Urgentes</span></div>
        <div className="pf-stat"><span className="pf-stat__value">{avisos.length}</span><span className="pf-stat__label">Avisos en total</span></div>
        {rutina.length > 0 && (
          <div className="asis-rutina">
            <div className="ops-card__title"><CalendarClock size={15} /> Hoy toca</div>
            <ul>
              {rutina.map((r, i) => <li key={i}><span className="pf-area">{ASISTENTES.find((a) => a.id === r.asistente)?.nombre}</span> {r.texto}</li>)}
            </ul>
          </div>
        )}
      </section>

      <div className="asis-grid">
        {ASISTENTES.map((a) => (
          <AsistenteCard key={a.id} asistente={a} org={org} snapshot={snapshot} avisos={avisos.filter((x) => x.asistente === a.id)} onNavigate={onNavigate} onOrgChange={onOrgChange} />
        ))}
      </div>
    </div>
  )
}
