import { equipoPorDefecto, jugadoresNuestros } from '../marca.js'
import { useMemo, useState } from 'react'
import { Users, LayoutGrid, Rows3, Table2, UserPlus, ExternalLink, ArrowLeftRight, Bandage, CalendarCheck, Timer, Goal, Search, X, Activity } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import DashboardPlantilla from './DashboardPlantilla.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import PlayerModal from './PlayerModal.jsx'
import WellnessBadge from './WellnessBadge.jsx'
import { definicionesDe } from './CamposPersonalizados.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { radarOlvidados } from '../staffVirtual.js'
import { feedbackPendiente } from '../ayudasUsuario.js'
import { getBienestar } from '../db.js'
import { getPlayers, getInjuries, disponibilidadDe, DISPONIBILIDAD_ESTADOS, getPartidosNpa, getAsistencia, getMovimientosManuales, getOrganizacion } from '../db.js'
import { construirTabla, formatear } from '../informesEngine.js'
import { resumenAsistencia } from '../playerProfile.js'
import { listaMovimientos } from '../movimientos.js'
import { latestBienestarByPlayer } from '../bienestarStats.js'
import { edadEn } from '../plantillaGestion.js'
import { formatearValor } from '../camposPersonalizados.js'
import { toISODate } from '../dateUtils.js'

const PUESTOS_PIZARRA = [
  { id: 'Portero', label: 'Porteros', match: (p) => p === 'Portero' },
  { id: 'Cierre', label: 'Cierres', match: (p) => p === 'Cierre' || p === 'Ala-Cierre' },
  { id: 'Ala', label: 'Alas', match: (p) => p === 'Ala' },
  { id: 'Pívot', label: 'Pívots', match: (p) => p === 'Pívot' || p === 'Ala-Pívot' },
]
const EQUIPO_LABEL = { primer: 'Primer equipo', filial: 'Filial', juvb: 'Juvenil B' }
const VISTAS = [['pizarra', 'Pizarra', LayoutGrid], ['tarjetas', 'Tarjetas', Rows3], ['tabla', 'Tabla', Table2]]
const COLUMNAS = [
  { id: 'dorsal', label: 'Dorsal' }, { id: 'posicion', label: 'Puesto' }, { id: 'edad', label: 'Edad' }, { id: 'estado', label: 'Estado' },
  { id: 'pj', label: 'PJ' }, { id: 'minutos', label: 'Min' }, { id: 'goals', label: 'Goles' }, { id: 'assists', label: 'Asist.' },
  { id: 'masMenos', label: '+/−' }, { id: 'asis', label: 'Asist. entreno' }, { id: 'fuera', label: 'Con otro equipo' },
]

const leerPref = () => { try { return JSON.parse(localStorage.getItem('nexo:plantilla-vista')) || {} } catch { return {} } }
const guardarPref = (v) => { try { localStorage.setItem('nexo:plantilla-vista', JSON.stringify(v)) } catch { /* sin almacenamiento */ } }

function estadoInfo(id) {
  return DISPONIBILIDAD_ESTADOS.find((e) => e.id === id) || DISPONIBILIDAD_ESTADOS[0]
}

function Kpi({ icon: Icon, valor, label, tono }) {
  return (
    <div className={`pc-kpi${tono ? ` pc-kpi--${tono}` : ''}`}>
      <Icon size={16} />
      <strong>{valor}</strong>
      <span>{label}</span>
    </div>
  )
}

// Ficha rápida a la derecha: lo esencial del jugador sin abrir el modal.
function Vistazo({ fila, onAbrir, onCerrar, campos }) {
  if (!fila) {
    return (
      <aside className="pc-vistazo pc-vistazo--vacio">
        <Users size={28} />
        <p>Elige un jugador para ver su resumen: estado, minutos, últimos partidos, asistencia y movimientos con otros equipos.</p>
      </aside>
    )
  }
  const { p, disp, stats, asis, movs, ultimos, bien, edad } = fila
  const e = estadoInfo(disp.estado)
  const maxMin = Math.max(40, ...ultimos.map((u) => u.min))
  return (
    <aside className="pc-vistazo">
      <button type="button" className="btn btn-ghost btn-sm btn-icon pc-vistazo__cerrar" onClick={onCerrar} aria-label="Cerrar resumen"><X size={14} /></button>
      <div className="pc-vistazo__head">
        <PlayerAvatar fileId={p.fotoFileId} size="lg" />
        <div>
          <div className="pc-vistazo__dorsal">{p.dorsal !== '' && p.dorsal != null ? p.dorsal : '–'}</div>
          <h3>{p.nombre}</h3>
          <span className="muted">{p.posicion}{edad != null ? ` · ${edad} años` : ''}{p.equipo ? ` · ${p.equipo}` : ''}</span>
        </div>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="pc-estado" style={{ color: e.color, background: e.bg }}>{e.label}</span>
        {disp.restriccion && <span className="muted" style={{ fontSize: 12 }}>{disp.restriccion}</span>}
        <WellnessBadge entry={bien} />
      </div>
      <div className="pc-vistazo__stats">
        <div><strong>{stats.pj ?? 0}</strong><span>PJ</span></div>
        <div><strong>{formatear(stats.minutos, 'int')}</strong><span>min</span></div>
        <div><strong>{stats.goals ?? 0}</strong><span>goles</span></div>
        <div><strong>{stats.assists ?? 0}</strong><span>asist.</span></div>
        <div><strong className={stats.masMenos > 0 ? 'pos' : stats.masMenos < 0 ? 'neg' : ''}>{stats.masMenos > 0 ? '+' : ''}{stats.masMenos ?? 0}</strong><span>+/−</span></div>
      </div>
      <div>
        <h4 className="pc-vistazo__h">Últimos partidos (minutos)</h4>
        {ultimos.length === 0 ? <p className="muted" style={{ fontSize: 12.5 }}>Sin partidos importados de Quinteto.</p> : (
          <div className="pc-spark">
            {ultimos.map((u) => (
              <div key={u.id} className="pc-spark__col" title={`${u.date} · ${u.rival}: ${u.min} min`}>
                <span style={{ height: `${Math.max(4, (u.min / maxMin) * 100)}%` }} className={u.min === 0 ? 'is-cero' : ''} />
                <small>{u.date.slice(8)}/{u.date.slice(5, 7)}</small>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="pc-vistazo__fila"><CalendarCheck size={14} /> Asistencia a entrenos: <strong>{asis.porcentaje != null ? `${asis.porcentaje}%` : '—'}</strong> <span className="muted">({asis.presente}/{asis.registradas - asis.otroEquipo})</span></div>
      <div className="pc-vistazo__fila"><ArrowLeftRight size={14} /> Con otros equipos: <strong>{movs.length}</strong>{movs[0] && <span className="muted"> · último {movs[0].fecha.slice(8)}/{movs[0].fecha.slice(5, 7)} con {EQUIPO_LABEL[movs[0].equipo] || movs[0].equipo}</span>}</div>
      {campos.length > 0 && (
        <dl className="campos-resumen">
          {campos.map((c) => <div key={c.id}><dt>{c.nombre}</dt><dd>{formatearValor(c, p.campos?.[c.id])}</dd></div>)}
        </dl>
      )}
      <button type="button" className="btn btn-primary btn-sm" onClick={() => onAbrir(p)}><ExternalLink size={13} /> Abrir ficha completa</button>
    </aside>
  )
}

// Pantalla principal de Plantilla: el estado de la plantilla de un vistazo
// (pizarra por puestos, tarjetas o tabla configurable) con la ficha rápida
// del jugador seleccionado. La gestión y la importación siguen en la
// pestaña «Gestión y datos».
export default function PlantillaCentroView() {
  const hoy = toISODate(new Date())
  const [ver, setVer] = useState(0)
  const [pref, setPrefState] = useState(() => ({ vista: 'pizarra', columnas: ['dorsal', 'posicion', 'estado', 'pj', 'minutos', 'goals', 'assists', 'masMenos', 'asis'], ...leerPref() }))
  const setPref = (patch) => setPrefState((v) => { const n = { ...v, ...patch }; guardarPref(n); return n })
  const [selId, setSelId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [busca, setBusca] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [orden, setOrden] = useState({ id: 'dorsal', dir: 'asc' })

  const players = jugadoresNuestros(getPlayers())
  const equipos = [...new Set(players.map((p) => p.equipo).filter(Boolean))]
  const org = getOrganizacion()
  const equipoDef = equipos.find((eq) => eq === org.equipo) || equipoPorDefecto(equipos)
  const [equipo, setEquipo] = useState(null)
  const equipoAct = equipo && equipos.includes(equipo) ? equipo : equipoDef
  const campos = definicionesDe('jugador').filter((c) => c.visible)

  const filas = useMemo(() => {
    const lista = equipoAct ? players.filter((p) => p.equipo === equipoAct) : players
    const inj = getInjuries()
    const partidos = getPartidosNpa()
    const asistencia = getAsistencia()
    const movs = listaMovimientos({ asistencia, manuales: getMovimientosManuales(), matches: partidos })
    const bien = latestBienestarByPlayer()
    const tabla = construirTabla({ partidos, analisis: [], players: lista, asistencia, bienestar: [] }, { metricas: ['pj', 'minutos', 'goals', 'assists', 'masMenos'], agrupar: 'jugador' })
    const statsPor = Object.fromEntries(tabla.filas.map((f) => [f.id, f.valores]))
    const recientes = [...partidos].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 8).reverse()
    return lista.map((p) => {
      const norm = (p.nombre || '').trim().toLowerCase()
      return {
        p,
        disp: disponibilidadDe(p.id, inj),
        stats: statsPor[p.id] || {},
        asis: resumenAsistencia(asistencia, p.id),
        movs: movs.filter((m) => m.playerId === p.id && m.sentido === 'sale'),
        bien: bien[p.id],
        edad: p.fechaNacimiento ? edadEn(p.fechaNacimiento, hoy) : null,
        ultimos: recientes.map((m) => {
          const x = (m.players || []).find((pl) => (pl.name || '').trim().toLowerCase() === norm)
          return { id: m.id, date: m.date, rival: m.rivalName, min: x ? Math.round((x.seconds || 0) / 60) : 0 }
        }),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equipoAct, ver, players.length])

  const valorCol = (f, id) => {
    if (id === 'dorsal') return Number(f.p.dorsal) || 999
    if (id === 'posicion') return f.p.posicion || ''
    if (id === 'edad') return f.edad
    if (id === 'estado') return DISPONIBILIDAD_ESTADOS.findIndex((e) => e.id === f.disp.estado)
    if (id === 'asis') return f.asis.porcentaje
    if (id === 'fuera') return f.movs.length
    if (id.startsWith('campo:')) return f.p.campos?.[id.slice(6)] ?? null
    return f.stats[id] ?? null
  }

  const visibles = filas
    .filter((f) => !busca || f.p.nombre.toLowerCase().includes(busca.toLowerCase()) || String(f.p.dorsal) === busca)
    .filter((f) => !filtroEstado || (filtroEstado === 'disponible' ? f.disp.estado === 'disponible' : f.disp.estado !== 'disponible'))
  const ordenadas = [...visibles].sort((a, b) => {
    const va = valorCol(a, orden.id)
    const vb = valorCol(b, orden.id)
    if (va == null) return 1
    if (vb == null) return -1
    const c = typeof va === 'string' ? va.localeCompare(vb) : va - vb
    return orden.dir === 'asc' ? c : -c
  })
  const sel = filas.find((f) => f.p.id === selId) || null

  const disponibles = filas.filter((f) => f.disp.estado === 'disponible' || f.disp.estado === 'restricciones' || f.disp.estado === 'seguimiento').length
  const bajas = filas.filter((f) => f.disp.estado === 'no_disponible' || f.disp.estado === 'readaptacion').length
  const semanaAtras = toISODate(new Date(Date.now() - 7 * 86400000))
  const fueraSemana = filas.filter((f) => f.movs.some((m) => m.fecha >= semanaAtras)).length
  const edades = filas.map((f) => f.edad).filter((x) => x != null)
  const minTot = filas.reduce((s, f) => s + (f.stats.minutos || 0), 0)
  const repartoMin = [...filas].sort((a, b) => (b.stats.minutos || 0) - (a.stats.minutos || 0))

  const columnasDisponibles = [...COLUMNAS, ...campos.map((c) => ({ id: `campo:${c.id}`, label: c.nombre }))]
  const celda = (f, id) => {
    if (id === 'dorsal') return f.p.dorsal ?? ''
    if (id === 'posicion') return f.p.posicion
    if (id === 'edad') return f.edad ?? '—'
    if (id === 'estado') { const e = estadoInfo(f.disp.estado); return <span className="pc-estado" style={{ color: e.color, background: e.bg }}>{e.label}</span> }
    if (id === 'asis') return f.asis.porcentaje != null ? `${f.asis.porcentaje}%` : '—'
    if (id === 'fuera') return f.movs.length || '—'
    if (id === 'masMenos') { const v = f.stats.masMenos ?? 0; return <span className={v > 0 ? 'pos' : v < 0 ? 'neg' : ''}>{v > 0 ? '+' : ''}{v}</span> }
    if (id.startsWith('campo:')) { const c = campos.find((x) => x.id === id.slice(6)); return formatearValor(c, f.p.campos?.[c.id]) }
    return formatear(f.stats[id], 'int')
  }

  function fichaJugador(f, grande) {
    const e = estadoInfo(f.disp.estado)
    return (
      <button type="button" className={`pc-ficha${grande ? ' pc-ficha--grande' : ''}${selId === f.p.id ? ' is-sel' : ''}`} style={{ '--estado': e.color }} onClick={() => setSelId(f.p.id)} onDoubleClick={() => setEditing(f.p)}>
        <PlayerAvatar fileId={f.p.fotoFileId} size={grande ? 'lg' : 'card'} />
        <span className="pc-ficha__dorsal">{f.p.dorsal !== '' && f.p.dorsal != null ? f.p.dorsal : '–'}</span>
        <span className="pc-ficha__nombre">{f.p.nombre}</span>
        {grande ? (
          <>
            <span className="muted" style={{ fontSize: 12 }}>{f.p.posicion}{f.edad != null ? ` · ${f.edad} años` : ''}</span>
            <span className="pc-estado" style={{ color: e.color, background: e.bg }}>{e.label}</span>
            <span className="pc-ficha__nums"><span><Timer size={11} /> {formatear(f.stats.minutos, 'int')}'</span><span><Goal size={11} /> {f.stats.goals ?? 0}</span><span>{f.stats.pj ?? 0} PJ</span></span>
          </>
        ) : (
          <span className="pc-ficha__meta">{formatear(f.stats.minutos, 'int')}' · {f.stats.goals ?? 0} g{f.movs.length ? ` · ${f.movs.length}↗` : ''}</span>
        )}
      </button>
    )
  }

  return (
    <div>
      <PageHeader icon={Users} title="Plantilla" hint={`${org.temporada ? `Temporada ${org.temporada} · ` : ''}${filas.length} jugador${filas.length === 1 ? '' : 'es'}${equipoAct ? ` · ${equipoAct}` : ''}`}>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({ stats: { partidos: 0, goles: 0, asistencias: 0, amarillas: 0, rojas: 0, minutos: 0, cargaFisica: 0 } })}><UserPlus size={14} /> Añadir jugador</button>
      </PageHeader>

      {filas.length > 0 && <DashboardPlantilla />}
      {equipos.length > 1 && (
        <div className="chip-group" style={{ marginBottom: 12 }}>
          {equipos.map((eq) => <button key={eq} type="button" className={`chip${equipoAct === eq ? ' is-active' : ''}`} onClick={() => setEquipo(eq)}>{eq}</button>)}
        </div>
      )}

      {players.length === 0 ? (
        <div className="empty-state"><Users size={36} /><h3>Aún no hay jugadores</h3><p>Añade la plantilla con «Añadir jugador» o impórtala desde «Gestión y datos».</p></div>
      ) : (
        <>
          <div className="pc-kpis">
            <Kpi icon={Users} valor={filas.length} label="jugadores" />
            <Kpi icon={Activity} valor={disponibles} label="disponibles" tono="ok" />
            <Kpi icon={Bandage} valor={bajas} label="bajas o readaptación" tono={bajas ? 'mal' : null} />
            <Kpi icon={ArrowLeftRight} valor={fueraSemana} label="con otro equipo (7 días)" tono={fueraSemana ? 'aviso' : null} />
            <Kpi icon={CalendarCheck} valor={edades.length ? (edades.reduce((s, x) => s + x, 0) / edades.length).toFixed(1) : '—'} label="edad media" />
          </div>

          {minTot > 0 && (
            <div className="pc-reparto" title="Reparto de minutos de la temporada">
              {repartoMin.filter((f) => f.stats.minutos).map((f, i) => (
                <span key={f.p.id} style={{ flex: f.stats.minutos, opacity: 1 - Math.min(0.6, i * 0.04) }} onClick={() => setSelId(f.p.id)} title={`${f.p.nombre}: ${formatear(f.stats.minutos, 'int')} min (${Math.round((f.stats.minutos / minTot) * 100)}%)`}>
                  {f.stats.minutos / minTot > 0.06 ? (f.p.dorsal ?? f.p.nombre.split(' ')[0]) : ''}
                </span>
              ))}
            </div>
          )}

          <SugerenciasPanel modulo="olvidados" titulo="Radar del grupo" items={radarOlvidados({ players: filas.map((f) => f.p), partidos: getPartidosNpa(), bienestar: getBienestar(), hoy })} max={2} />
          <SugerenciasPanel
            modulo="feedback"
            titulo="Devolución pendiente"
            items={feedbackPendiente({ players: filas.map((f) => f.p), hoy }).slice(0, 8).map((x) => ({
              clave: `fb-${x.player.id}-${hoy}`,
              nivel: 'info',
              texto: x.dias == null ? `${x.player.nombre}: aún sin ninguna nota de seguimiento.` : `${x.player.nombre}: ${Math.floor(x.dias / 7)} semanas sin una nota de seguimiento.`,
              detalle: 'Una palabra suya tras el entreno o una nota en su ficha ya cuenta.',
            }))}
            max={2}
          />

          <div className="pc-toolbar">
            <div className="segmented">
              {VISTAS.map(([v, l, I]) => <button key={v} type="button" className={pref.vista === v ? 'is-active' : ''} onClick={() => setPref({ vista: v })}><I size={13} /> {l}</button>)}
            </div>
            <label className="pc-busca"><Search size={13} /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nombre o dorsal" /></label>
            <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} style={{ width: 'auto' }} aria-label="Filtrar por estado">
              <option value="">Todos</option><option value="disponible">Solo disponibles</option><option value="incidencia">Con incidencia</option>
            </select>
            {pref.vista === 'tabla' && (
              <details className="pc-cols">
                <summary className="btn btn-ghost btn-sm">Columnas</summary>
                <div className="pc-cols__menu">
                  {columnasDisponibles.map((c) => (
                    <label key={c.id} className="ib-check"><input type="checkbox" checked={pref.columnas.includes(c.id)} onChange={() => setPref({ columnas: pref.columnas.includes(c.id) ? pref.columnas.filter((x) => x !== c.id) : [...pref.columnas, c.id] })} /> {c.label}</label>
                  ))}
                </div>
              </details>
            )}
          </div>

          <div className="pc-layout">
            <div className="pc-main">
              {pref.vista === 'pizarra' && (
                <div className="pc-pizarra">
                  {PUESTOS_PIZARRA.map((pu) => {
                    const del = ordenadas.filter((f) => pu.match(f.p.posicion))
                    const ok = del.filter((f) => f.disp.estado !== 'no_disponible').length
                    const min = { ...{ Portero: 2, Cierre: 2, Ala: 4, 'Pívot': 2 }, ...(org.minimosPuesto || {}) }[pu.id]
                    return (
                      <section key={pu.id} className={`pc-puesto${ok < min ? ' is-corto' : ''}`}>
                        <header><strong>{pu.label}</strong><span>{ok}/{del.length}{ok < min ? ` · faltan ${min - ok}` : ''}</span></header>
                        <div className="pc-puesto__lista">
                          {del.map((f) => <span key={f.p.id} style={{ display: 'contents' }}>{fichaJugador(f, false)}</span>)}
                          {del.length === 0 && <p className="muted" style={{ fontSize: 12 }}>Sin jugadores</p>}
                        </div>
                      </section>
                    )
                  })}
                  {ordenadas.some((f) => !PUESTOS_PIZARRA.some((pu) => pu.match(f.p.posicion))) && (
                    <section className="pc-puesto"><header><strong>Sin puesto</strong></header><div className="pc-puesto__lista">{ordenadas.filter((f) => !PUESTOS_PIZARRA.some((pu) => pu.match(f.p.posicion))).map((f) => <span key={f.p.id} style={{ display: 'contents' }}>{fichaJugador(f, false)}</span>)}</div></section>
                  )}
                </div>
              )}
              {pref.vista === 'tarjetas' && (
                <div className="pc-tarjetas">{ordenadas.map((f) => <span key={f.p.id} style={{ display: 'contents' }}>{fichaJugador(f, true)}</span>)}</div>
              )}
              {pref.vista === 'tabla' && (
                <div className="table-scroll card" style={{ padding: 0 }}>
                  <table className="eval-table ib-tabla pc-tabla">
                    <thead>
                      <tr>
                        <th><button type="button" className="ib-th" onClick={() => setOrden({ id: 'posicion', dir: 'asc' })}>Jugador</button></th>
                        {pref.columnas.filter((id) => columnasDisponibles.some((c) => c.id === id)).map((id) => (
                          <th key={id}><button type="button" className={`ib-th${orden.id === id ? ' is-sorted' : ''}`} onClick={() => setOrden({ id, dir: orden.id === id && orden.dir === 'desc' ? 'asc' : 'desc' })}>{columnasDisponibles.find((c) => c.id === id).label}{orden.id === id ? (orden.dir === 'desc' ? ' ↓' : ' ↑') : ''}</button></th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ordenadas.map((f) => (
                        <tr key={f.p.id} className={selId === f.p.id ? 'is-sel' : ''} onClick={() => setSelId(f.p.id)} onDoubleClick={() => setEditing(f.p)}>
                          <td><span className="row" style={{ gap: 8 }}><PlayerAvatar fileId={f.p.fotoFileId} size="sm" /><strong>{f.p.nombre}</strong></span></td>
                          {pref.columnas.filter((id) => columnasDisponibles.some((c) => c.id === id)).map((id) => <td key={id} className="num">{celda(f, id)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Clic: resumen a la derecha · doble clic: ficha completa. Importar, documentos, profundidad y próxima temporada están en «Gestión y datos».</p>
            </div>
            <Vistazo fila={sel} campos={campos} onAbrir={setEditing} onCerrar={() => setSelId(null)} />
          </div>
        </>
      )}

      {editing && <PlayerModal player={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setVer((v) => v + 1) }} />}
    </div>
  )
}
