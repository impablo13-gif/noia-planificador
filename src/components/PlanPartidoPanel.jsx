import { useState } from 'react'
import { FileDown, Printer } from 'lucide-react'
import { updateMatch, getPlayers, getPlaybookJugadas, getPartidosNpa } from '../db.js'
import { docxPlanPartido } from '../hojas.js'
import { MIME_DOCX } from '../docxWriter.js'
import { ZONAS_PLAN } from '../utilidades.js'
import { quintetos } from '../futsalPro.js'
import PaseAbp from './PaseAbp.jsx'

const CAMPOS = [
  ['sistemaOf', 'Sistema ofensivo', 'input'], ['sistemaDef', 'Sistema defensivo', 'input'],
  ['clavesOf', 'Claves en ataque', 'area'], ['clavesDef', 'Claves en defensa', 'area'],
  ['abpContra', 'ABP del rival (cómo defenderlas)', 'area'], ['rivalSistema', 'Sistema del rival', 'input'],
  ['rivalClave', 'Jugadores clave del rival', 'input'], ['rivalFuertes', 'Puntos fuertes del rival', 'area'],
  ['rivalDebiles', 'Puntos débiles (dónde atacarles)', 'area'], ['inicio', 'Inicio de partido / de cada parte', 'area'],
  ['finales', 'Finales de parte (últimos 5\')', 'area'], ['superioridad', 'Superioridad / 5x4', 'area'],
  ['inferioridad', 'Inferioridad / defensa del 5x4', 'area'], ['descanso', 'Notas para el descanso', 'area'],
]

// Plan de partido: hoja propia en Word editable. Viene rellena con lo que
// ya hay (scouting del rival, ABP elegidas, convocatoria, precedentes);
// todo lo demás es opcional.
export default function PlanPartidoPanel({ match, rival, org, onGuardado }) {
  const sc = rival?.scouting || {}
  const base = match.planPartido || {}
  const [plan, setPlan] = useState(() => ({
    rivalSistema: sc.sistemaJuego || '', rivalClave: sc.jugadoresClave || '', rivalFuertes: sc.puntosFuertes || '', rivalDebiles: sc.puntosDebiles || '', abpContra: sc.abp || '',
    clavesOf: match.plan?.claves || '', ...base,
  }))
  const set = (patch) => setPlan((p) => ({ ...p, ...patch }))
  const guardar = () => { updateMatch(match.id, { planPartido: plan }); onGuardado?.() }

  const players = getPlayers()
  const conv = match.convocatoria || {}
  const nombre = (id) => { const p = players.find((x) => x.id === id); return p ? `${p.dorsal != null && p.dorsal !== '' ? `${p.dorsal} ` : ''}${p.nombre}` : null }
  const jugadas = getPlaybookJugadas()
  const npa = getPartidosNpa()
  const nr = (rival?.name || '').trim().toLowerCase()
  const precedentes = nr ? npa.filter((m) => (m.rivalName || '').trim().toLowerCase() === nr && m.date < match.date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3).map((m) => `${m.date}: ${m.teamGoals}-${m.rivalScore}`) : []

  const completo = () => ({
    ...plan, rival: rival?.name || 'Rival', fecha: match.date, hora: match.time, lugar: match.sede || '', competicion: match.competition, jornada: match.jornada,
    abpFavor: (match.plan?.abp || []).map((id) => jugadas.find((j) => j.id === id)?.nombre).filter(Boolean),
    inicial: (conv.inicial || []).map(nombre).filter(Boolean),
    convocados: (conv.jugadores || []).filter((id) => !(conv.inicial || []).includes(id)).map(nombre).filter(Boolean),
    precedentes,
    situaciones: Object.entries(plan.situaciones || {}).filter(([, v]) => v && v.trim()).map(([k, v]) => `${k}: ${v}`),
  })

  const SITUACIONES = ['Defender ventaja', 'Remontar', 'Portero-jugador (5x4)', 'Defensa del 5x4 (4x5)', 'Finales de parte']
  const convocadosNombres = (conv.jugadores || []).map((id) => players.find((x) => x.id === id)).filter(Boolean)
  const mejores = quintetos(npa).filter((q) => q.minutos >= 8 && q.jugadores.every((n) => convocadosNombres.some((p) => p.nombre.trim().toLowerCase() === n.trim().toLowerCase())))
  const sugerido = (sit) => {
    const orden = sit.startsWith('Defender') || sit.startsWith('Defensa') ? [...mejores].sort((a, b) => a.gcPor40 - b.gcPor40) : [...mejores].sort((a, b) => b.gfPor40 - a.gfPor40)
    return orden[0]?.jugadores || []
  }
  const [verPase, setVerPase] = useState(false)

  function descargar() {
    guardar()
    const bytes = docxPlanPartido(completo(), { equipo: org.equipoCorto || org.equipo })
    const url = URL.createObjectURL(new Blob([bytes], { type: MIME_DOCX }))
    const a = document.createElement('a')
    a.href = url
    a.download = `Plan de partido - ${rival?.name || 'rival'} - ${match.date}.docx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  return (
    <section className="card">
      <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 className="card-title" style={{ margin: 0 }}>Plan de partido</h3>
          <p className="section-hint" style={{ margin: '4px 0 0' }}>Viene relleno con el scouting del rival, las ABP elegidas en la hoja, la convocatoria y los precedentes. Rellena solo lo que te sirva.</p>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={guardar}>Guardar</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={descargar}><FileDown size={14} /> Word editable</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { guardar(); window.print() }}><Printer size={14} /> Imprimir</button>
        </div>
      </div>
      <div className="grid cols-2" style={{ marginTop: 12 }}>
        {CAMPOS.map(([k, label, tipo]) => (
          <div key={k} className="field">
            <label className="field__label">{label}</label>
            {tipo === 'input'
              ? <input value={plan[k] || ''} onChange={(e) => set({ [k]: e.target.value })} onBlur={guardar} />
              : <textarea rows={3} value={plan[k] || ''} onChange={(e) => set({ [k]: e.target.value })} onBlur={guardar} placeholder="Una idea por línea" />}
          </div>
        ))}
      </div>
      <details className="plan-partido" open={Object.keys(plan.zonas || {}).length > 0}>
        <summary className="link-btn">Plan por zonas (opcional): qué hace el rival en cada zona y nuestra respuesta</summary>
        <table className="eval-table zonas-tabla">
          <thead><tr><th>Zona</th><th>Qué hace el rival</th><th>Nuestra respuesta</th></tr></thead>
          <tbody>
            {ZONAS_PLAN.map((z) => (
              <tr key={z}>
                <td><strong>{z}</strong></td>
                {['rival', 'nuestra'].map((k) => (
                  <td key={k}><textarea rows={2} value={plan.zonas?.[z]?.[k] || ''} onChange={(e) => set({ zonas: { ...(plan.zonas || {}), [z]: { ...(plan.zonas?.[z] || {}), [k]: e.target.value } } })} onBlur={guardar} aria-label={`${z}: ${k === 'rival' ? 'rival' : 'nuestra respuesta'}`} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details className="plan-partido" open={Object.keys(plan.situaciones || {}).length > 0}>
        <summary className="link-btn">Quintetos por situación (opcional)</summary>
        <div className="grid cols-2" style={{ marginTop: 8 }}>
          {SITUACIONES.map((sit) => (
            <div key={sit} className="field">
              <label className="field__label">{sit}</label>
              <input value={plan.situaciones?.[sit] || ''} onChange={(e) => set({ situaciones: { ...(plan.situaciones || {}), [sit]: e.target.value } })} onBlur={guardar} placeholder="Ej. Gus, Ana, Bea, Cris, Dani" />
              {sugerido(sit).length > 0 && !plan.situaciones?.[sit] && <button type="button" className="link-btn" style={{ fontSize: 12 }} onClick={() => { set({ situaciones: { ...(plan.situaciones || {}), [sit]: sugerido(sit).join(', ') } }) }}>Sugerencia por datos: {sugerido(sit).join(', ')}</button>}
            </div>
          ))}
        </div>
      </details>
      {(match.plan?.abp || []).length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVerPase(true)}>Pase de ABP para el vestuario ({match.plan.abp.length})</button>}
      {verPase && <PaseAbp ids={match.plan.abp} onCerrar={() => setVerPase(false)} />}
      <p className="muted" style={{ fontSize: 12 }}>ABP a favor: {(match.plan?.abp || []).length ? completo().abpFavor.join(', ') : 'elígelas en «Hoja de partido → plan de partido»'} · Cinco inicial y convocados: de la pestaña Convocatoria{precedentes.length ? ` · Precedentes: ${precedentes.join(', ')}` : ''}.</p>
    </section>
  )
}
