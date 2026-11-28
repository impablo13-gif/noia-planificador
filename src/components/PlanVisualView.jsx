import { useMemo, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight, FileDown } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getSesiones, getMatches, getOpponents, getOrganizacion, updateOrganizacion, getWeeklyGoals, inicioTemporada } from '../db.js'
import { getEventsInRange } from '../eventsEngine.js'
import { microciclo, mesociclo, numeroMicrociclo, lunesDe, sumarDias, TIPOS } from '../planVisual.js'

const hoyIso = () => new Date().toISOString().slice(0, 10)

function datosRango(desde, hasta) {
  return {
    eventos: getEventsInRange(new Date(`${desde}T00:00:00`), new Date(`${hasta}T23:59:59`)),
    sesiones: getSesiones(),
    partidos: getMatches(),
    rivales: getOpponents(),
  }
}

function Item({ x }) {
  const t = TIPOS[x.tipo] || TIPOS.tactica
  return (
    <div className={`pv-item pv-item--${t.clase}`}>
      <span className="pv-item__icono" aria-hidden="true">{t.icono}</span>
      <span className="pv-item__txt"><strong>{x.label}</strong>{x.sub && <small>{x.sub}</small>}</span>
    </div>
  )
}

function Celda({ items, descanso }) {
  if (descanso) return <div className="pv-celda pv-celda--descanso"><div className="pv-item pv-item--descanso"><span className="pv-item__icono" aria-hidden="true">😴</span><strong>Descanso</strong></div></div>
  if (!items.length) return <div className="pv-celda pv-celda--vacia" />
  return (
    <div className="pv-celda">
      {items[0].hora && <div className="pv-hora">🕐 {items[0].hora}</div>}
      {items.map((x, i) => <Item key={i} x={x} />)}
    </div>
  )
}

// Una página con el microciclo, en el formato de la planificación del club.
function PaginaMicro({ micro, numero, equipo, nota, enlaceMeso }) {
  const hayTarde = micro.dias.some((d) => d.tarde.length)
  const hayManana = micro.dias.some((d) => d.manana.length)
  return (
    <section className="pv-pagina" id={`micro-${micro.lunes}`}>
      <header className="pv-cabecera">
        <div className="pv-escudo">{equipo.corto}</div>
        <div>
          <h2>Calendario semanal</h2>
          <p>{numero ? `Microciclo ${numero} · ` : ''}{micro.titulo}</p>
        </div>
        <div className="pv-equipo">{equipo.nombre}{enlaceMeso && <a href="#meso" className="pv-enlace">↑ Volver al mesociclo</a>}</div>
      </header>
      <div className="pv-rejilla">
        <div />
        {micro.dias.map((d) => (
          <div key={d.fecha} className={`pv-dia${d.md === 'MD' ? ' pv-dia--partido' : ''}`}>
            <strong>{d.nombre.toUpperCase()}</strong><span>{d.corta}{d.md ? ` · ${d.md}` : ''}</span>
          </div>
        ))}
        {(hayManana || !hayTarde) && <><div className="pv-franja pv-franja--manana">MAÑANA</div>{micro.dias.map((d) => <Celda key={d.fecha} items={d.manana} descanso={d.descanso} />)}</>}
        {(hayTarde || !hayManana) && <><div className="pv-franja pv-franja--tarde">TARDE</div>{micro.dias.map((d) => <Celda key={d.fecha} items={d.tarde} descanso={d.descanso && !hayManana} />)}</>}
      </div>
      {nota && <p className="pv-nota">{nota}</p>}
    </section>
  )
}

// Una página con el mesociclo: semanas en filas, enlace a cada microciclo.
function PaginaMeso({ semanas, equipo, nota, conEnlaces }) {
  return (
    <section className="pv-pagina" id="meso">
      <header className="pv-cabecera">
        <div className="pv-escudo">{equipo.corto}</div>
        <div><h2>Mesociclo</h2><p>{semanas[0]?.titulo.split(' – ')[0]} – {semanas[semanas.length - 1]?.titulo.split(' – ')[1]} · {semanas.length} semanas</p></div>
        <div className="pv-equipo">{equipo.nombre}</div>
      </header>
      <table className="pv-meso">
        <thead><tr><th>Semana</th>{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <th key={d}>{d}</th>)}<th>Objetivos</th></tr></thead>
        <tbody>{semanas.map((s) => (
          <tr key={s.lunes}>
            <td className="pv-meso__sem">{conEnlaces ? <a href={`#micro-${s.lunes}`} className="pv-enlace">Semana {s.semana} →</a> : <strong>Semana {s.semana}</strong>}<small>{s.titulo}</small><small>{s.sesiones} sesiones{s.partidos ? ` · ${s.partidos} partido${s.partidos > 1 ? 's' : ''}` : ''}</small></td>
            {s.dias.map((d) => {
              const items = [...d.manana, ...d.tarde]
              return <td key={d.fecha} className="pv-meso__dia">{d.descanso ? <span className="pv-mini pv-item--descanso">Libre</span> : items.map((x, i) => <span key={i} className={`pv-mini pv-item--${TIPOS[x.tipo].clase}`} title={x.sub || x.label}>{TIPOS[x.tipo].icono} {x.tipo === 'partido' ? x.sub : TIPOS[x.tipo].corto}</span>)}</td>
            })}
            <td className="pv-meso__obj">{s.objetivos || <span className="pv-vacio">—</span>}{s.contenidos && <small>{s.contenidos}</small>}</td>
          </tr>
        ))}</tbody>
      </table>
      {nota && <p className="pv-nota">{nota}</p>}
      <p className="pv-leyenda">{Object.values(TIPOS).map((t) => <span key={t.clase} className={`pv-mini pv-item--${t.clase}`}>{t.icono} {t.label}</span>)}</p>
    </section>
  )
}

export default function PlanVisualView() {
  const org = getOrganizacion()
  const equipo = { corto: org.clubCorto || 'N', nombre: [org.clubNombre, org.equipo].filter(Boolean).join(' · ') }
  const [modo, setModo] = useState('micro')
  const [lunes, setLunes] = useState(() => lunesDe(hoyIso()))
  const [semanas, setSemanas] = useState(5)
  const [nota, setNota] = useState(org.notaPlan ?? 'Los horarios pueden cambiar; cada semana se confirma el microciclo definitivo.')
  const inicio = inicioTemporada()
  const total = modo === 'micro' ? 1 : semanas
  const datos = useMemo(() => datosRango(lunes, sumarDias(lunes, total * 7)), [lunes, total])
  const micro = useMemo(() => microciclo(lunes, datos), [lunes, datos])
  const meso = useMemo(() => (modo === 'micro' ? [] : mesociclo(lunes, semanas, datos, getWeeklyGoals())), [modo, lunes, semanas, datos])

  function exportar() {
    document.body.classList.add('imprimir-plan')
    const quitar = () => { document.body.classList.remove('imprimir-plan'); window.removeEventListener('afterprint', quitar) }
    window.addEventListener('afterprint', quitar)
    window.print()
  }

  return (
    <div>
      <PageHeader icon={CalendarRange} title="Microciclo y mesociclo" hint="Tu planificación con el formato del club, generada desde el calendario, las sesiones y los partidos. Se exporta a PDF en horizontal; en «Mesociclo + microciclos» cada semana enlaza con su página." />
      <div className="pv-controles no-print">
        <div className="segmented" role="group" aria-label="Qué generar">
          <button type="button" className={modo === 'micro' ? 'is-active' : ''} onClick={() => setModo('micro')}>Microciclo</button>
          <button type="button" className={modo === 'meso' ? 'is-active' : ''} onClick={() => setModo('meso')}>Mesociclo</button>
          <button type="button" className={modo === 'todo' ? 'is-active' : ''} onClick={() => setModo('todo')}>Mesociclo + microciclos</button>
        </div>
        <div className="row" style={{ gap: 4, alignItems: 'center' }}>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setLunes(sumarDias(lunes, -7))} aria-label="Semana anterior"><ChevronLeft size={15} /></button>
          <input type="date" value={lunes} onChange={(e) => e.target.value && setLunes(lunesDe(e.target.value))} aria-label="Semana de inicio" />
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setLunes(sumarDias(lunes, 7))} aria-label="Semana siguiente"><ChevronRight size={15} /></button>
        </div>
        {modo !== 'micro' && <label className="row" style={{ gap: 6, fontSize: 13 }}>Semanas <input type="number" min={2} max={8} value={semanas} onChange={(e) => setSemanas(Math.max(2, Math.min(8, Number(e.target.value) || 5)))} style={{ width: 60 }} /></label>}
        <input type="text" value={nota} onChange={(e) => setNota(e.target.value)} onBlur={() => updateOrganizacion({ notaPlan: nota })} placeholder="Nota al pie (horarios, avisos…)" style={{ flex: 1, minWidth: 220 }} aria-label="Nota al pie" />
        <button type="button" className="btn btn-primary" onClick={exportar}><FileDown size={15} /> Exportar PDF</button>
      </div>
      <div className="pv-paginas">
        {modo === 'micro' && <PaginaMicro micro={micro} numero={numeroMicrociclo(lunes, inicio)} equipo={equipo} nota={nota} />}
        {modo !== 'micro' && <PaginaMeso semanas={meso} equipo={equipo} nota={nota} conEnlaces={modo === 'todo'} />}
        {modo === 'todo' && meso.map((s) => <PaginaMicro key={s.lunes} micro={s} numero={numeroMicrociclo(s.lunes, inicio)} equipo={equipo} nota={nota} enlaceMeso />)}
      </div>
      <p className="muted no-print" style={{ fontSize: 12 }}>En la ventana de imprimir elige «Guardar como PDF». Si no salen los colores, activa «Gráficos de fondo».</p>
    </div>
  )
}
