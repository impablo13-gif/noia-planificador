import { useState } from 'react'
import { CalendarRange } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getOrganizacion, updateOrganizacion } from '../db.js'
import { FASES_CARGA } from '../sesionesEngine.js'
import { MICROCICLO_DEFECTO } from '../futsalPro.js'

const DIAS = ['MD+1', 'MD-4', 'MD-3', 'MD-2', 'MD-1']

// Microciclo tipo: tu semana estándar entre partidos (objetivo, fase, RPE y
// duración previstos de cada día). Opcional: si lo defines, «Semana en un
// clic» y «Planificado frente a hecho» lo usan como referencia.
export default function MicrocicloView() {
  const [m, setM] = useState(() => ({ ...MICROCICLO_DEFECTO, ...(getOrganizacion().microciclo || {}) }))
  const [activo, setActivo] = useState(() => !!getOrganizacion().microciclo)
  const set = (dia, patch) => { const n = { ...m, [dia]: { ...m[dia], ...patch } }; setM(n); updateOrganizacion({ microciclo: n }); setActivo(true) }
  const cargaSemana = DIAS.reduce((a, d) => a + (Number(m[d].rpe) || 0) * (Number(m[d].duracion) || 0), 0)
  return (
    <div>
      <PageHeader icon={CalendarRange} title="Microciclo tipo" hint="Tu semana estándar de partido a partido. Es una referencia: las propuestas de sesión y el control de carga la usan si la defines.">
        {activo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { updateOrganizacion({ microciclo: null }); setM({ ...MICROCICLO_DEFECTO }); setActivo(false) }}>Volver a la propuesta por defecto</button>}
      </PageHeader>
      {!activo && <p className="muted" style={{ fontSize: 13 }}>Ahora mismo es una propuesta orientativa; en cuanto cambies algo, pasa a ser tu microciclo.</p>}
      <div className="micro-grid">
        {DIAS.map((d) => (
          <section key={d} className="card micro-dia" style={{ marginTop: 0 }}>
            <strong className="micro-dia__md">{d}</strong>
            <div className="field"><label className="field__label">Objetivo</label><input value={m[d].objetivo} onChange={(e) => set(d, { objetivo: e.target.value })} /></div>
            <div className="field"><label className="field__label">Fase de carga</label><select value={m[d].fase} onChange={(e) => set(d, { fase: e.target.value })}>{FASES_CARGA.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></div>
            <div className="grid cols-2">
              <div className="field"><label className="field__label">RPE objetivo</label><input type="number" min={1} max={10} value={m[d].rpe} onChange={(e) => set(d, { rpe: Number(e.target.value) })} /></div>
              <div className="field"><label className="field__label">Minutos</label><input type="number" min={0} value={m[d].duracion} onChange={(e) => set(d, { duracion: Number(e.target.value) })} /></div>
            </div>
            <div className="field"><label className="field__label">Contenidos</label><input value={m[d].contenidos} onChange={(e) => set(d, { contenidos: e.target.value })} placeholder="AP, ABP…" /></div>
            <div className="micro-carga"><span style={{ height: `${Math.min(100, ((Number(m[d].rpe) || 0) * (Number(m[d].duracion) || 0)) / 7)}%` }} /></div>
            <small className="muted">{(Number(m[d].rpe) || 0) * (Number(m[d].duracion) || 0)} UA previstas</small>
          </section>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Carga semanal prevista: <strong>{cargaSemana} UA</strong> (RPE × minutos). En semanas de dos partidos, Nexo te avisará en el semáforo si se dispara.</p>
    </div>
  )
}
