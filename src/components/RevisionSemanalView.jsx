import { useMemo, useState } from 'react'
import { CalendarSync, Check } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { DictadoBoton, PreguntarAqui } from './IaComponents.jsx'
import { saveEntradaDiario, getDiario } from '../db.js'
import { datosRevision, textoRevision, PREGUNTAS_REVISION } from '../utilidades.js'
import { temasDiario } from '../staffVirtual.js'
import { datosStaff, semaforo } from './staffDatos.js'

// Revisión semanal en 5 minutos: la semana resumida sola y tres preguntas
// opcionales. Lo que respondas va al diario y el foco alimenta la semana
// siguiente (Semana en un clic, Sesión en un minuto).
export default function RevisionSemanalView() {
  const d = useMemo(() => { const x = datosStaff(); return datosRevision({ ...x, semaforo: semaforo(x) }) }, [])
  const yaHecha = getDiario().find((e) => e.tipo === 'Revisión semanal' && e.fecha === d.hasta)
  const [resp, setResp] = useState(yaHecha?.respuestas || ['', '', ''])
  const [guardado, setGuardado] = useState(!!yaHecha)
  const setR = (i, v) => { setResp((r) => r.map((x, j) => (j === i ? v : x))); setGuardado(false) }
  const texto = textoRevision(d, resp)
  function guardar() {
    saveEntradaDiario({ ...(yaHecha || {}), fecha: d.hasta, tipo: 'Revisión semanal', dictado: texto, pagina: yaHecha?.pagina || '', respuestas: resp, foco: resp[2], temas: temasDiario(texto) })
    setGuardado(true)
  }
  const max = Math.max(1, ...d.minutos.map((m) => m.min))
  return (
    <div>
      <PageHeader icon={CalendarSync} title="Revisión semanal" hint="Cinco minutos para cerrar la semana. Los datos salen solos; las preguntas son opcionales y el foco que pongas se usa para proponer la semana que viene." />
      <section className="card">
        <div className="pc-kpis">
          <div className="pc-kpi"><strong>{d.partidos.length ? d.partidos.map((p) => p.marcador).join(' · ') : '—'}</strong><span>{d.partidos.length ? d.partidos.map((p) => p.rival).join(', ') : 'sin partido'}</span></div>
          <div className="pc-kpi"><strong>{d.sesionesHechas}/{d.sesionesPrevistas}</strong><span>sesiones hechas</span></div>
          <div className="pc-kpi"><strong>{d.asistenciaPct != null ? `${d.asistenciaPct}%` : '—'}</strong><span>asistencia</span></div>
          <div className={`pc-kpi${d.cargaAlta.length ? ' pc-kpi--aviso' : ''}`}><strong>{d.cargaAlta.length}</strong><span>con carga alta</span></div>
          <div className={`pc-kpi${d.sinMinutos.length ? ' pc-kpi--aviso' : ''}`}><strong>{d.sinMinutos.length}</strong><span>sin minutos</span></div>
        </div>
        {d.minutos.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <h4 className="pc-vistazo__h">Minutos de la semana</h4>
            {d.minutos.map((m) => <div key={m.nombre} className="ib-bar"><span className="ib-bar__label">{m.nombre}</span><span className="ib-bar__track"><span style={{ width: `${(m.min / max) * 100}%` }} /></span><strong>{m.min}'</strong></div>)}
          </div>
        )}
        {(d.cargaAlta.length > 0 || d.sinMinutos.length > 0) && <p className="muted" style={{ fontSize: 12.5 }}>{d.cargaAlta.length ? `Carga alta: ${d.cargaAlta.join(', ')}. ` : ''}{d.sinMinutos.length ? `Sin minutos: ${d.sinMinutos.join(', ')}.` : ''}</p>}
      </section>
      <section className="card">
        {PREGUNTAS_REVISION.map((q, i) => (
          <div key={q} className="field">
            <label className="field__label row spread">{q} <DictadoBoton onTexto={(t) => setR(i, `${resp[i] ? `${resp[i]} ` : ''}${t}`)} /></label>
            {i === 2 ? <input value={resp[i]} onChange={(e) => setR(i, e.target.value)} placeholder="Ej. Transición defensiva tras pérdida" /> : <textarea rows={2} value={resp[i]} onChange={(e) => setR(i, e.target.value)} />}
          </div>
        ))}
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={guardar}>{guardado ? <><Check size={13} /> Guardada en el diario</> : 'Guardar en el diario'}</button>
        </div>
        <div style={{ marginTop: 10 }}><PreguntarAqui etiqueta="Ideas para la semana que viene" prompt={`Soy entrenador de fútbol sala (llevo solo el equipo). Esta es mi semana:\n${texto}\n\nPropón en 5 puntos breves cómo enfocar la semana que viene (cargas, contenidos, gestión del grupo). Marca como [Hipótesis] lo que no se deduzca de los datos.`} /></div>
      </section>
    </div>
  )
}
