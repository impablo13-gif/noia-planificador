import { useEffect, useMemo, useState } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight, FileDown, MapPin, Plus, Trash2, RotateCcw, X, Pencil } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getSesiones, getMatches, getOpponents, getOrganizacion, updateOrganizacion, getWeeklyGoals, inicioTemporada, getFile, getClubCrestFileId, getPlanSemanal, setDiaPlanSemanal } from '../db.js'
import { rpeForDate } from '../bienestarStats.js'
import { getEventsInRange } from '../eventsEngine.js'
import { fichaMicrociclo, microciclo, mesociclo, numeroMicrociclo, lunesDe, sumarDias, TIPOS } from '../planVisual.js'
import { MICROCICLO_DEFECTO } from '../futsalPro.js'

const hoyIso = () => new Date().toISOString().slice(0, 10)
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fechaLarga = (iso) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]}`

function datosRango(desde, hasta, ediciones, pabellon) {
  return {
    eventos: getEventsInRange(new Date(`${desde}T00:00:00`), new Date(`${hasta}T23:59:59`)),
    sesiones: getSesiones(),
    partidos: getMatches(),
    rivales: getOpponents(),
    ediciones,
    pabellon,
    tipo: { ...MICROCICLO_DEFECTO, ...(getOrganizacion().microciclo || {}) },
  }
}

// Imagen guardada en el navegador (escudos); si no hay, el respaldo.
function Imagen({ fileId, alt = '', className, respaldo = null }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let vivo = true
    let u = null
    if (fileId) getFile(fileId).then((r) => { if (vivo && r) { u = URL.createObjectURL(r.blob); setUrl(u) } })
    else setUrl(null)
    return () => { vivo = false; if (u) URL.revokeObjectURL(u) }
  }, [fileId])
  return url ? <img src={url} alt={alt} className={className} /> : respaldo
}

function Evento({ x }) {
  const t = TIPOS[x.tipo] || TIPOS.tactica
  if (x.tipo === 'partido') {
    return (
      <div className="pv-ev pv-ev--partido">
        {x.hora && <span className="pv-ev__hora">{x.hora}</span>}
        <Imagen fileId={x.escudo} className="pv-ev__escudo" respaldo={<span className="pv-ev__escudo pv-ev__escudo--vacio">🏆</span>} />
        <strong>{x.label}</strong>
        {x.sub && <small>{x.sub}</small>}
        {x.lugar && <small className="pv-ev__lugar"><MapPin size={10} /> {x.lugar}</small>}
      </div>
    )
  }
  return (
    <div className={`pv-ev pv-ev--${t.clase}`}>
      {x.hora && <span className="pv-ev__hora">{x.hora}</span>}
      <strong><span aria-hidden="true">{t.icono}</span> {x.label}</strong>
      {x.sub && <small>{x.sub}</small>}
      {x.lugar && <small className="pv-ev__lugar"><MapPin size={10} /> {x.lugar}</small>}
    </div>
  )
}

function Celda({ dia, items, descanso, onEditar }) {
  return (
    <button type="button" className={`pv-celda${descanso ? ' pv-celda--descanso' : ''}${!descanso && !items.length ? ' pv-celda--vacia' : ''}`} onClick={onEditar} title="Editar este día">
      {descanso ? <span className="pv-libre">Descanso</span> : items.map((x, i) => <Evento key={i} x={x} />)}
      <span className="pv-celda__editar no-print" aria-hidden="true">{!descanso && !items.length ? <Plus size={13} /> : <Pencil size={11} />}</span>
      {dia.editado && <span className="pv-celda__marca" title="Editado a mano" />}
    </button>
  )
}

function Cabecera({ equipo, titulo, subtitulo, derecha }) {
  return (
    <header className="pv-cabecera">
      <Imagen fileId={equipo.escudo} className="pv-escudo" respaldo={<div className="pv-escudo pv-escudo--txt">{equipo.corto}</div>} />
      <div>
        <h2>{titulo}</h2>
        <p>{subtitulo}</p>
      </div>
      <div className="pv-equipo">{derecha}</div>
    </header>
  )
}

function Leyenda({ dias }) {
  const usados = new Set(dias.flatMap((d) => [...d.manana, ...d.tarde].map((x) => x.tipo)))
  const tipos = Object.entries(TIPOS).filter(([id]) => usados.has(id))
  if (!tipos.length) return null
  return <div className="pv-leyenda">{tipos.map(([id, t]) => <span key={id} className={`pv-leyenda__item pv-c-${t.clase}`}><i />{t.label}</span>)}</div>
}

// Una página con el microciclo.
function PaginaMicro({ micro, numero, equipo, nota, enlaceMeso, onEditar }) {
  const hayTarde = micro.dias.some((d) => d.tarde.length)
  const hayManana = micro.dias.some((d) => d.manana.length)
  const hoy = hoyIso()
  const ficha = fichaMicrociclo(micro, { sesiones: getSesiones(), objetivos: getWeeklyGoals(), rpePorFecha: (f) => rpeForDate(f).avg })
  const filas = [hayManana && ['manana', 'Mañana'], (hayTarde || !hayManana) && ['tarde', 'Tarde']].filter(Boolean)
  return (
    <section className="pv-pagina" id={`micro-${micro.lunes}`}>
      <Cabecera equipo={equipo} titulo="Calendario semanal" subtitulo={`${numero ? `Microciclo ${numero} · ` : ''}${fechaLarga(micro.lunes)} – ${fechaLarga(micro.fin)}`}
        derecha={<>{equipo.nombre}{enlaceMeso && <a href="#meso" className="pv-enlace">↑ Mesociclo</a>}</>} />
      <div className="pv-rejilla">
        <div />
        {micro.dias.map((d) => (
          <div key={d.fecha} className={`pv-dia${d.md === 'MD' ? ' pv-dia--partido' : ''}${d.fecha === hoy ? ' pv-dia--hoy' : ''}`}>
            <span className="pv-dia__nombre">{d.nombre.slice(0, 3)}</span>
            <strong className="pv-dia__num">{Number(d.fecha.slice(8, 10))}</strong>
            <span className="pv-dia__md">{d.md || ' '}</span>
            {d.ref && <small className="pv-dia__ref" title={`${d.ref.objetivo} · ${d.ref.contenidos || ''}`}>RPE {d.ref.rpe} · {d.ref.duracion}′{d.fecha <= hoy && (() => { const r = rpeForDate(d.fecha).avg; return r != null ? <b className="no-print" title="RPE real medio del grupo"> · real {Math.round(r * 10) / 10}</b> : null })()}</small>}
          </div>
        ))}
        {filas.map(([franja, label]) => (
          <FilaFranja key={franja} label={label} dias={micro.dias} franja={franja} soloUna={filas.length === 1} onEditar={onEditar} />
        ))}
      </div>
      <Leyenda dias={micro.dias} />
      {micro.dias.some((d) => d.ref) && <p className="pv-nota no-print">Carga prevista (microciclo tipo): <strong>{micro.dias.reduce((a, d) => a + d.ua, 0)} UA</strong> · el RPE y los minutos bajo cada día salen de «Microciclo tipo».</p>}
      <p className="pv-nota no-print">Esta semana: <strong>{ficha.sesiones}</strong> sesiones · <strong>{ficha.tareas}</strong> tareas de la biblioteca{ficha.objetivo ? <> · objetivo: {ficha.objetivo}</> : null}{ficha.uaPrevistas ? <> · carga prevista {ficha.uaPrevistas} UA{ficha.uaReales ? `, real ${ficha.uaReales} UA` : ''}</> : null}</p>
      {nota && <p className="pv-nota">{nota}</p>}
    </section>
  )
}

function FilaFranja({ label, dias, franja, soloUna, onEditar }) {
  return (
    <>
      <div className="pv-franja"><span>{label}</span></div>
      {dias.map((d) => <Celda key={d.fecha} dia={d} items={soloUna ? [...d.manana, ...d.tarde] : d[franja]} descanso={d.descanso && (soloUna || franja === 'manana')} onEditar={() => onEditar(d)} />)}
    </>
  )
}

// Una página con el mesociclo: semanas en filas, enlace a cada microciclo.
function PaginaMeso({ semanas, equipo, nota, conEnlaces }) {
  return (
    <section className="pv-pagina" id="meso">
      <Cabecera equipo={equipo} titulo="Mesociclo" subtitulo={`${fechaLarga(semanas[0]?.lunes || hoyIso())} – ${fechaLarga(semanas[semanas.length - 1]?.fin || hoyIso())} · ${semanas.length} semanas`} derecha={equipo.nombre} />
      <table className="pv-meso">
        <thead><tr><th>Semana</th>{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => <th key={d}>{d}</th>)}<th>Objetivos</th></tr></thead>
        <tbody>{semanas.map((s) => (
          <tr key={s.lunes}>
            <td className="pv-meso__sem">{conEnlaces ? <a href={`#micro-${s.lunes}`} className="pv-enlace">Semana {s.semana} →</a> : <strong>Semana {s.semana}</strong>}<small>{s.titulo}</small><small>{s.sesiones} sesiones{s.partidos ? ` · ${s.partidos} partido${s.partidos > 1 ? 's' : ''}` : ''}</small></td>
            {s.dias.map((d) => {
              const items = [...d.manana, ...d.tarde]
              return <td key={d.fecha} className="pv-meso__dia">{d.descanso ? <span className="pv-mini pv-mini--libre">Libre</span> : items.map((x, i) => <span key={i} className={`pv-mini pv-c-${TIPOS[x.tipo].clase}`} title={[x.label, x.sub].filter(Boolean).join(' · ')}>{TIPOS[x.tipo].icono} {x.tipo === 'partido' ? x.label : TIPOS[x.tipo].corto}</span>)}</td>
            })}
            <td className="pv-meso__obj">{s.objetivos || <span className="pv-vacio">—</span>}{s.contenidos && <small>{s.contenidos}</small>}</td>
          </tr>
        ))}</tbody>
      </table>
      <Leyenda dias={semanas.flatMap((s) => s.dias)} />
      {nota && <p className="pv-nota">{nota}</p>}
    </section>
  )
}

// Editor de un día: lo que se cambia aquí sustituye a lo automático (se puede restaurar).
function EditorDia({ dia, pabellon, onGuardar, onRestaurar, onCerrar }) {
  const [items, setItems] = useState(() => [...dia.manana, ...dia.tarde].map(({ tipo, hora, label, sub, lugar, escudo }) => ({ tipo, hora: hora || '', label: label || '', sub: sub || '', lugar: lugar || '', escudo: escudo || null })))
  const cambiar = (i, patch) => setItems(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const anadir = () => setItems([...items, { tipo: 'tactica', hora: items[items.length - 1]?.hora || '', label: TIPOS.tactica.label, sub: '', lugar: pabellon, escudo: null }])
  const esLabelDeTipo = (l) => !l || Object.values(TIPOS).some((t) => t.label === l)
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal pv-editor" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={`Editar ${dia.nombre}`}>
        <div className="row spread" style={{ alignItems: 'flex-start' }}>
          <div><h3 style={{ margin: 0 }}>{dia.nombre} {fechaLarga(dia.fecha)}</h3><small className="muted">{dia.editado ? 'Editado a mano' : 'Generado desde calendario, sesiones y partidos'}</small></div>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onCerrar} aria-label="Cerrar"><X size={15} /></button>
        </div>
        <div className="pv-editor__lista">
          {items.map((x, i) => (
            <div key={i} className={`pv-editor__item pv-c-${TIPOS[x.tipo]?.clase || 'tactica'}`}>
              <div className="pv-editor__fila">
                <select value={x.tipo} onChange={(e) => cambiar(i, { tipo: e.target.value, label: esLabelDeTipo(x.label) ? TIPOS[e.target.value].label : x.label })} aria-label="Tipo">
                  {Object.entries(TIPOS).filter(([id]) => id !== 'descanso').map(([id, t]) => <option key={id} value={id}>{t.icono} {t.label}</option>)}
                </select>
                <input type="time" value={x.hora} onChange={(e) => cambiar(i, { hora: e.target.value })} aria-label="Hora" />
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setItems(items.filter((_, k) => k !== i))} aria-label="Quitar"><Trash2 size={14} /></button>
              </div>
              <input type="text" value={x.label} onChange={(e) => cambiar(i, { label: e.target.value })} placeholder={x.tipo === 'partido' ? 'vs Rival' : 'Título'} aria-label="Título" />
              <div className="pv-editor__fila">
                <input type="text" value={x.sub} onChange={(e) => cambiar(i, { sub: e.target.value })} placeholder={x.tipo === 'partido' ? 'Competición' : 'Detalle (contenido, responsable…)'} aria-label="Detalle" />
                <input type="text" value={x.lugar} onChange={(e) => cambiar(i, { lugar: e.target.value })} placeholder="Lugar" aria-label="Lugar" />
              </div>
            </div>
          ))}
          {!items.length && <p className="muted" style={{ textAlign: 'center', margin: '8px 0' }}>Sin actividades: el día saldrá como descanso.</p>}
          <button type="button" className="btn btn-ghost" onClick={anadir}><Plus size={14} /> Añadir actividad</button>
        </div>
        <div className="row spread" style={{ marginTop: 12 }}>
          {dia.editado ? <button type="button" className="btn btn-ghost" onClick={onRestaurar}><RotateCcw size={14} /> Volver a lo automático</button> : <span />}
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-ghost" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={() => onGuardar(items.map((x) => ({ ...x, label: x.label.trim() || TIPOS[x.tipo].label })))}>Guardar</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function PlanVisualView() {
  const org = getOrganizacion()
  const equipo = { corto: org.clubCorto || 'N', nombre: [org.clubNombre, org.equipo].filter(Boolean).join(' · '), escudo: getClubCrestFileId() }
  const pabellon = org.pabellonLocal?.nombre || ''
  const [modo, setModo] = useState('micro')
  const [lunes, setLunes] = useState(() => lunesDe(hoyIso()))
  const [semanas, setSemanas] = useState(5)
  const [nota, setNota] = useState(org.notaPlan ?? 'Los horarios pueden cambiar; cada semana se confirma el microciclo definitivo.')
  const [ediciones, setEdiciones] = useState(getPlanSemanal)
  const [editando, setEditando] = useState(null)
  const inicio = inicioTemporada()
  const total = modo === 'micro' ? 1 : semanas
  const datos = useMemo(() => datosRango(lunes, sumarDias(lunes, total * 7), ediciones, pabellon), [lunes, total, ediciones, pabellon])
  const micro = useMemo(() => microciclo(lunes, datos), [lunes, datos])
  const meso = useMemo(() => (modo === 'micro' ? [] : mesociclo(lunes, semanas, datos, getWeeklyGoals())), [modo, lunes, semanas, datos])

  function exportar() {
    document.body.classList.add('imprimir-plan')
    const quitar = () => { document.body.classList.remove('imprimir-plan'); window.removeEventListener('afterprint', quitar) }
    window.addEventListener('afterprint', quitar)
    window.print()
  }
  const guardarDia = (items) => { setEdiciones(setDiaPlanSemanal(editando.fecha, items)); setEditando(null) }
  const restaurarDia = () => { setEdiciones(setDiaPlanSemanal(editando.fecha, null)); setEditando(null) }

  return (
    <div>
      <PageHeader icon={CalendarRange} title="Microciclo y mesociclo" hint="Se genera desde el calendario, las sesiones y los partidos. Pulsa un día para cambiarlo a mano (siempre puedes volver a lo automático). Se exporta a PDF en horizontal; en «Mesociclo + microciclos» cada semana enlaza con su página." />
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
          {lunes !== lunesDe(hoyIso()) && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLunes(lunesDe(hoyIso()))}>Hoy</button>}
        </div>
        {modo !== 'micro' && <label className="row" style={{ gap: 6, fontSize: 13 }}>Semanas <input type="number" min={2} max={8} value={semanas} onChange={(e) => setSemanas(Math.max(2, Math.min(8, Number(e.target.value) || 5)))} style={{ width: 60 }} /></label>}
        <input type="text" value={nota} onChange={(e) => setNota(e.target.value)} onBlur={() => updateOrganizacion({ notaPlan: nota })} placeholder="Nota al pie (horarios, avisos…)" style={{ flex: 1, minWidth: 220 }} aria-label="Nota al pie" />
        <button type="button" className="btn btn-primary" onClick={exportar}><FileDown size={15} /> Exportar PDF</button>
      </div>
      <div className="pv-paginas">
        {modo === 'micro' && <PaginaMicro micro={micro} numero={numeroMicrociclo(lunes, inicio)} equipo={equipo} nota={nota} onEditar={setEditando} />}
        {modo !== 'micro' && <PaginaMeso semanas={meso} equipo={equipo} nota={nota} conEnlaces={modo === 'todo'} />}
        {modo === 'todo' && meso.map((s) => <PaginaMicro key={s.lunes} micro={s} numero={numeroMicrociclo(s.lunes, inicio)} equipo={equipo} nota={nota} enlaceMeso onEditar={setEditando} />)}
      </div>
      <p className="muted no-print" style={{ fontSize: 12 }}>En la ventana de imprimir elige «Guardar como PDF». Si no salen los colores, activa «Gráficos de fondo».</p>
      {editando && <EditorDia dia={editando} pabellon={pabellon} onGuardar={guardarDia} onRestaurar={restaurarDia} onCerrar={() => setEditando(null)} />}
    </div>
  )
}
