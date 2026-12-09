import { useMemo, useState } from 'react'
import { PieChart, AlertTriangle } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getSesiones, getPartidosNpa } from '../db.js'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { alertasCoherencia } from '../ideasRoles.js'
import { resumenSemanas, ultimaVezContenidos, CONTENIDOS_BASE } from '../sesionesEngine.js'
import { rpeForDate } from '../bienestarStats.js'
import { toISODate } from '../dateUtils.js'

const COLORES = { AP: '#2f5bd8', DP: '#c2410c', TO: '#0f766e', TD: '#b45309', ABP: '#7c3aed', '5x4': '#be123c', POR: '#15803d', TEC: '#0369a1', FIS: '#64748b' }
const color = (id) => COLORES[id] || '#94a3b8'

function corto(iso) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d}/${m}`
}

// Control de contenidos: qué se ha entrenado semana a semana, cuánta carga y
// qué lleva tiempo sin tocarse. Todo sale de las sesiones registradas.
export default function ContenidosView({ onNavigate }) {
  const [semanas, setSemanas] = useState(8)
  const sesiones = useMemo(() => getSesiones(), [])
  const hoy = toISODate(new Date())
  const resumen = useMemo(() => resumenSemanas(sesiones, hoy, semanas, (f) => rpeForDate(f).avg), [sesiones, hoy, semanas])

  const ultima = useMemo(() => ultimaVezContenidos(sesiones, hoy), [sesiones, hoy])
  const principios = useMemo(() => {
    const m = {}
    sesiones.forEach((s) => (s.etiquetas || []).forEach((e) => {
      if (!m[e] || m[e].ultima < s.fecha) m[e] = { ...(m[e] || { veces: 0 }), ultima: s.fecha }
      m[e].veces = (m[e].veces || 0) + 1
    }))
    return Object.entries(m).map(([k, v]) => ({ nombre: k, ...v })).sort((a, b) => (a.ultima < b.ultima ? -1 : 1))
  }, [sesiones])
  const maxMin = Math.max(1, ...resumen.map((r) => r.minutos))
  const maxCarga = Math.max(1, ...resumen.map((r) => r.carga))
  const olvidados = ultima.filter((u) => u.dias == null || u.dias > 21)
  const coherencia = useMemo(() => alertasCoherencia({ sesiones, partidos: getPartidosNpa(), hoy }), [sesiones, hoy])

  if (sesiones.length === 0) {
    return (
      <div>
        <PageHeader icon={PieChart} title="Control de contenidos" />
        <div className="card">
          <p className="ops-empty">Aún no hay sesiones registradas. Cuando registres lo que entrenas, aquí verás el reparto de contenidos, la carga semanal y lo que llevas tiempo sin trabajar.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('sesiones')}>Registrar sesiones</button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <PageHeader icon={PieChart} title="Control de contenidos" hint="Reparto de minutos por contenido y carga sRPE por semana, a partir de las sesiones registradas.">
        <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))} aria-label="Periodo" style={{ width: 'auto' }}>
          {[4, 8, 12, 20].map((n) => <option key={n} value={n}>Últimas {n} semanas</option>)}
        </select>
      </PageHeader>

      <SugerenciasPanel modulo="coherencia" titulo="Lo encajado frente a lo trabajado" items={coherencia} />

      {olvidados.length > 0 && (
        <div className="aviso aviso--media" style={{ marginBottom: 16 }}>
          <AlertTriangle size={15} className="aviso__icon" />
          <div className="aviso__body">
            <strong>Sin trabajar en más de 3 semanas</strong>
            <p className="aviso__consejo">{olvidados.map((u) => `${u.label}${u.dias == null ? ' (nunca)' : ` (${u.dias} días)`}`).join(' · ')}</p>
          </div>
        </div>
      )}

      <section className="card">
        <h3 className="card-title">Semana a semana</h3>
        <div className="legend">{CONTENIDOS_BASE.map((c) => <span key={c.id}><i style={{ background: color(c.id) }} />{c.label}</span>)}</div>
        <div className="weeks">
          {[...resumen].reverse().map((r) => (
            <div key={r.desde} className="week-col" title={`${r.sesiones} sesiones · ${r.minutos} min`}>
              <div className="week-col__bar" style={{ height: `${(r.minutos / maxMin) * 100}%` }}>
                {Object.entries(r.contenidos).sort().map(([c, m]) => (
                  <span key={c} style={{ flexGrow: m, background: color(c) }} title={`${CONTENIDOS_BASE.find((x) => x.id === c)?.label || c}: ${Math.round(m)} min`} />
                ))}
              </div>
              <span className="week-col__label">{corto(r.desde)}</span>
              <span className="week-col__sub">{r.sesiones} ses.</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid cols-2" style={{ marginTop: 16, alignItems: 'start' }}>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Carga semanal (sRPE)</h3>
          <p className="section-hint">RPE medio de la sesión × minutos, en unidades arbitrarias (UA). Una semana marcada con * tiene sesiones sin RPE.</p>
          <div className="mini-bars">
            {resumen.map((r) => (
              <div key={r.desde} className="mini-bars__row">
                <span>{corto(r.desde)}{r.sesiones > 0 && !r.cargaCompleta ? '*' : ''}</span>
                <span className="mini-bars__track"><span style={{ width: `${(r.carga / maxCarga) * 100}%` }} /></span>
                <strong>{r.carga || '—'}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Última vez trabajado</h3>
          <ul className="pf-list">
            {ultima.map((u) => (
              <li key={u.id} className="row spread">
                <span><i className="dot" style={{ background: color(u.id), marginRight: 8 }} />{u.label}</span>
                <span className={u.dias == null || u.dias > 21 ? 'low-text' : 'muted'}>{u.dias == null ? 'nunca' : u.dias === 0 ? 'hoy' : `hace ${u.dias} días`} · {u.veces}×</span>
              </li>
            ))}
          </ul>
          {principios.length > 0 && (
            <>
              <h4 className="group-title" style={{ marginTop: 16 }}>Principios propios</h4>
              <div className="chip-group">{principios.map((p) => <span key={p.nombre} className="tag-soft" title={`Última vez: ${p.ultima}`}>{p.nombre} · {p.veces}×</span>)}</div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
