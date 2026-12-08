import { useEffect, useMemo, useState } from 'react'
import { UsersRound, Printer, Download, Eye } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import InformeGrupalManual from './InformeGrupalManual.jsx'
import { generarInformeGrupal } from '../informeGrupal/datos.js'
import { rangoPeriodo } from '../informe.js'
import { toISODate } from '../dateUtils.js'
import { getInformeGrupal, saveInformeGrupal, getFile, getClubCrestFileId } from '../db.js'
import { leerClasificacion } from '../resultados.js'
import { nombreNuestro } from '../marca.js'
import { normalizar } from '../informeGrupal/manual.js'
import { addSnapshot, removeSnapshot, entorno, evolucionPosicion, miFila } from '../informeGrupal/clasificacion.js'
import { renderCanvasHtml } from '../informeGrupal/canvas.js'
import { informeDocx } from '../informeGrupal/docx.js'
import { MIME_DOCX } from '../docxWriter.js'
import { renderInformeHtml, indicadoresCsv, SECCIONES } from '../informeGrupal/render.js'

const fmt = (i) => (i?.valor == null ? '—' : i.valor)

// Un indicador sin muestra suficiente se ve atenuado y lo dice: nunca se presenta como dato firme.
function Kpi({ i, suf = '' }) {
  return (
    <div className="pc-kpi" style={i.suficiente ? undefined : { opacity: 0.6 }} title={`${i.fuente} · ${i.tipo}${i.nota ? ` · ${i.nota}` : ''}`}>
      <strong>{fmt(i)}{i.valor == null ? '' : suf}</strong>
      <span>{i.label}{!i.suficiente && i.valor != null ? ` (muestra pequeña: n=${i.n}, mín. ${i.nMin})` : ''}</span>
    </div>
  )
}

function Linea({ puntos, etiqueta }) {
  if (puntos.length < 2) return <p className="hint">Hacen falta al menos 2 puntos.</p>
  const W = 480; const H = 120; const max = Math.max(...puntos) || 1
  const xy = puntos.map((p, k) => `${(k / (puntos.length - 1)) * (W - 20) + 10},${H - 10 - (p / max) * (H - 20)}`).join(' ')
  return <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={etiqueta} style={{ width: '100%', maxWidth: 480 }}><polyline points={xy} fill="none" stroke="var(--accent-600, currentColor)" strokeWidth="2" /></svg>
}

const blobADataUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(''); r.readAsDataURL(blob) })
function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export default function InformeGrupalView() {
  const hoy = toISODate(new Date())
  const temp = rangoPeriodo('temporada', hoy)
  const [desde, setDesde] = useState(temp.desde)
  const [hasta, setHasta] = useState(hoy)
  const [est, setEst] = useState(() => normalizar(getInformeGrupal()))
  const cambiar = (fn) => setEst((e) => { const n = fn(e); saveInformeGrupal(n); return n })
  const [secs, setSecs] = useState(SECCIONES.map((s) => s.id))
  const [lectura, setLectura] = useState('staff')
  const [crest, setCrest] = useState('')
  const [error, setError] = useState('')
  const inf = useMemo(() => generarInformeGrupal({ desde, hasta }), [desde, hasta])
  const I = inf.indicadores
  const m = I.mitades
  const catalogo = Object.values(I).filter((x) => x && x.id && x.label).map((x) => ({ id: x.id, label: x.label }))

  useEffect(() => { const id = getClubCrestFileId(); if (id) getFile(id).then((rec) => rec && blobADataUrl(rec.blob)).then((u) => u && setCrest(u)) }, [])

  const nombre = nombreNuestro()
  const filas = leerClasificacion(inf.org.clasificacionTexto || '')
  const ent = entorno(filas, nombre)
  const clasif = { entorno: ent, fechaTabla: inf.org.clasificacionFecha || '', evolucion: evolucionPosicion(est.clasif) }
  const html = (nivel) => renderInformeHtml({ org: inf.org, crest, indicadores: I, dimensiones: inf.dimensiones, estado: est, clasif, nivelLectura: nivel, secciones: secs, desde, hasta, generado: hoy })
  const guardarFoto = () => {
    try { setError(''); cambiar((e) => addSnapshot(e, { fecha: inf.org.clasificacionFecha || hoy, jornada: I.pj.valor, filas, nombre })) } catch (e) { setError(e.message) }
  }
  const imprimir = () => {
    const w = window.open('', '_blank'); if (!w) { setError('El navegador bloqueó la ventana de impresión'); return }
    w.document.write(html(lectura)); w.document.close(); w.focus(); setTimeout(() => w.print(), 400)
  }
  const word = () => {
    try {
      const crestBytes = crest.startsWith('data:image/png') || crest.startsWith('data:image/jpeg') ? Uint8Array.from(atob(crest.split(',')[1]), (c) => c.charCodeAt(0)) : undefined
      const bytes = informeDocx({ org: inf.org, crestBytes, indicadores: I, dimensiones: inf.dimensiones, estado: est, nivelLectura: lectura, desde, hasta, generado: hoy })
      descargar(`informe-grupal-${lectura}-${hoy}.docx`, bytes, MIME_DOCX)
    } catch (e) { setError(e.message) }
  }
  const canvas = () => { const w = window.open('', '_blank'); if (!w) { setError('El navegador bloqueó la ventana'); return } w.document.write(renderCanvasHtml({ org: inf.org, indicadores: I, dimensiones: inf.dimensiones, estado: est, desde, hasta })); w.document.close(); w.focus(); setTimeout(() => w.print(), 400) }
  const vista = () => { const w = window.open('', '_blank'); if (w) { w.document.write(html(lectura)); w.document.close() } else setError('El navegador bloqueó la vista previa') }
  const alternar = (id) => setSecs((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <div className="stack">
      <PageHeader icon={UsersRound} title="Informe grupal" hint="Balance colectivo del periodo. Solo datos de Nexo; lo que no hay, se dice.">
        <label className="range-label">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="range-label">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
      </PageHeader>

      <section className="card"><h3>Generar el informe</h3>
        <p className="hint">El mismo informe en dos lecturas. La de jugadores no incluye lesiones, RPE, bienestar, notas internas ni amenazas.</p>
        <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
          <label><input type="radio" name="lect" checked={lectura === 'staff'} onChange={() => setLectura('staff')} /> Cuerpo técnico</label>
          <label><input type="radio" name="lect" checked={lectura === 'jugadores'} onChange={() => setLectura('jugadores')} /> Jugadores</label>
        </div>
        {lectura === 'jugadores' && <p className="hint" role="note">⚠ Esta lectura incluye tal cual tu diagnóstico, los retos, el mensaje final, la rúbrica (comportamiento observado y consecuencia) y las fortalezas, mejoras y oportunidades del DAFO. Revisa que estén redactados para que los lea el grupo.</p>}
        <div className="row" style={{ gap: 10, flexWrap: 'wrap', margin: '8px 0' }}>{SECCIONES.map((s) => <label key={s.id}><input type="checkbox" checked={secs.includes(s.id)} onChange={() => alternar(s.id)} /> {s.label}</label>)}</div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={vista}><Eye size={14} /> Vista previa</button>
          <button className="btn" onClick={imprimir}><Printer size={14} /> Imprimir / PDF</button>
          <button className="btn" onClick={() => descargar(`informe-grupal-${lectura}-${hoy}.html`, html(lectura), 'text/html')}><Download size={14} /> HTML</button>
          <button className="btn" onClick={word}><Download size={14} /> Word</button>
          <button className="btn" onClick={canvas}><Printer size={14} /> Canvas A4 (1 hoja)</button>
          <button className="btn" onClick={() => descargar(`indicadores-${hoy}.csv`, `﻿${indicadoresCsv(I)}`, 'text/csv')}><Download size={14} /> CSV indicadores</button>
        </div>
        {error && <p className="hint" role="alert">⚠ {error}</p>}
      </section>

      <section className="card"><h3>Competición</h3>
        <p className="hint">Sale de tus resultados anotados (liga, sin amistosos). No es la clasificación oficial.</p>
        <div className="pc-kpis">
          <Kpi i={I.pj} /><Kpi i={I.pts} /><Kpi i={I.ptsPartido} /><Kpi i={I.gf} /><Kpi i={I.gc} /><Kpi i={I.dg} />
          <Kpi i={I.ptsPartido_casa} /><Kpi i={I.ptsPartido_fuera} />{I.ritmoObjetivo && <Kpi i={I.ritmoObjetivo} />}
        </div>
        <Linea puntos={I.puntosAcum.map((p) => p.pts)} etiqueta="Puntos acumulados por partido" />
        <p className="hint">1ª mitad ({m.primera.pj} partidos): {m.primera.ptsPartido ?? '—'} pts/partido, {m.primera.gfPartido ?? '—'} GF, {m.primera.gcPartido ?? '—'} GC · 2ª mitad ({m.segunda.pj}): {m.segunda.ptsPartido ?? '—'} pts/partido, {m.segunda.gfPartido ?? '—'} GF, {m.segunda.gcPartido ?? '—'} GC{m.suficiente ? '' : ' · muestra pequeña, no concluyente'}</p>
      </section>

      <section className="card"><h3>Clasificación oficial</h3>
        {ent.length ? (<>
          <p className="hint">Tabla copiada el {clasif.fechaTabla || 'fecha desconocida'} (Clasificación y jornada). No se actualiza sola.</p>
          <table className="table"><thead><tr><th>Pos</th><th>Equipo</th><th>Pts</th><th>Distancia</th></tr></thead>
            <tbody>{ent.map((f) => <tr key={f.pos} style={f.esMio ? { fontWeight: 700 } : undefined}><td>{f.pos}</td><td>{f.equipo}</td><td>{f.puntos}</td><td>{f.esMio ? '—' : `${f.distancia > 0 ? '+' : ''}${f.distancia}`}</td></tr>)}</tbody></table>
          <button className="btn" onClick={guardarFoto} disabled={!miFila(filas, nombre)}>Guardar foto de la tabla ({clasif.fechaTabla || hoy})</button>
        </>) : <p className="hint">No hay tabla pegada (o tu equipo no sale en ella). Pégala en Análisis → Clasificación y jornada.</p>}
        {est.clasif.length > 0 && <p className="hint">Fotos guardadas: {est.clasif.map((s) => <span key={s.fecha}>{s.fecha}: {s.pos}º ({s.puntos} pts) <button className="btn btn--sm" onClick={() => window.confirm(`Eliminar la foto del ${s.fecha}`) && cambiar((e) => removeSnapshot(e, s.fecha))}>×</button> </span>)}</p>}
        {clasif.evolucion.suficiente ? <Linea puntos={est.clasif.map((s) => -s.pos)} etiqueta="Evolución de la posición" /> : <p className="hint">La evolución de posición necesita al menos 2 fotos de la tabla en fechas distintas.</p>}
      </section>

      <section className="card"><h3>Evaluación por dimensión</h3>
        <p className="hint">Convención editable del staff; cada dimensión con su propia unidad, sin nota global. Compara con tu objetivo o con la 1ª mitad, no con equipos externos.</p>
        <ul className="list">{inf.dimensiones.map((d) => (
          <li key={d.dimension} className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ minWidth: 200 }}>{d.dimension}</strong><span className="badge">{d.nivel.label}</span>
            <span className="hint">{d.criterios.map((c) => `${c.label}: ${c.valor ?? '—'} vs ${c.referencia ?? '—'}`).join(' · ')}</span>
          </li>))}</ul>
      </section>

      <section className="card"><h3>Juego (partidos con informe Quinteto)</h3>
        <div className="pc-kpis">{['tirosPartido', 'tirosPuertaPartido', 'pctPuerta', 'conversion', 'ocasionesFavor', 'ocasionesContra', 'paradasPartido', 'balanceRec'].map((k) => <Kpi key={k} i={I[k]} />)}</div>
        {I.fases.filas.length ? (
          <table className="table"><thead><tr><th>Fase de juego</th><th>Goles a favor</th><th>Goles en contra</th></tr></thead>
            <tbody>{I.fases.filas.map((f) => <tr key={f.fase}><td>{f.fase}</td><td>{f.favor}</td><td>{f.contra}</td></tr>)}</tbody></table>
        ) : <p className="hint">Sin goles etiquetados por fase en este periodo.</p>}
        <p className="hint">Frecuencia, no eficacia: no hay registro de intentos por fase.</p>
      </section>

      <section className="card"><h3>Disponibilidad, carga y entreno</h3>
        <div className="pc-kpis">{['asistencia', 'ausenciaLesion', 'lesionesNuevas', 'rpeMedio', 'bienestarMedio', 'sesiones', 'minutosEntreno'].map((k) => <Kpi key={k} i={I[k]} suf={k === 'asistencia' || k === 'ausenciaLesion' ? '%' : ''} />)}</div>
        <p className="hint">RPE y bienestar son percepción de los jugadores. Lesiones: solo recuento colectivo. Cantidad de entreno no mide calidad de aprendizaje.</p>
      </section>

      <InformeGrupalManual est={est} cambiar={cambiar} dimensiones={inf.dimensiones} idsIndicadores={catalogo} />
    </div>
  )
}
