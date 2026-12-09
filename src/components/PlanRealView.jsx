import { useMemo, useState } from 'react'
import { GitCompareArrows, CheckCircle2, Clock, HelpCircle, CalendarClock } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { getSesiones, saveSesion, getAsistencia, getMatches } from '../db.js'
import { rpeForDate } from '../bienestarStats.js'
import { CONTENIDOS_BASE } from '../sesionesEngine.js'
import { planVsReal, sugerenciasPlanReal, diaSemana } from '../analisisEquipo.js'
import { toISODate } from '../dateUtils.js'

const COLORES = { AP: '#2f5bd8', DP: '#c2410c', TO: '#0f766e', TD: '#b45309', ABP: '#7c3aed', '5x4': '#be123c', POR: '#15803d', TEC: '#0369a1', FIS: '#64748b' }
const ESTADO = {
  hecha: { label: 'Hecha', icon: CheckCircle2, cls: 'ok' },
  probable: { label: 'Hecha (se pasó lista)', icon: CheckCircle2, cls: 'ok' },
  sin_confirmar: { label: 'Sin confirmar', icon: HelpCircle, cls: 'aviso' },
  prevista: { label: 'Prevista', icon: Clock, cls: 'neutro' },
}

// Planificado frente a hecho: sale solo de lo que ya registras (sesiones,
// asistencia, RPE). No pide nada nuevo; si algo no cuadra, lo sugiere.
export default function PlanRealView({ onNavigate }) {
  const hoy = toISODate(new Date())
  const [ver, setVer] = useState(0)
  const [semanas, setSemanas] = useState(4)
  const datos = useMemo(() => {
    const sesiones = getSesiones()
    const semanasPR = planVsReal({ sesiones, asistencia: getAsistencia(), rpePorFecha: (f) => rpeForDate(f).avg, fechasPartido: getMatches().map((m) => m.date), hoyISO: hoy, semanas })
    return { sesiones, semanasPR }
  }, [hoy, semanas, ver])

  const marcarHecha = (id) => {
    const s = datos.sesiones.find((x) => x.id === id)
    if (s) saveSesion({ ...s, estado: 'hecha' })
    setVer((v) => v + 1)
  }
  const sugerencias = sugerenciasPlanReal(datos.semanasPR).map((s) => (s.sesionId ? { ...s, accion: { label: 'Marcar hecha', fn: () => marcarHecha(s.sesionId) } } : s))
  const etiqueta = (c) => CONTENIDOS_BASE.find((x) => x.id === c)?.label || c
  const sinDatos = datos.sesiones.length === 0

  return (
    <div>
      <PageHeader icon={GitCompareArrows} title="Planificado frente a hecho" hint="Se calcula solo con tus sesiones, la asistencia y el RPE. No hay que rellenar nada más.">
        <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))} style={{ width: 'auto' }} aria-label="Semanas">
          {[2, 4, 8, 12].map((n) => <option key={n} value={n}>Últimas {n} semanas</option>)}
        </select>
      </PageHeader>

      {sinDatos ? (
        <p className="ops-empty">Cuando registres o planifiques sesiones (Tareas → Sesiones) verás aquí lo previsto frente a lo realizado.</p>
      ) : (
        <>
          <SugerenciasPanel modulo="planReal" titulo="Planificado frente a hecho" items={sugerencias} />
          <div className="pr-semanas">
            {datos.semanasPR.map((sem) => {
              const conts = [...new Set([...Object.keys(sem.plan), ...Object.keys(sem.hecho)])]
              const max = Math.max(1, ...conts.map((c) => Math.max(sem.plan[c] || 0, sem.hecho[c] || 0)))
              return (
                <section key={sem.desde} className="card pr-semana">
                  <header className="row spread">
                    <strong><CalendarClock size={14} /> Semana del {diaSemana(sem.desde)}</strong>
                    <span className="muted">{sem.minHecho}' hechos de {sem.minPlan}' previstos</span>
                  </header>
                  {sem.filas.length === 0 ? <p className="muted" style={{ fontSize: 12.5 }}>Sin sesiones esta semana.</p> : (
                    <ul className="pr-sesiones">
                      {sem.filas.map((f) => {
                        const e = ESTADO[f.estado]
                        const Icono = e.icon
                        return (
                          <li key={f.sesion.id}>
                            <span className={`pr-estado pr-estado--${e.cls}`}><Icono size={12} /> {e.label}</span>
                            <span className="pr-fecha">{diaSemana(f.sesion.fecha)}</span>
                            <span className="pr-titulo">{f.sesion.titulo || f.sesion.objetivo || 'Sesión'}</span>
                            <span className="muted">{f.minutos}'{f.rpe != null ? ` · RPE ${Math.round(f.rpe * 10) / 10}` : ''}{f.esperado ? ` (esperado ${f.esperado[0]}-${f.esperado[1]})` : ''}</span>
                            {f.desvio && <span className={`pr-desvio pr-desvio--${f.desvio}`}>{f.desvio === 'alto' ? '▲ carga alta' : '▼ carga baja'}</span>}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {conts.length > 0 && (
                    <div className="pr-conts">
                      {conts.map((c) => (
                        <div key={c} className="pr-cont">
                          <span className="pr-cont__label">{etiqueta(c)}</span>
                          <span className="pr-cont__barras">
                            <span className="pr-cont__plan" style={{ width: `${((sem.plan[c] || 0) / max) * 100}%` }} />
                            <span className="pr-cont__hecho" style={{ width: `${((sem.hecho[c] || 0) / max) * 100}%`, background: COLORES[c] || 'var(--accent-500)' }} />
                          </span>
                          <span className="muted">{Math.round(sem.hecho[c] || 0)}/{Math.round(sem.plan[c] || 0)}'</span>
                        </div>
                      ))}
                      <span className="muted" style={{ fontSize: 11.5 }}>Barra clara: previsto · barra de color: hecho</span>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
