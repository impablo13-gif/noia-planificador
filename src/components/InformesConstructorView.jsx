import { tieneFuncion } from '../ediciones.js'
import { useMemo, useState } from 'react'
import { FileBarChart, Save, Download, Printer, Copy, Check, Trash2, ChevronDown, ChevronUp, Users, Film, Database, SlidersHorizontal, LayoutTemplate } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { PreguntarAqui } from './IaComponents.jsx'
import { getPartidosNpa, getAnalisisAtalaya, getPlayers, getAsistencia, getBienestar, getInformesGuardados, saveInformeGuardado, updateAnalisisAtalaya, removeInformeGuardado, getOrganizacion } from '../db.js'
import { wellnessScore } from '../bienestarStats.js'
import { construirTabla, catalogoMetricas, formatear, tablaACsv, PARTES, seleccionarPartidos, listaTramos, TAMANOS_TRAMO, METRICAS_CON_TRAMO } from '../informesEngine.js'

const VACIO = { titulo: 'Nuevo informe', partidos: [], desde: '', hasta: '', rival: '', competicion: '', partes: [], tramos: [], tramoMin: 5, jugadores: [], metricas: ['pj', 'minutos', 'goals', 'assists'], agrupar: 'jugador', por40: false, minMinutos: 0, metricaMatriz: 'minutos', orden: { id: 'minutos', dir: 'desc' }, analisis: [], conclusiones: '' }

const PLANTILLAS = [
  { titulo: 'Participación y minutos', metricas: ['pj', 'minutos', 'minPorPartido', 'asis:pct'], agrupar: 'jugador', orden: { id: 'minutos', dir: 'desc' } },
  { titulo: 'Producción ofensiva', metricas: ['minutos', 'goals', 'assists', 'golesAsist', 'tiros', 'pctPuerta', 'conversion'], agrupar: 'jugador', orden: { id: 'golesAsist', dir: 'desc' } },
  { titulo: 'Ataque por 40 minutos', metricas: ['minutos', 'goals', 'assists', 'shotsOn', 'tiros'], agrupar: 'jugador', por40: true, minMinutos: 40, orden: { id: 'goals', dir: 'desc' } },
  { titulo: 'Defensa y transición', metricas: ['minutos', 'recoveries', 'turnovers', 'balanceRec', 'gcPista', 'masMenos'], agrupar: 'jugador', orden: { id: 'masMenos', dir: 'desc' } },
  { titulo: 'Impacto en pista (+/−)', metricas: ['minutos', 'gfPista', 'gcPista', 'masMenos'], agrupar: 'jugador', orden: { id: 'masMenos', dir: 'desc' } },
  { titulo: 'Rendimiento por partes', metricas: ['goals', 'tiros', 'recoveries', 'turnovers', 'gfPista', 'gcPista'], agrupar: 'parte' },
  { titulo: 'Goles por tramo (5\')', metricas: ['minutos', 'goals', 'gfPista', 'gcPista', 'masMenos'], agrupar: 'tramo', tramoMin: 5 },
  { titulo: 'Arranques y cierres de parte', metricas: ['minutos', 'goals', 'gfPista', 'gcPista', 'masMenos'], agrupar: 'jugador', tramoMin: 5, tramos: ['1:0', '1:3', '2:0', '2:3'], orden: { id: 'masMenos', dir: 'desc' } },
  { titulo: 'Últimos 5\' por jugador', metricas: ['minutos', 'gfPista', 'gcPista', 'masMenos'], agrupar: 'jugador', tramoMin: 5, tramos: ['1:3', '2:3'], orden: { id: 'minutos', dir: 'desc' } },
  { titulo: 'Partido a partido (equipo)', metricas: ['goals', 'tiros', 'pctPuerta', 'recoveries', 'turnovers', 'fouls'], agrupar: 'partido' },
  { titulo: 'Evolución de minutos', agrupar: 'matriz', metricaMatriz: 'minutos', metricas: [] },
  { titulo: 'Porteros', metricas: ['pj', 'minutos', 'saves', 'gkOneVsOne', 'gkInterceptions', 'pctDistribucion', 'gcPista'], agrupar: 'jugador', soloPorteros: true },
  { titulo: 'Disciplina', metricas: ['fouls', 'foulsReceived', 'yellow', 'red'], agrupar: 'jugador', orden: { id: 'fouls', dir: 'desc' } },
  { titulo: 'Vídeo + estadística', metricas: ['minutos', 'goals', 'recoveries', 'turnovers'], conVideo: true, agrupar: 'jugador' },
  { titulo: 'Carga y bienestar', metricas: ['pj', 'minutos', 'asis:pct', 'bien:rpe', 'bien:score'], agrupar: 'jugador' },
]

function Seccion({ titulo, icon: Icon, children, abierta: inicial = true, extra }) {
  const [abierta, setAbierta] = useState(inicial)
  return (
    <section className="ib-sec">
      <button type="button" className="ib-sec__head" onClick={() => setAbierta((a) => !a)} aria-expanded={abierta}>
        <span><Icon size={14} /> {titulo}</span>
        <span className="row" style={{ gap: 6 }}>{extra}{abierta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      </button>
      {abierta && <div className="ib-sec__body">{children}</div>}
    </section>
  )
}

const toggle = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v])

// Constructor de informes: mezcla partidos de Quinteto, análisis de vídeo de
// Atalaya, asistencia y bienestar, con los jugadores, métricas, partidos y
// partes que se elijan.
export default function InformesConstructorView() {
  const org = getOrganizacion()
  const [verAnalisis, setVerAnalisis] = useState(0)
  const datos = useMemo(() => ({
    partidos: getPartidosNpa(),
    analisis: getAnalisisAtalaya(),
    players: getPlayers(),
    asistencia: getAsistencia(),
    bienestar: getBienestar().map((e) => ({ ...e, score: wellnessScore(e) })),
  }), [verAnalisis])
  const [cfg, setCfg] = useState(VACIO)
  const [guardados, setGuardados] = useState(getInformesGuardados)
  const [metGrafico, setMetGrafico] = useState('')
  const [copied, setCopied] = useState(false)
  const set = (patch) => setCfg((c) => ({ ...c, ...patch }))
  const catalogo = useMemo(() => catalogoMetricas(datos.analisis), [datos])
  const duracionParte = Math.max(20, ...datos.partidos.map((p) => Number(p.halfLength) || 20))
  const tramosDisponibles = listaTramos(cfg.tramoMin, duracionParte)
  const tiempoActivo = cfg.tramos.length > 0 || cfg.agrupar === 'tramo'
  const tabla = useMemo(() => construirTabla(datos, cfg), [datos, cfg])
  const rivales = [...new Set(datos.partidos.map((p) => p.rivalName).filter(Boolean))].sort()
  const competiciones = [...new Set(datos.partidos.map((p) => p.competition).filter(Boolean))].sort()
  const partidosFiltrables = seleccionarPartidos(datos.partidos, { ...cfg, partidos: [] })
  const conPartes = datos.partidos.filter((p) => (p.halves || []).length).length
  const colGrafico = tabla.columnas.find((c) => c.id === metGrafico) || tabla.columnas[0]
  const maxG = colGrafico ? Math.max(1, ...tabla.filas.map((f) => Math.abs(f.valores[colGrafico.id] ?? 0))) : 1

  function aplicarPlantilla(p) {
    const jugadores = p.soloPorteros ? datos.players.filter((x) => x.posicion === 'Portero').map((x) => x.id) : []
    const metricas = p.conVideo ? [...p.metricas, ...catalogo.filter((m) => m.fuente === 'atalaya').slice(0, 6).map((m) => m.id)] : p.metricas
    setCfg({ ...VACIO, ...p, metricas, jugadores, orden: p.orden || ((p.agrupar || 'jugador') === 'jugador' ? VACIO.orden : {}) })
  }

  function guardar() {
    const nombre = window.prompt('Nombre del informe', cfg.titulo)
    if (!nombre?.trim()) return
    setGuardados(saveInformeGuardado({ id: cfg._id, nombre: nombre.trim(), config: { ...cfg, titulo: nombre.trim() } }))
    set({ titulo: nombre.trim() })
  }

  function descargar(nombre, blob) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nombre
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const slug = (cfg.titulo || 'informe').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()

  async function excel() {
    const XLSX = await import('xlsx-js-style')
    const aoa = [[cfg.titulo], [], ['', ...tabla.columnas.map((c) => c.label)], ...tabla.filas.map((f) => [f.label, ...tabla.columnas.map((c) => {
      const v = f.valores[c.id]
      return v == null ? '' : c.fmt === 'int' ? Math.round(v) : Math.round(v * 10) / 10
    })])]
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!cols'] = [{ wch: 24 }, ...tabla.columnas.map(() => ({ wch: 14 }))]
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Informe')
    XLSX.writeFile(wb, `${slug}.xlsx`)
  }

  const csv = tablaACsv(tabla, cfg.titulo)
  const ordenarPor = (id) => set({ orden: { id, dir: cfg.orden?.id === id && cfg.orden.dir === 'desc' ? 'asc' : 'desc' } })
  const metricasPorFuente = [
    ['quinteto', 'Partidos (Quinteto / NPA)'],
    ['atalaya', 'Vídeo (Atalaya)'],
    ['asistencia', 'Asistencia'],
    ['bienestar', 'Bienestar'],
  ]

  return (
    <div className="ib">
      <PageHeader icon={FileBarChart} title="Constructor de informes" hint={`Mezcla ${datos.partidos.length} partidos de Quinteto (${conPartes} con desglose por parte), ${datos.analisis.length} análisis de Atalaya, asistencia y bienestar.`}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={guardar}><Save size={14} /> Guardar</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => descargar(`${slug}.csv`, new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }))}><Download size={14} /> CSV</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={excel}><Download size={14} /> Excel</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
      </PageHeader>

      <div className="ib-plantillas no-print">
        <span className="muted"><LayoutTemplate size={13} /> Plantillas:</span>
        {PLANTILLAS.map((p) => <button key={p.titulo} type="button" className="mini-chip" onClick={() => aplicarPlantilla(p)}>{p.titulo}</button>)}
      </div>
      {guardados.length > 0 && (
        <div className="ib-plantillas no-print">
          <span className="muted"><Save size={13} /> Mis informes:</span>
          {guardados.map((g) => (
            <span key={g.id} className="favorite-chip">
              <button type="button" onClick={() => setCfg({ ...VACIO, ...g.config, _id: g.id })}>{g.nombre}</button>
              <button type="button" aria-label={`Borrar ${g.nombre}`} onClick={() => window.confirm(`¿Borrar el informe «${g.nombre}»?`) && setGuardados(removeInformeGuardado(g.id))}><Trash2 size={11} /></button>
            </span>
          ))}
        </div>
      )}

      <div className="ib-layout">
        <aside className="ib-config no-print">
          <Seccion titulo="Partidos" icon={Database} extra={<span className="muted" style={{ fontSize: 11.5 }}>{cfg.partidos.length || 'todos'}</span>}>
            <div className="grid cols-2">
              <label className="range-label">Desde <input type="date" value={cfg.desde} onChange={(e) => set({ desde: e.target.value })} /></label>
              <label className="range-label">Hasta <input type="date" value={cfg.hasta} onChange={(e) => set({ hasta: e.target.value })} /></label>
            </div>
            <select value={cfg.rival} onChange={(e) => set({ rival: e.target.value })} aria-label="Rival"><option value="">Todos los rivales</option>{rivales.map((r) => <option key={r}>{r}</option>)}</select>
            {competiciones.length > 0 && <select value={cfg.competicion} onChange={(e) => set({ competicion: e.target.value })} aria-label="Competición"><option value="">Todas las competiciones</option>{competiciones.map((c) => <option key={c}>{c}</option>)}</select>}
            <div className="ib-lista">
              {partidosFiltrables.length === 0 && <p className="ops-empty">No hay partidos importados en el rango.</p>}
              {partidosFiltrables.map((p) => (
                <label key={p.id} className="ib-check">
                  <input type="checkbox" checked={cfg.partidos.includes(p.id)} onChange={() => set({ partidos: toggle(cfg.partidos, p.id) })} />
                  <span>{p.date} · {p.rivalName} <span className="muted">{p.teamGoals}-{p.rivalScore}{(p.halves || []).length ? '' : ' · sin partes'}</span></span>
                </label>
              ))}
            </div>
            <span className="muted" style={{ fontSize: 12 }}>Sin marcar ninguno = todos los del filtro.</span>
          </Seccion>

          {tieneFuncion('atalaya') && <Seccion titulo="Vídeo (Atalaya)" icon={Film} abierta={false} extra={<span className="muted" style={{ fontSize: 11.5 }}>{cfg.analisis.length || (datos.analisis.length ? 'todos' : '0')}</span>}>
            {datos.analisis.length === 0 && <p className="muted" style={{ fontSize: 12 }}>Importa la copia (.json) de un análisis de Atalaya en Herramientas.</p>}
            {datos.analisis.map((a) => (
              <div key={a.id} className="ib-analisis">
                <label className="ib-check">
                  <input type="checkbox" checked={cfg.analisis.includes(a.id)} onChange={() => set({ analisis: toggle(cfg.analisis, a.id) })} />
                  <span>{a.nombre} <span className="muted">{a.jugadas} jugadas{a.conPartes ? ' · con partes' : ''}</span></span>
                </label>
                <select value={a.partidoId || ''} onChange={(e) => { updateAnalisisAtalaya(a.id, { partidoId: e.target.value || null }); setVerAnalisis((v) => v + 1) }} aria-label={`Partido del análisis ${a.nombre}`}>
                  <option value="">Sin vincular a partido</option>
                  {datos.partidos.map((p) => <option key={p.id} value={p.id}>{p.date} · {p.rivalName}</option>)}
                </select>
              </div>
            ))}
            <span className="muted" style={{ fontSize: 12 }}>Vincula cada análisis a su partido para filtrarlo por fechas/rival y verlo en las vistas por partido. Sin marcar = todos los del filtro.</span>
          </Seccion>}

          <Seccion titulo="Partes" icon={SlidersHorizontal}>
            <div className="chip-group">
              {PARTES.map((pt) => <button key={pt.id} type="button" className={`chip chip--xs${cfg.partes.includes(pt.id) ? ' is-active' : ''}`} onClick={() => set({ partes: toggle(cfg.partes, pt.id) })}>{pt.label}</button>)}
            </div>
            <span className="muted" style={{ fontSize: 12 }}>Ninguna = partido completo.</span>
          </Seccion>

          <Seccion titulo="Tramos de partido" icon={SlidersHorizontal} abierta={false} extra={<span className="muted" style={{ fontSize: 11.5 }}>{cfg.tramos.length ? `${cfg.tramos.length} de ${cfg.tramoMin}'` : 'todo'}</span>}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <span className="muted" style={{ fontSize: 12 }}>Tramos de</span>
              <div className="segmented">
                {TAMANOS_TRAMO.map((t) => <button key={t} type="button" className={cfg.tramoMin === t ? 'is-active' : ''} onClick={() => set({ tramoMin: t, tramos: [] })}>{t}'</button>)}
              </div>
            </div>
            {[1, 2, 3].map((h) => (
              <div key={h} className="chip-group">
                {tramosDisponibles.filter((t) => t.parte === h).map((t) => <button key={t.id} type="button" className={`chip chip--xs${cfg.tramos.includes(t.id) ? ' is-active' : ''}`} onClick={() => set({ tramos: toggle(cfg.tramos, t.id) })}>{t.label}</button>)}
              </div>
            ))}
            <div className="chip-group">
              <button type="button" className="mini-chip" onClick={() => set({ tramos: tramosDisponibles.filter((t) => t.parte < 3 && (t.desde === 0)).map((t) => t.id) })}>Arranques de parte</button>
              <button type="button" className="mini-chip" onClick={() => set({ tramos: tramosDisponibles.filter((t) => t.parte < 3 && t.hasta === duracionParte).map((t) => t.id) })}>Finales de parte</button>
              <button type="button" className="mini-chip" onClick={() => set({ tramos: [] })}>Todo el partido</button>
            </div>
            <span className="muted" style={{ fontSize: 12 }}>Con tramos, los datos salen del minuto de cada rotación y de cada gol de Quinteto (minutos, goles, asistencias, goles en pista, +/−) y del minuto de cada jugada de Atalaya. Usa «Por tramo» en Vista para ver una fila por tramo.</span>
          </Seccion>

          <Seccion titulo="Jugadores" icon={Users} extra={<span className="muted" style={{ fontSize: 11.5 }}>{cfg.jugadores.length || 'todos'}</span>}>
            <div className="chip-group">
              {['Portero', 'Cierre', 'Ala', 'Pívot'].map((pos) => (
                <button key={pos} type="button" className="chip chip--xs" onClick={() => set({ jugadores: datos.players.filter((p) => (p.posicion || '').startsWith(pos) || (pos === 'Cierre' && p.posicion === 'Ala-Cierre') || (pos === 'Pívot' && p.posicion === 'Ala-Pívot')).map((p) => p.id) })}>{pos}s</button>
              ))}
              <button type="button" className="chip chip--xs" onClick={() => set({ jugadores: [] })}>Todos</button>
            </div>
            <div className="ib-lista">
              {datos.players.map((p) => (
                <label key={p.id} className="ib-check">
                  <input type="checkbox" checked={cfg.jugadores.includes(p.id)} onChange={() => set({ jugadores: toggle(cfg.jugadores, p.id) })} />
                  <span>{p.dorsal !== '' && p.dorsal != null ? `${p.dorsal} · ` : ''}{p.nombre} <span className="muted">{p.posicion}</span></span>
                </label>
              ))}
            </div>
            <label className="range-label">Mínimo de minutos <input type="number" min={0} value={cfg.minMinutos} onChange={(e) => set({ minMinutos: Number(e.target.value) })} style={{ width: 70 }} /></label>
          </Seccion>

          <Seccion titulo="Métricas" icon={FileBarChart} extra={<span className="muted" style={{ fontSize: 11.5 }}>{cfg.metricas.length}</span>}>
            {metricasPorFuente.map(([f, label]) => {
              const lista = catalogo.filter((m) => m.fuente === f)
              if (!lista.length) return f === 'atalaya' ? <p key={f} className="muted" style={{ fontSize: 12 }}><Film size={12} /> Importa análisis de Atalaya (Herramientas) para añadir sus etiquetas como métricas.</p> : null
              return (
                <div key={f} className="ib-grupo">
                  <strong>{label}</strong>
                  {lista.map((m) => (
                    <label key={m.id} className="ib-check">
                      <input type="checkbox" checked={cfg.metricas.includes(m.id)} onChange={() => set({ metricas: toggle(cfg.metricas, m.id) })} />
                      <span className={tiempoActivo && m.fuente === 'quinteto' && !METRICAS_CON_TRAMO.has(m.id) ? 'muted' : ''}>{m.label}{tiempoActivo && m.fuente === 'quinteto' && !METRICAS_CON_TRAMO.has(m.id) ? ' (sin dato por tramo)' : ''}</span>
                    </label>
                  ))}
                </div>
              )
            })}
          </Seccion>

          <Seccion titulo="Vista" icon={LayoutTemplate}>
            <div className="segmented" style={{ flexWrap: 'wrap' }}>
              {[['jugador', 'Por jugador'], ['partido', 'Por partido'], ['parte', 'Por parte'], ['tramo', 'Por tramo'], ['matriz', 'Jugador × partido']].map(([v, l]) => <button key={v} type="button" className={cfg.agrupar === v ? 'is-active' : ''} onClick={() => set({ agrupar: v, orden: v === 'jugador' ? cfg.orden : {} })}>{l}</button>)}
            </div>
            {cfg.agrupar === 'matriz' && (
              <select value={cfg.metricaMatriz} onChange={(e) => set({ metricaMatriz: e.target.value })} aria-label="Métrica de la matriz">
                {catalogo.filter((m) => m.fuente === 'quinteto' || m.fuente === 'atalaya').map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            )}
            <label className="range-label"><input type="checkbox" checked={cfg.por40} onChange={(e) => set({ por40: e.target.checked })} /> Normalizar por 40 minutos jugados</label>
          </Seccion>
        </aside>

        <section className="ib-resultado">
          <div className="card informe" style={{ marginTop: 0 }}>
            <input className="ib-titulo" value={cfg.titulo} onChange={(e) => set({ titulo: e.target.value })} aria-label="Título del informe" />
            <p className="muted" style={{ margin: '0 0 10px' }}>
              {[org.clubNombre, org.equipo].filter(Boolean).join(' · ')} · {tabla.partidos} partido{tabla.partidos === 1 ? '' : 's'}{tabla.analisis ? ` · ${tabla.analisis} análisis de vídeo` : ''}{cfg.partes.length ? ` · ${cfg.partes.map((p) => PARTES.find((x) => x.id === p).label).join(' + ')}` : ''}{cfg.tramos.length ? ` · tramos: ${tramosDisponibles.filter((t) => cfg.tramos.includes(t.id)).map((t) => t.label).join(', ')}` : cfg.agrupar === 'tramo' ? ` · tramos de ${cfg.tramoMin}'` : ''}{cfg.por40 ? ' · valores por 40 minutos' : ''}
            </p>
            {tabla.notas.map((n, i) => <p key={i} className="aviso aviso--media" style={{ margin: '0 0 8px' }}>{n}</p>)}
            {tabla.filas.length === 0 || tabla.columnas.length === 0 ? (
              <p className="ops-empty">{!datos.partidos.length ? 'Importa partidos desde Quinteto (Estadísticas) para empezar.' : (cfg.agrupar === 'parte' || cfg.partes.length) && !conPartes ? 'Ningún partido tiene aún el desglose por partes: vuelve a importarlos desde Quinteto (Estadísticas → Importar) y Nexo guardará cada parte.' : 'Elige métricas y jugadores para ver el informe.'}</p>
            ) : (
              <div className="table-scroll">
                <table className="eval-table ib-tabla">
                  <thead>
                    <tr>
                      <th><button type="button" className="ib-th" onClick={() => ordenarPor('_label')}>{cfg.agrupar === 'partido' ? 'Partido' : cfg.agrupar === 'parte' ? 'Parte' : cfg.agrupar === 'tramo' ? 'Tramo' : 'Jugador'}</button></th>
                      {tabla.columnas.map((c) => (
                        <th key={c.id}><button type="button" className={`ib-th${cfg.orden?.id === c.id ? ' is-sorted' : ''}`} onClick={() => ordenarPor(c.id)}>{c.label}{cfg.orden?.id === c.id ? (cfg.orden.dir === 'desc' ? ' ↓' : ' ↑') : ''}</button></th>
                      ))}
                      {cfg.agrupar === 'matriz' && <th>Total</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {tabla.filas.map((f) => (
                      <tr key={f.id}>
                        <td><strong>{f.label}</strong>{f.sub && <span className="muted"> {f.sub}</span>}</td>
                        {tabla.columnas.map((c) => <td key={c.id} className="num">{formatear(f.valores[c.id], c.fmt)}</td>)}
                        {cfg.agrupar === 'matriz' && <td className="num"><strong>{formatear(f.total, tabla.columnas[0]?.fmt)}</strong></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {colGrafico && tabla.filas.length > 0 && cfg.agrupar !== 'matriz' && (
              <div className="ib-grafico">
                <div className="row spread">
                  <strong>Gráfico</strong>
                  <select value={colGrafico.id} onChange={(e) => setMetGrafico(e.target.value)} className="no-print" style={{ width: 'auto' }} aria-label="Métrica del gráfico">
                    {tabla.columnas.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </div>
                {[...tabla.filas].sort((a, b) => (b.valores[colGrafico.id] ?? -1e9) - (a.valores[colGrafico.id] ?? -1e9)).slice(0, 20).map((f) => {
                  const v = f.valores[colGrafico.id]
                  return (
                    <div key={f.id} className="ib-bar">
                      <span className="ib-bar__label">{f.label}</span>
                      <span className="ib-bar__track"><span className={v < 0 ? 'is-neg' : ''} style={{ width: `${(Math.abs(v ?? 0) / maxG) * 100}%` }} /></span>
                      <strong>{formatear(v, colGrafico.fmt)}</strong>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="field" style={{ marginTop: 14 }}>
              <label className="field__label">Conclusiones</label>
              <textarea rows={4} value={cfg.conclusiones} onChange={(e) => set({ conclusiones: e.target.value })} placeholder="Lo que destacarías de estos datos (sale en el PDF)" />
            </div>
            <div className="row no-print" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(csv.replace(/;/g, '\t').replace(/"/g, '')).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check size={13} /> : <Copy size={13} />} Copiar tabla</button>
            </div>
            <div className="no-print" style={{ marginTop: 10 }}>
              <PreguntarAqui
                etiqueta="Redactar análisis"
                onGuardarRespuesta={(t) => set({ conclusiones: t })}
                etiquetaGuardar="Usar como conclusiones"
                prompt={`Analiza este informe de fútbol sala (${cfg.titulo}). Usa solo estos datos, señala lo más relevante (líderes, carencias, diferencias entre jugadores o partes) y propone 3 acciones de entrenamiento. Marca como [Hipótesis] lo que no se pueda afirmar con los datos.\n\n${tabla.notas.join('\n')}\n\n${csv}`}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
