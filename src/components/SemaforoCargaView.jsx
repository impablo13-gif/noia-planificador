import { useEffect, useMemo, useState } from 'react'
import { Gauge, X } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { sugerenciasCarga, UMBRALES_ACWR, cargasDiarias } from '../staffVirtual.js'
import { monotonia } from '../futsalPro.js'
import { datosStaff, semaforo } from './staffDatos.js'

const NIVEL = {
  muy_alto: { label: 'Muy alta', color: 'var(--danger-600)', bg: 'var(--danger-100)', consejo: 'Valora bajar volumen o intensidad un día y vigila molestias.' },
  alto: { label: 'Alta', color: 'var(--warn-600)', bg: 'var(--warn-100)', consejo: 'Vigila: evita sumar un día extra de alta intensidad esta semana.' },
  ok: { label: 'Normal', color: 'var(--success-600)', bg: 'var(--success-100)', consejo: 'En su zona habitual: puede seguir el plan.' },
  bajo: { label: 'Baja', color: 'var(--blue-600, #2563eb)', bg: 'var(--blue-100, #dbeafe)', consejo: 'Carga por debajo de lo habitual: si está sano, puede asumir más; ojo con el destreno.' },
  sin_datos: { label: 'Sin datos', color: 'var(--ink-500)', bg: 'var(--gray-100)', consejo: 'Sin RPE suficiente: pídelo tras entrenos y partidos (Bienestar o Modo pista).' },
}
const ORDEN = ['muy_alto', 'alto', 'ok', 'bajo', 'sin_datos']
const MAX = 2
const BANDAS = [
  [0, UMBRALES_ACWR.bajo, 'var(--blue-500)'],
  [UMBRALES_ACWR.bajo, UMBRALES_ACWR.alto, 'var(--success-600)'],
  [UMBRALES_ACWR.alto, UMBRALES_ACWR.muyAlto, 'var(--warn-600)'],
  [UMBRALES_ACWR.muyAlto, MAX, 'var(--danger-600)'],
]
const CX = 80
const CY = 82
const RAD = 64

const punto = (ratio, rad) => { const a = Math.PI * (1 - Math.min(ratio, MAX) / MAX); return [CX + rad * Math.cos(a), CY - rad * Math.sin(a)] }
const arco = (r0, r1) => { const [x0, y0] = punto(r0, RAD); const [x1, y1] = punto(r1, RAD); return `M ${x0} ${y0} A ${RAD} ${RAD} 0 0 1 ${x1} ${y1}` }

// Medidor semicircular de la ratio carga aguda / crónica. La aguja entra
// animada desde cero; sin datos queda en reposo y en gris.
function Medidor({ ratio, nivel }) {
  const [listo, setListo] = useState(false)
  useEffect(() => { const t = requestAnimationFrame(() => setListo(true)); return () => cancelAnimationFrame(t) }, [])
  const grados = ratio == null || !listo ? 0 : (Math.min(ratio, MAX) / MAX) * 180
  return (
    <svg viewBox="0 0 160 112" className="sc-medidor" role="img" aria-label={ratio == null ? 'Sin datos de carga' : `Ratio de carga ${ratio}`}>
      <path d={arco(0, MAX)} stroke="var(--gray-200)" strokeWidth="13" fill="none" />
      {BANDAS.map(([a, b, c]) => <path key={a} d={arco(a + 0.012, b - 0.012)} stroke={c} strokeWidth="13" fill="none" opacity={ratio == null ? 0.25 : 0.92} />)}
      <g style={{ transform: `rotate(${grados}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: 'transform .8s cubic-bezier(.2,.9,.3,1.15)' }}>
        <line x1={CX} y1={CY} x2={CX - (RAD - 14)} y2={CY} stroke={ratio == null ? 'var(--ink-300)' : 'var(--ink-900)'} strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx={CX} cy={CY} r="6" fill={NIVEL[nivel].color} stroke="var(--surface)" strokeWidth="2" />
      <text x={CX} y="108" textAnchor="middle" className="sc-medidor__valor">{ratio == null ? '—' : `${ratio}×`}</text>
    </svg>
  )
}

// 28 días de carga: los 7 últimos en color, el resto atenuado; violeta = día con otro equipo.
function Barras({ dias, diarias, alto = 30, grande = false }) {
  const mx = Math.max(1, ...dias.map((f) => diarias[f]?.carga || 0))
  return (
    <div className={`sc-barras${grande ? ' sc-barras--grande' : ''}`} style={{ height: alto }}>
      {dias.map((f, i) => {
        const x = diarias[f]
        return <i key={f} className={`${i >= 21 ? 'es-reciente' : ''}${x?.otroEquipo ? ' es-otro' : ''}${x?.estimada ? ' es-estimada' : ''}`} style={{ height: x ? `${Math.max(8, (x.carga / mx) * 100)}%` : '3px' }} title={`${f}: ${x ? Math.round(x.carga) : 0} UA${x?.otroEquipo ? ' (otro equipo)' : ''}${x?.estimada ? ' · estimada' : ''}`} />
      })}
    </div>
  )
}

// Semáforo de carga: carga de la última semana frente a la media semanal del
// último mes (RPE × minutos), sumando lo hecho con otros equipos del club.
export default function SemaforoCargaView() {
  const d = useMemo(() => datosStaff(), [])
  const filas = useMemo(() => semaforo(d), [d])
  const diarias = useMemo(() => Object.fromEntries(filas.map((f) => [f.player.id, cargasDiarias({ playerId: f.player.id, nombre: f.player.nombre, bienestar: d.bienestar, sesiones: d.sesiones, partidos: d.partidos, movs: d.movs, hasta: d.hoy })])), [filas, d])
  const dias28 = useMemo(() => Array.from({ length: 28 }, (_, i) => { const t = new Date(`${d.hoy}T12:00`); t.setDate(t.getDate() - 27 + i); return t.toISOString().slice(0, 10) }), [d.hoy])
  const [filtro, setFiltro] = useState('todos')
  const [orden, setOrden] = useState('riesgo')
  const [selId, setSelId] = useState(null)

  const cuenta = useMemo(() => Object.fromEntries(ORDEN.map((n) => [n, filas.filter((f) => f.nivel === n).length])), [filas])
  const visibles = useMemo(() => filas
    .filter((f) => filtro === 'todos' || f.nivel === filtro)
    .sort((a, b) => (orden === 'nombre' ? a.player.nombre.localeCompare(b.player.nombre) : (b.ratio ?? -1) - (a.ratio ?? -1))), [filas, filtro, orden])
  const sel = filas.find((f) => f.player.id === selId) || null
  const conDatos = filas.length - cuenta.sin_datos
  const enZona = cuenta.ok + cuenta.bajo

  return (
    <div>
      <PageHeader icon={Gauge} title="Semáforo de carga" hint={`Carga de los últimos 7 días frente a la media semanal de las 4 últimas (RPE × minutos). Por encima de ${UMBRALES_ACWR.alto} conviene vigilar; por encima de ${UMBRALES_ACWR.muyAlto}, ajustar. Incluye los días con otro equipo.`} />
      <SugerenciasPanel modulo="carga" titulo="Carga" items={sugerenciasCarga(filas, d.hoy)} />

      {filas.length === 0 && <p className="ops-empty">Da de alta la plantilla para ver su carga.</p>}
      {filas.length > 0 && conDatos === 0 && <p className="ops-empty">Con el RPE de los jugadores (Bienestar o Modo pista) el semáforo se calcula solo.</p>}

      {filas.length > 0 && (
        <section className="sc-resumen card">
          <div className="sc-resumen__titulo">
            <strong>{conDatos ? `${enZona} de ${conDatos}` : '—'}</strong>
            <span>{conDatos ? 'jugadores en zona normal o baja' : 'sin datos todavía'}</span>
          </div>
          <div className="sc-reparto" role="group" aria-label="Reparto del equipo por nivel de carga">
            {ORDEN.filter((n) => cuenta[n] > 0).map((n) => <span key={n} style={{ flex: cuenta[n], background: NIVEL[n].color }} title={`${NIVEL[n].label}: ${cuenta[n]}`} />)}
          </div>
          <div className="sc-filtros">
            <button type="button" className={`chip${filtro === 'todos' ? ' is-active' : ''}`} onClick={() => setFiltro('todos')}>Todos · {filas.length}</button>
            {ORDEN.filter((n) => cuenta[n] > 0).map((n) => (
              <button key={n} type="button" className={`chip sc-chip${filtro === n ? ' is-active' : ''}`} onClick={() => setFiltro(filtro === n ? 'todos' : n)}>
                <i style={{ background: NIVEL[n].color }} /> {NIVEL[n].label} · {cuenta[n]}
              </button>
            ))}
            <select value={orden} onChange={(e) => setOrden(e.target.value)} aria-label="Ordenar" className="sc-orden">
              <option value="riesgo">Mayor carga primero</option>
              <option value="nombre">Por nombre</option>
            </select>
          </div>
        </section>
      )}

      <div className="sc-grid">
        {visibles.map((f) => {
          const n = NIVEL[f.nivel]
          const mo = monotonia(diarias[f.player.id], d.hoy)
          return (
            <button key={f.player.id} type="button" className={`sc-card${selId === f.player.id ? ' is-sel' : ''}`} style={{ '--nivel': n.color }} onClick={() => setSelId(selId === f.player.id ? null : f.player.id)} aria-pressed={selId === f.player.id}>
              <span className="sc-card__cab">
                <PlayerAvatar fileId={f.player.fotoFileId} size="sm" />
                <span className="sc-card__nombre">{f.player.nombre}</span>
                <span className="pc-estado" style={{ color: n.color, background: n.bg }}>{n.label}</span>
              </span>
              <Medidor ratio={f.ratio} nivel={f.nivel} />
              <Barras dias={dias28} diarias={diarias[f.player.id]} />
              <span className="sc-card__pie">
                {f.aguda ? `${f.aguda} UA esta semana` : 'sin carga esta semana'}
                {mo.alta && <b className="sc-flag" title="Semana demasiado uniforme">monotonía</b>}
                {f.otroEquipo > 0 && <b className="sc-flag sc-flag--otro">{f.otroEquipo} d otro equipo</b>}
              </span>
            </button>
          )
        })}
      </div>
      {visibles.length === 0 && filas.length > 0 && <p className="ops-empty">Nadie en este nivel.</p>}

      {sel && (() => {
        const n = NIVEL[sel.nivel]
        const mo = monotonia(diarias[sel.player.id], d.hoy)
        return (
          <section className="sc-detalle card" style={{ '--nivel': n.color }} aria-label={`Detalle de ${sel.player.nombre}`}>
            <div className="sc-detalle__cab">
              <PlayerAvatar fileId={sel.player.fotoFileId} size="card" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3>{sel.player.nombre}</h3>
                <span className="pc-estado" style={{ color: n.color, background: n.bg }}>{n.label}{sel.ratio != null ? ` · ${sel.ratio}×` : ''}</span>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setSelId(null)} aria-label="Cerrar detalle"><X size={16} /></button>
            </div>
            <p className="sc-detalle__consejo">{n.consejo}</p>
            <Barras dias={dias28} diarias={diarias[sel.player.id]} alto={110} grande />
            <div className="sc-ejex"><span>hace 4 semanas</span><span>hace 2</span><span>hoy</span></div>
            <dl className="sc-datos">
              <div><dt>Esta semana</dt><dd>{sel.aguda || 0} UA</dd></div>
              <div><dt>Media semanal (4 sem.)</dt><dd>{sel.cronicaSemanal || 0} UA</dd></div>
              <div><dt>Monotonía</dt><dd className={mo.alta ? 'neg' : ''}>{mo.monotonia ?? '—'}</dd></div>
              <div><dt>Strain</dt><dd>{mo.strain ?? '—'}</dd></div>
              <div><dt>Días con otro equipo</dt><dd>{sel.otroEquipo || 0}</dd></div>
              <div><dt>Datos estimados</dt><dd>{sel.estimados || 0}</dd></div>
            </dl>
          </section>
        )
      })()}

      <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>Franja verde = zona habitual ({UMBRALES_ACWR.bajo}–{UMBRALES_ACWR.alto}). Monotonía (Foster): por encima de 2, semana demasiado uniforme; conviene alternar días duros y suaves. Los días con otro equipo sin RPE se estiman (RPE 6 × minutos registrados o 75').</p>
    </div>
  )
}
