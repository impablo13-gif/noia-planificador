import { useMemo, useState } from 'react'
import { UsersRound, Printer } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { generarInformeGrupal } from '../informeGrupal/datos.js'
import { rangoPeriodo } from '../informe.js'
import { toISODate } from '../dateUtils.js'
import InformeGrupalManual from './InformeGrupalManual.jsx'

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

function Linea({ puntos }) {
  if (puntos.length < 2) return <p className="hint">Hacen falta al menos 2 partidos con resultado.</p>
  const W = 480; const H = 120; const max = puntos.at(-1).pts || 1
  const xy = puntos.map((p, k) => `${(k / (puntos.length - 1)) * (W - 20) + 10},${H - 10 - (p.pts / max) * (H - 20)}`).join(' ')
  return <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Puntos acumulados por partido" style={{ width: '100%', maxWidth: 480 }}><polyline points={xy} fill="none" stroke="var(--accent-600, currentColor)" strokeWidth="2" /></svg>
}

export default function InformeGrupalView() {
  const hoy = toISODate(new Date())
  const temp = rangoPeriodo('temporada', hoy)
  const [desde, setDesde] = useState(temp.desde)
  const [hasta, setHasta] = useState(hoy)
  const inf = useMemo(() => generarInformeGrupal({ desde, hasta }), [desde, hasta])
  const I = inf.indicadores
  const m = I.mitades
  return (
    <div className="stack">
      <PageHeader icon={UsersRound} title="Informe grupal" hint="Balance colectivo del periodo. Solo datos de Nexo; lo que no hay, se dice.">
        <label className="range-label">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="range-label">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <button className="btn" onClick={() => window.print()}><Printer size={14} /> Imprimir</button>
      </PageHeader>

      <section className="card"><h3>Competición</h3>
        <p className="hint">Sale de tus resultados anotados (liga, sin amistosos). No es la clasificación oficial.</p>
        <div className="pc-kpis">
          <Kpi i={I.pj} /><Kpi i={I.pts} /><Kpi i={I.ptsPartido} /><Kpi i={I.gf} /><Kpi i={I.gc} /><Kpi i={I.dg} />
          <Kpi i={I.ptsPartido_casa} /><Kpi i={I.ptsPartido_fuera} />{I.ritmoObjetivo && <Kpi i={I.ritmoObjetivo} />}
        </div>
        <Linea puntos={I.puntosAcum} />
        <p className="hint">1ª mitad ({m.primera.pj} partidos): {m.primera.ptsPartido ?? '—'} pts/partido, {m.primera.gfPartido ?? '—'} GF, {m.primera.gcPartido ?? '—'} GC · 2ª mitad ({m.segunda.pj}): {m.segunda.ptsPartido ?? '—'} pts/partido, {m.segunda.gfPartido ?? '—'} GF, {m.segunda.gcPartido ?? '—'} GC{m.suficiente ? '' : ' · muestra pequeña, no concluyente'}</p>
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

      <InformeGrupalManual dimensiones={inf.dimensiones} idsIndicadores={Object.values(I).filter((x) => x && x.id && x.label).map((x) => ({ id: x.id, label: x.label }))} />
    </div>
  )
}
