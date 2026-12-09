import { esNuestroEquipo } from '../marca.js'
import { useMemo, useState } from 'react'
import { Trophy, Copy, Check, Printer, Star, Wand2, AlertTriangle, ClipboardPen, Users, FileText, House, Plane, Luggage, Timer, UserRoundPlus, ImageDown } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { PreguntarAqui, DictadoBoton } from './IaComponents.jsx'
import LogisticaPanel from './LogisticaPanel.jsx'
import MarcasPanel from './MarcasPanel.jsx'
import { CamposForm } from './CamposPersonalizados.jsx'
import { EstadoPill } from './DisponibilidadPanel.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import PlanPartidoPanel from './PlanPartidoPanel.jsx'
import { getMatches, getOpponents, getPlayers, getPartidosNpa, getInjuries, updateMatch, disponibilidadDe, getJugadoresExternos, getAsistencia, getMovimientosManuales, getPlaybookJugadas, getPlaybookCarpetas, getFile, saveFile, deleteFile, getClubCrestFileId, updateOrganizacion } from '../db.js'
import { datosCartel, dibujarCartel } from '../cartel.js'
import { EQUIPOS_CLUB_POR_DEFECTO, listaMovimientos } from '../movimientos.js'
import { avisosConvocatoria } from '../analisisEquipo.js'
import '@fontsource/montserrat/700-italic.css'
import DashboardConvocatorias from './DashboardConvocatorias.jsx'
import { compararMinutos } from '../utilidades.js'
import PostPartidoAnalista from './PostPartidoAnalista.jsx'
import ResumenPrevioCard from './ResumenPrevioCard.jsx'
import PlanBCard from './PlanBCard.jsx'
import CierrePartidoCard from './CierrePartidoCard.jsx'
import { resultadosPropios } from '../resultados.js'
import { computePlayerStats } from '../statsEngine.js'
import { situacionTarjetas, repartoMinutos, mensajeConvocatoria, fechaLarga, DEBRIEF_VACIO, debriefCompleto } from '../matchday.js'
import { toISODate } from '../dateUtils.js'

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

const SCOUTING = [['sistemaJuego', 'Sistema'], ['jugadoresClave', 'Jugadores clave'], ['puntosFuertes', 'Puntos fuertes'], ['puntosDebiles', 'Puntos débiles'], ['abp', 'ABP']]

// Jornada de partido: todo lo que un entrenador sin ayudantes tiene que hacer
// alrededor de un partido, en una sola pantalla y en este orden: convocar
// (con disponibilidad, tarjetas y minutos a la vista), avisar al grupo,
// llevar la hoja a pista y, después, el post-partido que alimenta la semana.
export default function JornadaView({ org, onOrgChange }) {
  const hoy = toISODate(new Date())
  const opponents = useMemo(() => getOpponents(), [])
  const [matches, setMatches] = useState(() => getMatches().slice().sort((a, b) => a.date.localeCompare(b.date)))
  const proximos = matches.filter((m) => m.date >= hoy)
  const pasados = matches.filter((m) => m.date < hoy).slice(-4).reverse()
  const [matchId, setMatchId] = useState(() => proximos[0]?.id || pasados[0]?.id || null)
  const match = matches.find((m) => m.id === matchId)
  const [tab, setTab] = useState(() => (match && match.date < hoy ? 'post' : 'convocatoria'))
  const [copied, setCopied] = useState(false)
  const rival = match ? opponents.find((o) => o.id === match.opponentId) : null

  const players = useMemo(() => getPlayers(), [])
  const externos = useMemo(() => getJugadoresExternos(), [])
  const equiposClub = org.equiposClub?.length ? org.equiposClub : EQUIPOS_CLUB_POR_DEFECTO
  const filas = useMemo(() => {
    const injuries = getInjuries()
    const npa = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || ''))
    const base = players.map((p) => {
      const agg = computePlayerStats(npa, p.nombre).agg
      const yellow = agg.partidos > 0 ? agg.yellow : p.stats?.amarillas || 0
      const red = agg.partidos > 0 ? agg.red : p.stats?.rojas || 0
      return { id: p.id, player: p, minutos: Math.round(agg.seconds / 60), partidos: agg.partidos, disp: disponibilidadDe(p.id, injuries), tarjetas: situacionTarjetas(yellow, red, Number(org.cicloAmarillas ?? 0)) }
    })
    return repartoMinutos(base)
  }, [players, org.cicloAmarillas])

  const resultados = useMemo(() => resultadosPropios({ matches, partidosNpa: getPartidosNpa(), opponents }), [matches, opponents])

  if (!match) {
    return (
      <div>
        <PageHeader icon={Trophy} title="Jornada de partido" />
        <p className="ops-empty">No hay partidos en el calendario.</p>
      </div>
    )
  }

  const conv = { jugadores: [], inicial: [], externos: [], equipacion: '', notas: '', ...(match.convocatoria || {}) }
  const max = Number(org.maxConvocados) || 12
  const externosConv = conv.externos.map((id) => externos.find((x) => x.id === id)).filter(Boolean)
  const nombreEquipo = (id) => equiposClub.find((e) => e.id === id)?.nombre || id
  const convocados = [
    ...conv.jugadores.map((id) => players.find((p) => p.id === id)).filter(Boolean),
    ...externosConv.map((x) => ({ ...x, nombre: `${x.nombre} (${nombreEquipo(x.equipo)})` })),
  ]
  const totalConvocados = conv.jugadores.length + conv.externos.length
  const sede = match.isHome === true ? org.pabellonLocal : match.isHome === false ? { nombre: rival?.pabellon, direccion: rival?.direccion } : null
  const mensaje = mensajeConvocatoria({ match, rival: rival?.name, convocados, sede, equipacion: conv.equipacion ?? org.equipacion, notas: conv.notas, equipo: org.equipoCorto })
  const debrief = { ...DEBRIEF_VACIO, ...(match.debrief || {}) }

  function guardar(patch) {
    updateMatch(match.id, patch)
    setMatches(getMatches().slice().sort((a, b) => a.date.localeCompare(b.date)))
  }

  function setConv(patch) {
    guardar({ convocatoria: { ...conv, ...patch } })
  }

  async function descargarCartel() {
    const imagen = async (id) => {
      const rec = id ? await getFile(id) : null
      // una imagen ilegible no impide generar el cartel
      return rec ? createImageBitmap(rec.blob).catch(() => null) : null
    }
    const [fondo, escudo] = await Promise.all([imagen(org.cartelFondoFileId), imagen(getClubCrestFileId())])
    await document.fonts?.load('italic 700 40px Montserrat').catch(() => {}) // fuente del diseño; si falla se usa la del sistema
    await document.fonts?.ready
    const canvas = document.createElement('canvas')
    dibujarCartel(canvas, datosCartel({ match, rival: rival?.name, convocados, sede, capitan: conv.capitan }), { fondo, escudo, plantilla: org.cartelPlantilla })
    canvas.toBlob((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `convocatoria-${match.jornada ? `J${match.jornada}` : match.date}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }, 'image/png')
  }

  async function cambiarFondoCartel(file) {
    const anterior = org.cartelFondoFileId
    const id = file ? await saveFile(file) : null
    onOrgChange(updateOrganizacion({ cartelFondoFileId: id }))
    if (anterior) await deleteFile(anterior)
  }

  function toggleConvocado(id) {
    const esta = conv.jugadores.includes(id)
    setConv({ jugadores: esta ? conv.jugadores.filter((x) => x !== id) : [...conv.jugadores, id], inicial: esta ? conv.inicial.filter((x) => x !== id) : conv.inicial })
  }

  function toggleInicial(id) {
    if (!conv.jugadores.includes(id)) return
    const esta = conv.inicial.includes(id)
    if (!esta && conv.inicial.length >= 5) return
    setConv({ inicial: esta ? conv.inicial.filter((x) => x !== id) : [...conv.inicial, id] })
  }

  // Propuesta: los que pueden jugar (no "no disponible"), porteros primero y
  // después por minutos de la temporada, hasta el máximo. Es un punto de
  // partida que el entrenador ajusta, no una decisión.
  function sugerir() {
    const pueden = filas.filas.filter((f) => f.disp.estado !== 'no_disponible')
    const porteros = pueden.filter((f) => f.player.posicion === 'Portero').slice(0, 2)
    const resto = pueden.filter((f) => f.player.posicion !== 'Portero')
    setConv({ jugadores: [...porteros, ...resto].slice(0, max).map((f) => f.id), inicial: [] })
  }

  function setDebrief(patch) {
    guardar({ debrief: { ...debrief, ...patch } })
  }

  // Plan B: quienes pueden jugar y no están convocados, porteros primero si
  // la convocatoria tiene menos de dos, y después por minutos.
  const porterosConv = conv.jugadores.filter((id) => players.find((p) => p.id === id)?.posicion === 'Portero').length
  const suplentes = filas.filas
    .filter((f) => !conv.jugadores.includes(f.id) && f.disp.estado !== 'no_disponible')
    .sort((a, b) => {
      const pa = a.player.posicion === 'Portero' && porterosConv < 2 ? 0 : 1
      const pb = b.player.posicion === 'Portero' && porterosConv < 2 ? 0 : 1
      return pa - pb || b.minutos - a.minutos
    })
  const avisoUltimaHora = (p) => `Hola ${p.nombre.split(' ')[0]}, estás convocado para el partido contra ${rival?.name || 'el rival'} del ${fechaLarga(match.date)}${match.horaCitacion ? `. Citación a las ${match.horaCitacion}` : ''}${sede?.nombre ? ` en ${sede.nombre}` : ''}. ¿Puedes confirmarme?`

  const enRiesgo = filas.filas.filter((f) => f.tarjetas.aUnaDeSancion || f.tarjetas.cicloCumplido || f.tarjetas.rojas > 0)

  // Avisos opcionales de la convocatoria (carga con otros equipos, minutos
  // recientes, tarjetas, restricciones, puestos y finales de parte).
  const npaTodos = getPartidosNpa()
  const avisosConv = conv.jugadores.length ? avisosConvocatoria({
    fecha: match.date, convocados: conv.jugadores, players,
    movs: listaMovimientos({ asistencia: getAsistencia(), manuales: getMovimientosManuales(), matches }),
    partidosNpa: npaTodos.filter((m) => !m.equipo || esNuestroEquipo(m.equipo)),
    dispPorId: Object.fromEntries(filas.filas.map((f) => [f.id, f.disp])),
    tarjetasPorId: Object.fromEntries(filas.filas.map((f) => [f.id, f.tarjetas])),
  }).filter((a) => !/amarilla de sanción/.test(a.texto)) : []

  // Plan de partido (opcional): claves y ABP elegidas del Playbook; los
  // precedentes contra el rival salen solos de Quinteto.
  const plan = { claves: '', abp: [], ...(match.plan || {}) }
  const setPlan = (patch) => guardar({ plan: { ...plan, ...patch } })
  const jugadasPb = getPlaybookJugadas()
  const carpetasPb = getPlaybookCarpetas()
  const nombreRival = (rival?.name || '').trim().toLowerCase()
  const precedentes = nombreRival ? npaTodos.filter((m) => (m.rivalName || '').trim().toLowerCase() === nombreRival && m.date < match.date).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3) : []
  const fasesDe = (m, tipo) => {
    const c = {}
    ;(m.goalEvents || []).filter((e) => e.type === tipo && e.phase).forEach((e) => { c[e.phase] = (c[e.phase] || 0) + 1 })
    return Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ')
  }

  return (
    <div className="jornada">
      <PageHeader icon={Trophy} title="Jornada de partido" hint="Convocatoria, aviso al grupo, hoja para la pista y post-partido, en una sola pantalla.">
        <select value={matchId} onChange={(e) => { setMatchId(e.target.value); const m = matches.find((x) => x.id === e.target.value); setTab(m && m.date < hoy ? 'post' : 'convocatoria') }} aria-label="Partido" style={{ width: 'auto' }}>
          {proximos.length > 0 && <optgroup label="Próximos">{proximos.slice(0, 6).map((m) => <option key={m.id} value={m.id}>{m.date} · {opponents.find((o) => o.id === m.opponentId)?.name || 'Rival'}</option>)}</optgroup>}
          {pasados.length > 0 && <optgroup label="Jugados">{pasados.map((m) => <option key={m.id} value={m.id}>{m.date} · {opponents.find((o) => o.id === m.opponentId)?.name || 'Rival'}</option>)}</optgroup>}
        </select>
      </PageHeader>

      <DashboardConvocatorias matches={matches} players={players} hoy={hoy} />

      <div className="jornada-hero no-print">
        <div>
          <div className="jornada-hero__comp">{[match.competition, match.jornada ? `Jornada ${match.jornada}` : ''].filter(Boolean).join(' · ')}</div>
          <div className="jornada-hero__rival">{rival?.name || 'Rival por confirmar'}</div>
          <div className="jornada-hero__meta">
            {match.isHome === true ? <><House size={13} /> En casa</> : match.isHome === false ? <><Plane size={13} /> Fuera</> : 'Sede por confirmar'} · {fechaLarga(match.date)}{match.time ? ` · ${match.time}` : ''}
          </div>
        </div>
        <div className="segmented">
          <button type="button" className={tab === 'convocatoria' ? 'is-active' : ''} onClick={() => setTab('convocatoria')}><Users size={13} /> Convocatoria</button>
          <button type="button" className={tab === 'logistica' ? 'is-active' : ''} onClick={() => setTab('logistica')}><Luggage size={13} /> Logística</button>
          <button type="button" className={tab === 'plan' ? 'is-active' : ''} onClick={() => setTab('plan')}><ClipboardPen size={13} /> Plan de partido</button>
          <button type="button" className={tab === 'hoja' ? 'is-active' : ''} onClick={() => setTab('hoja')}><FileText size={13} /> Hoja de partido</button>
          <button type="button" className={tab === 'marcas' ? 'is-active' : ''} onClick={() => setTab('marcas')}><Timer size={13} /> Marcas</button>
          <button type="button" className={tab === 'post' ? 'is-active' : ''} onClick={() => setTab('post')}><ClipboardPen size={13} /> Post-partido{debriefCompleto(match.debrief) ? ' ✓' : ''}</button>
        </div>
      </div>

      {tab === 'convocatoria' && (
        <ResumenPrevioCard
          match={match}
          rival={rival}
          resultados={resultados}
          bajas={filas.filas.filter((f) => f.disp.estado === 'no_disponible').map((f) => f.player)}
          enCiclo={filas.filas.filter((f) => f.tarjetas.aUnaDeSancion).map((f) => f.player)}
        />
      )}

      {tab === 'convocatoria' && <PlanBCard filas={filas.filas} />}

      {tab === 'convocatoria' && (
        <div className="jornada-grid">
          <section className="card">
            <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
              <h3 className="card-title" style={{ margin: 0 }}>Convocados {totalConvocados}/{max} · Cinco inicial {conv.inicial.length}/5</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={sugerir}><Wand2 size={14} /> Sugerir convocatoria</button>
            </div>
            {totalConvocados > max && <p className="aviso aviso--media" style={{ marginTop: 8 }}><AlertTriangle size={14} /> Hay más convocados que el máximo ({max}).</p>}
            {enRiesgo.length > 0 && (
              <div className="aviso aviso--media" style={{ marginTop: 10 }}>
                <AlertTriangle size={15} className="aviso__icon" />
                <div className="aviso__body">
                  <strong>Tarjetas a vigilar</strong>
                  <p className="aviso__consejo">
                    {enRiesgo.map((f) => `${f.player.nombre}: ${f.tarjetas.rojas > 0 ? `${f.tarjetas.rojas} roja · ` : ''}${f.tarjetas.aUnaDeSancion ? `a una amarilla de sanción (${f.tarjetas.enCiclo}/${f.tarjetas.ciclo})` : f.tarjetas.cicloCumplido ? `ciclo de ${f.tarjetas.ciclo} amarillas cumplido: comprueba si tiene partido de sanción` : ''}`).join(' · ')}
                  </p>
                </div>
              </div>
            )}
            {conv.jugadores.length > 0 && (
              <details className="plan-partido">
                <summary className="link-btn">Plan de minutos (opcional): reparto previsto para comparar luego con Quinteto</summary>
                <div className="plan-minutos">
                  {conv.jugadores.map((id) => { const p = players.find((x) => x.id === id); return p && (
                    <label key={id} className="range-label">{p.nombre} <input type="number" min={0} max={50} value={match.planMinutos?.[id] ?? ''} onChange={(e) => guardar({ planMinutos: { ...(match.planMinutos || {}), [id]: e.target.value === '' ? undefined : Number(e.target.value) } })} style={{ width: 60 }} />'</label>
                  ) })}
                  <span className="muted" style={{ fontSize: 12 }}>Total previsto: {Object.values(match.planMinutos || {}).filter((v) => v != null).reduce((a, b) => a + Number(b), 0)}' (de {Number(org.duracionParte || 20) * 2 * 5}' de jugador de campo + portero)</span>
                </div>
              </details>
            )}
            <div style={{ marginTop: 10 }}><SugerenciasPanel modulo="convocatoria" titulo="Avisos de la convocatoria" items={avisosConv} max={4} /></div>
            <div className="table-scroll">
              <table className="eval-table convoc-table">
                <thead>
                  <tr><th>Conv.</th><th title="Cinco inicial">5</th><th>Jugador</th><th>Disponibilidad</th><th>Amarillas</th><th>Minutos temporada</th></tr>
                </thead>
                <tbody>
                  {filas.filas.map((f) => {
                    const esConv = conv.jugadores.includes(f.id)
                    const esIni = conv.inicial.includes(f.id)
                    return (
                      <tr key={f.id} className={esConv ? 'is-conv' : ''}>
                        <td><input type="checkbox" checked={esConv} onChange={() => toggleConvocado(f.id)} aria-label={`Convocar a ${f.player.nombre}`} /></td>
                        <td>
                          <button type="button" className={`star-btn${esIni ? ' is-on' : ''}`} disabled={!esConv} onClick={() => toggleInicial(f.id)} aria-label={`Cinco inicial: ${f.player.nombre}`} aria-pressed={esIni}>
                            <Star size={15} />
                          </button>
                        </td>
                        <td><strong>{f.player.dorsal !== '' && f.player.dorsal != null ? `${f.player.dorsal} · ` : ''}{f.player.nombre}</strong> <span className="muted">{f.player.posicion}</span></td>
                        <td><EstadoPill estado={f.disp.estado} />{f.disp.restriccion && <span className="muted" style={{ fontSize: 12 }}> {f.disp.restriccion}</span>}</td>
                        <td className={f.tarjetas.aUnaDeSancion ? 'warn-cell' : ''}>{f.tarjetas.amarillas}{f.tarjetas.ciclo > 0 ? <span className="muted"> ({f.tarjetas.enCiclo}/{f.tarjetas.ciclo})</span> : null}{f.tarjetas.rojas ? ` · ${f.tarjetas.rojas}R` : ''}</td>
                        <td>
                          <div className="min-bar"><span style={{ width: `${filas.filas[0]?.minutos ? (f.minutos / filas.filas[0].minutos) * 100 : 0}%` }} className={f.pocos ? 'is-low' : ''} /></div>
                          <span className={f.pocos ? 'low-text' : 'muted'} style={{ fontSize: 12 }}>{f.minutos}' · {f.partidos} PJ{f.pocos ? ' · juega poco' : ''}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {filas.filas.length === 0 && <p className="ops-empty">Da de alta la plantilla para convocar.</p>}
            {conv.jugadores.length > 0 && suplentes.length > 0 && (
              <div className="convoc-externos">
                <span className="field__label"><UserRoundPlus size={13} style={{ verticalAlign: -2 }} /> Plan B (por orden, si hay una baja de última hora)</span>
                <ol className="planb">
                  {suplentes.slice(0, 4).map((f) => (
                    <li key={f.id}>
                      <span>{f.player.nombre} <span className="muted">{f.player.posicion} · {f.minutos}'</span></span>
                      <span className="row" style={{ gap: 4 }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => copiar(avisoUltimaHora(f.player))} title="Copia un mensaje de aviso para enviárselo">Copiar aviso</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleConvocado(f.id)}>Convocar</button>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className="convoc-externos">
              <span className="field__label">Jugadores de otros equipos</span>
              <div className="chip-group">
                {externos.length === 0 && <span className="muted" style={{ fontSize: 12.5 }}>Añádelos en Plantilla → Movimientos entre equipos.</span>}
                {externos.map((x) => {
                  const on = conv.externos.includes(x.id)
                  return (
                    <button key={x.id} type="button" className={`chip${on ? ' is-active' : ''}`} onClick={() => setConv({ externos: on ? conv.externos.filter((i) => i !== x.id) : [...conv.externos, x.id] })}>
                      {x.nombre} · {nombreEquipo(x.equipo)}
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          <section className="card">
            <h3 className="card-title">Aviso al grupo</h3>
            <div className="grid cols-2">
              <div className="field">
                <label className="field__label">Hora de citación</label>
                <input type="time" value={match.horaCitacion || ''} onChange={(e) => guardar({ horaCitacion: e.target.value })} />
              </div>
              <div className="field">
                <label className="field__label">Equipación</label>
                <input type="text" value={conv.equipacion ?? org.equipacion ?? ''} onChange={(e) => setConv({ equipacion: e.target.value })} placeholder={rival?.kit1 ? `Rival: ${rival.kit1}` : 'Ej. blanca'} />
              </div>
            </div>
            <div className="field">
              <label className="field__label">Notas para el grupo</label>
              <textarea rows={2} value={conv.notas || ''} onChange={(e) => setConv({ notas: e.target.value })} placeholder="Ej. traed DNI y las dos equipaciones; salida del bus a las 15:30" />
            </div>
            <textarea className="prompt-editor prompt-editor--sm" readOnly value={mensaje} aria-label="Mensaje de convocatoria" />
            <div className="grid cols-2" style={{ marginTop: 8 }}>
              <div className="field">
                <label className="field__label" htmlFor="cartel-capitan">Capitán (cartel)</label>
                <select id="cartel-capitan" value={conv.capitan || ''} onChange={(e) => setConv({ capitan: e.target.value })}>
                  <option value="">Sin marcar</option>
                  {convocados.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="cartel-fondo">Foto de fondo del cartel (opcional)</label>
                <input id="cartel-fondo" type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) cambiarFondoCartel(f) }} />
                {org.cartelFondoFileId && <button type="button" className="btn btn-sm" onClick={() => cambiarFondoCartel(null)}>Quitar foto</button>}
                {org.cartelFondoFileId && (
                  <label><input type="checkbox" checked={!!org.cartelPlantilla} onChange={(e) => onOrgChange(updateOrganizacion({ cartelPlantilla: e.target.checked }))} /> La imagen ya lleva título y escudo</label>
                )}
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="button" className="btn btn-sm" disabled={convocados.length === 0} onClick={descargarCartel}>
                <ImageDown size={14} /> Descargar cartel
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={convocados.length === 0} onClick={async () => { await copiar(mensaje); setCopied(true); setTimeout(() => setCopied(false), 1600) }}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copiado' : 'Copiar para WhatsApp'}
              </button>
            </div>
            {!sede?.nombre && <p className="section-hint">Sin pabellón: {match.isHome === true ? 'añade el pabellón local en Ajustes' : 'completa el pabellón en la ficha del rival o confirma la sede del partido'}.</p>}
          </section>
        </div>
      )}

      {tab === 'marcas' && <MarcasPanel match={match} onMatchPatch={guardar} />}

      {tab === 'logistica' && <LogisticaPanel match={match} org={org} onOrgChange={onOrgChange} onMatchPatch={guardar} />}

      {tab === 'plan' && <PlanPartidoPanel key={match.id} match={match} rival={rival} org={org} onGuardado={() => setMatches(getMatches().slice().sort((x, y) => x.date.localeCompare(y.date)))} />}

      {tab === 'hoja' && (
        <section className="card match-sheet">
          <div className="row spread no-print" style={{ marginBottom: 10 }}>
            <span className="section-hint">Una página para llevar a pista. Imprime o guarda como PDF.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> Imprimir / PDF</button>
          </div>
          <header className="match-sheet__head">
            <div>
              <h2>{org.equipoCorto || org.equipo || 'Mi equipo'} vs {rival?.name || 'Rival'}</h2>
              <p>{[match.competition, match.jornada ? `J${match.jornada}` : ''].filter(Boolean).join(' · ')} · {fechaLarga(match.date)}{match.time ? ` · ${match.time}` : ''}{match.horaCitacion ? ` · citación ${match.horaCitacion}` : ''}</p>
              {sede?.nombre && <p>{sede.nombre}</p>}
            </div>
          </header>
          <div className="match-sheet__cols">
            <div>
              <h4>Cinco inicial</h4>
              {conv.inicial.length === 0 ? <p className="muted">Sin definir.</p> : (
                <ol>{conv.inicial.map((id) => { const p = players.find((x) => x.id === id); return p && <li key={id}>{p.dorsal} {p.nombre} <span className="muted">{p.posicion}</span></li> })}</ol>
              )}
              <h4>Convocados ({convocados.length})</h4>
              <ul className="sheet-list">{convocados.filter((p) => !conv.inicial.includes(p.id)).map((p) => <li key={p.id}>{p.dorsal} {p.nombre} <span className="muted">{p.posicion}</span></li>)}</ul>
            </div>
            <div>
              <h4>Rival</h4>
              {SCOUTING.map(([k, label]) => rival?.scouting?.[k]?.trim() && <p key={k}><strong>{label}:</strong> {rival.scouting[k]}</p>)}
              {!SCOUTING.some(([k]) => rival?.scouting?.[k]?.trim()) && <p className="muted">Sin scouting guardado.</p>}
              {(match.gruposTacticos || []).length > 0 && (<><h4>Grupos tácticos</h4><ul className="sheet-list">{match.gruposTacticos.map((g) => <li key={g.id || g.nombre}>{g.nombre}</li>)}</ul></>)}
              {match.observaciones?.trim() && (<><h4>Notas</h4><p>{match.observaciones}</p></>)}
              {precedentes.length > 0 && (<><h4>Precedentes</h4><ul className="sheet-list">{precedentes.map((m) => <li key={m.id}>{m.date}: {m.teamGoals}-{m.rivalScore}{fasesDe(m, 'against') ? <span className="muted"> · encajados: {fasesDe(m, 'against')}</span> : ''}</li>)}</ul></>)}
            </div>
          </div>
          {(plan.claves.trim() || plan.abp.length > 0) && (
            <div className="match-sheet__cols">
              {plan.claves.trim() && <div><h4>Claves del partido</h4><p style={{ whiteSpace: 'pre-line' }}>{plan.claves}</p></div>}
              {plan.abp.length > 0 && <div><h4>ABP</h4><ul className="sheet-list">{plan.abp.map((id) => { const j = jugadasPb.find((x) => x.id === id); return j && <li key={id}>{j.nombre}{j.carpetaId ? <span className="muted"> · {carpetasPb.find((c) => c.id === j.carpetaId)?.nombre}</span> : ''}</li> })}</ul></div>}
            </div>
          )}
          <details className="no-print plan-partido">
            <summary className="link-btn">Añadir plan de partido a la hoja (opcional)</summary>
            <div className="grid cols-2" style={{ marginTop: 8 }}>
              <div className="field">
                <label className="field__label">Claves del partido</label>
                <textarea rows={4} defaultValue={plan.claves} onBlur={(e) => setPlan({ claves: e.target.value })} placeholder="3-4 ideas para el vestuario" />
              </div>
              <div className="field">
                <label className="field__label">ABP que llevamos ({plan.abp.length})</label>
                {jugadasPb.length === 0 ? <p className="muted" style={{ fontSize: 12.5 }}>No hay jugadas en el Playbook.</p> : (
                  <div className="ib-lista">
                    {jugadasPb.map((j) => (
                      <label key={j.id} className="ib-check"><input type="checkbox" checked={plan.abp.includes(j.id)} onChange={() => setPlan({ abp: plan.abp.includes(j.id) ? plan.abp.filter((x) => x !== j.id) : [...plan.abp, j.id] })} /> {j.nombre} <span className="muted">{carpetasPb.find((c) => c.id === j.carpetaId)?.nombre || ''}</span></label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </details>
          <div className="match-sheet__write">
            <h4>Durante el partido</h4>
            <div className="write-lines"><span>1ª parte</span><span>2ª parte</span><span>Tiempos muertos</span><span>Faltas</span></div>
          </div>
        </section>
      )}

      {tab === 'post' && match.date <= hoy && <CierrePartidoCard match={match} />}

      {tab === 'post' && (
        <section className="card">
          {match.date > hoy ? (
            <p className="ops-empty">El post-partido se rellena después de jugar.</p>
          ) : (
            <>
              <h3 className="card-title">Post-partido{match.resultText ? ` · ${match.resultText}` : ''}</h3>
              <p className="section-hint">Diez minutos al acabar. El foco de la semana lo usa el asistente de planificación al preparar las sesiones.</p>
              {(() => {
                const real = npaTodos.find((m) => m.date === match.date)
                const cmp = match.planMinutos && Object.keys(match.planMinutos).length ? compararMinutos(match.planMinutos, real, players) : null
                if (!match.planMinutos || !Object.keys(match.planMinutos).length) return null
                if (!cmp) return <p className="muted" style={{ fontSize: 12.5 }}>Tenías un plan de minutos: importa el partido desde Quinteto para compararlo.</p>
                return (
                  <div className="aviso" style={{ marginBottom: 10 }}>
                    <div className="aviso__body" style={{ width: '100%' }}>
                      <strong>Minutos previstos frente a reales{cmp.cumplimiento != null ? ` · ${cmp.cumplimiento}% de ajuste` : ''}</strong>
                      <ul className="sheet-list">{cmp.filas.slice(0, 8).map((f) => <li key={f.id}>{f.nombre}: {f.previsto}' → {f.real}' <span className={f.diff > 3 ? 'neg' : f.diff < -3 ? 'pos' : 'muted'}>({f.diff > 0 ? '+' : ''}{f.diff})</span></li>)}</ul>
                    </div>
                  </div>
                )
              })()}
              {(() => {
                const real = npaTodos.find((m) => m.date === match.date)
                if (!real) return null
                const top = [...(real.players || [])].sort((x, y) => (y.seconds || 0) - (x.seconds || 0)).map((pl) => `${pl.name}: ${Math.round((pl.seconds || 0) / 60)}', ${pl.goals || 0} g, ${pl.assists || 0} a, ${(pl.shotsOn || 0) + (pl.shotsOff || 0)} tiros, ${pl.recoveries || 0} rec, ${pl.turnovers || 0} pérd`).join('\n')
                const goles = (real.goalEvents || []).map((e) => `${e.type === 'for' ? 'A favor' : 'En contra'} · ${e.half}ª parte${typeof e.remaining === 'number' ? ` (quedaban ${Math.floor(e.remaining / 60)}')` : ''}${e.phase ? ` · ${e.phase}` : ''}${e.authorName ? ` · ${e.authorName}` : ''}`).join('\n')
                return (
                  <div style={{ marginBottom: 10 }}>
                    <PreguntarAqui etiqueta="Redactar informe del partido" etiquetaGuardar="Pasar a notas" onGuardarRespuesta={(t) => setDebrief({ notas: [debrief.notas, t].filter(Boolean).join('\n\n') })} prompt={`Eres el analista de un equipo de fútbol sala. Redacta un informe breve del partido contra ${rival?.name || real.rivalName} (${real.teamGoals}-${real.rivalScore}): resumen, claves del resultado, rendimiento colectivo por fases, 3 jugadores destacados con dato y 3 aspectos a corregir. Usa solo estos datos; marca como [Hipótesis] lo que no se deduzca.\n\nGoles:\n${goles || '—'}\n\nJugadores:\n${top}\n\nNotas del banquillo: ${(match.banquillo?.notas || []).map((n) => n.texto).join('; ') || '—'}`} />
                  </div>
                )
              })()}
              <PostPartidoAnalista match={match} rival={rival} org={org} onCambio={(patch) => guardar(patch)} />
              {(match.banquillo?.notas || []).length > 0 && (
                <div className="aviso" style={{ marginBottom: 10 }}>
                  <div className="aviso__body">
                    <strong>Notas del banquillo</strong>
                    <ul className="sheet-list">{match.banquillo.notas.map((n) => <li key={n.id}><span className="muted">{n.parte}ª · {n.hora}</span> {n.texto}</li>)}</ul>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDebrief({ notas: [debrief.notas, ...match.banquillo.notas.map((n) => `(${n.parte}ª) ${n.texto}`)].filter(Boolean).join('\n') })}>Pasarlas a las notas del post-partido</button>
                  </div>
                </div>
              )}
              <div className="field">
                <label className="field__label">Valoración general</label>
                <div className="chip-group">
                  {['Muy bien', 'Bien', 'Regular', 'Mal'].map((v) => (
                    <button key={v} type="button" className={`chip${debrief.valoracion === v ? ' is-active' : ''}`} onClick={() => setDebrief({ valoracion: v })}>{v}</button>
                  ))}
                </div>
              </div>
              <div className="grid cols-2">
                <div className="field">
                  <label className="field__label">3 cosas que salieron bien</label>
                  {debrief.bien.map((v, i) => <input key={i} type="text" value={v} onChange={(e) => { const b = [...debrief.bien]; b[i] = e.target.value; setDebrief({ bien: b }) }} style={{ marginBottom: 6 }} aria-label={`Bien ${i + 1}`} />)}
                </div>
                <div className="field">
                  <label className="field__label">3 cosas a corregir</label>
                  {debrief.mejorar.map((v, i) => <input key={i} type="text" value={v} onChange={(e) => { const b = [...debrief.mejorar]; b[i] = e.target.value; setDebrief({ mejorar: b }) }} style={{ marginBottom: 6 }} aria-label={`Corregir ${i + 1}`} />)}
                </div>
              </div>
              <div className="field">
                <label className="field__label">Foco de la próxima semana</label>
                <input type="text" value={debrief.foco} onChange={(e) => setDebrief({ foco: e.target.value })} placeholder="Ej. balance defensivo tras pérdida en zona 2" />
              </div>
              <div className="field">
                <label className="field__label row spread">Notas (individuales, incidencias, árbitro…) <DictadoBoton onTexto={(t) => setDebrief({ notas: `${debrief.notas ? `${debrief.notas} ` : ''}${t}` })} /></label>
                <textarea rows={3} value={debrief.notas} onChange={(e) => setDebrief({ notas: e.target.value })} />
              </div>
              <CamposForm entidad="partido" valores={match.campos} onChange={(campos) => guardar({ campos })} />
              {debriefCompleto(match.debrief) && (
                <PreguntarAqui
                  etiqueta="Proponer la semana"
                  prompt={`Soy el entrenador (llevo solo el equipo). Partido del ${match.date} contra ${rival?.name || 'rival'}${match.resultText ? `, resultado ${match.resultText}` : ''}. Valoración: ${debrief.valoracion || 'sin valorar'}.\nSalió bien: ${debrief.bien.filter(Boolean).join('; ') || '—'}.\nA corregir: ${debrief.mejorar.filter(Boolean).join('; ') || '—'}.\nFoco de la semana: ${debrief.foco || '—'}.\nNotas: ${debrief.notas || '—'}.\n\nPropón cómo enfocar los entrenamientos de la semana (objetivo de cada sesión y 2-3 tareas por sesión) para trabajar lo que hay que corregir sin perder lo que salió bien.`}
                />
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
