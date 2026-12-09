import { esNuestroEquipo } from '../marca.js'
import { useMemo, useState } from 'react'
import { FileBarChart, Printer, Copy, Check, Trophy, ClipboardCheck, Dumbbell, HeartPulse } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getPartidosNpa, getMatches, getOpponents, getAsistencia, getSesiones, getInjuries, getPlayers } from '../db.js'
import { rangoPeriodo, construirInforme, informeATexto } from '../informe.js'
import { toISODate } from '../dateUtils.js'
import { fechaCorta } from '../asistentesEngine.js'
import { PreguntarAqui } from './IaComponents.jsx'

const TIPOS = [['semana', 'Esta semana'], ['mes', 'Este mes'], ['temporada', 'Temporada']]

// Informe de periodo para el propio entrenador o para la directiva: se lee
// de un vistazo, se imprime en PDF o se copia como texto.
export default function InformeView({ org }) {
  const [tipo, setTipo] = useState('semana')
  const [copied, setCopied] = useState(false)
  const hoy = toISODate(new Date())
  const inf = useMemo(() => {
    const { desde, hasta } = rangoPeriodo(tipo, hoy)
    return construirInforme({
      desde, hasta,
      partidosNpa: getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || '')),
      matches: getMatches(), opponents: getOpponents(), asistencia: getAsistencia(), sesiones: getSesiones(), injuries: getInjuries(), players: getPlayers(),
    })
  }, [tipo, hoy])
  const titulo = `Informe ${tipo === 'semana' ? 'semanal' : tipo === 'mes' ? 'mensual' : 'de temporada'}`
  const texto = informeATexto(inf, { titulo, equipo: [org.clubCorto, org.equipoCorto || org.equipo].filter(Boolean).join(' ') })
  const maxMin = Math.max(1, ...inf.entrenamiento.reparto.map((r) => r.minutos))
  const b = inf.balance

  return (
    <div>
      <PageHeader icon={FileBarChart} title="Informes" hint="Resumen del periodo con resultados, asistencia, entrenamiento y salud. Imprímelo en PDF o cópialo para la directiva.">
        <div className="segmented">{TIPOS.map(([id, l]) => <button key={id} type="button" className={tipo === id ? 'is-active' : ''} onClick={() => setTipo(id)}>{l}</button>)}</div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={async () => { await navigator.clipboard.writeText(texto).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check size={14} /> : <Copy size={14} />} Copiar texto</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
      </PageHeader>

      <section className="card informe">
        <header className="informe__head">
          <div>
            <h2>{titulo}</h2>
            <p>{[org.clubNombre, org.equipo].filter(Boolean).join(' · ')} · del {fechaCorta(inf.desde)} al {fechaCorta(inf.hasta)}</p>
          </div>
        </header>

        <div className="kpi-row" style={{ marginTop: 14 }}>
          <div className="kpi"><span className="kpi__label"><Trophy size={14} /> Resultados</span><span className="kpi__value">{b.v + b.e + b.d ? `${b.v}-${b.e}-${b.d}` : inf.resultados.length || '—'}</span><span className="kpi__sub">{b.v + b.e + b.d ? `${b.gf} goles a favor · ${b.gc} en contra` : 'partidos con resultado'}</span></div>
          <div className="kpi"><span className="kpi__label"><ClipboardCheck size={14} /> Asistencia</span><span className="kpi__value">{inf.asistencia.porcentaje == null ? '—' : `${inf.asistencia.porcentaje}%`}</span><span className="kpi__sub">{inf.asistencia.dias} días registrados</span></div>
          <div className="kpi"><span className="kpi__label"><Dumbbell size={14} /> Entrenamiento</span><span className="kpi__value">{inf.entrenamiento.sesiones}</span><span className="kpi__sub">sesiones · {inf.entrenamiento.minutos} min</span></div>
          <div className="kpi"><span className="kpi__label"><HeartPulse size={14} /> Salud</span><span className="kpi__value">{inf.salud.activas}</span><span className="kpi__sub">bajas activas · {inf.salud.nuevas} nuevas en el periodo</span></div>
        </div>

        <div className="grid cols-2" style={{ marginTop: 16, alignItems: 'start' }}>
          <div>
            <h4 className="group-title">Partidos</h4>
            {inf.resultados.length === 0 ? <p className="ops-empty">Sin partidos en el periodo.</p> : (
              <ul className="result-list">
                {inf.resultados.map((r, i) => (
                  <li key={i} className={r.gf == null ? '' : r.gf > r.gc ? 'is-w' : r.gf < r.gc ? 'is-l' : 'is-d'}>
                    <span className="muted">{fechaCorta(r.fecha)}</span>
                    <span>{r.rival}</span>
                    <strong>{r.texto || `${r.gf}-${r.gc}`}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4 className="group-title">Contenidos entrenados</h4>
            {inf.entrenamiento.reparto.length === 0 ? <p className="ops-empty">Registra las sesiones en Tareas → Sesiones para verlo aquí.</p> : (
              <div className="mini-bars">
                {inf.entrenamiento.reparto.map((r) => (
                  <div key={r.id} className="mini-bars__row" style={{ gridTemplateColumns: '150px 1fr 44px' }}>
                    <span>{r.label}</span>
                    <span className="mini-bars__track"><span style={{ width: `${(r.minutos / maxMin) * 100}%` }} /></span>
                    <strong>{r.minutos}'</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="no-print" style={{ marginTop: 16 }}>
          <PreguntarAqui etiqueta="Redactar valoración" prompt={`Con estos datos, redacta una valoración breve (5-8 líneas, tono profesional) del periodo para la directiva del club. No inventes datos que no estén aquí.\n\n${texto}`} />
        </div>
      </section>
    </div>
  )
}
