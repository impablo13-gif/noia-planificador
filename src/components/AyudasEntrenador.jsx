// Pantallas de ayuda para el entrenador que lo lleva todo. Todas son
// opcionales: leen lo que ya hay en Nexo y proponen; nada es obligatorio.
import { useMemo, useState } from 'react'
import { Lightbulb, ClipboardList, Share2, Copy, MessageCircle, Download, CalendarRange, Clock, CheckCircle2, Sun, Presentation } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SemanaClic from './SemanaClic.jsx'
import ResumenHoyCard from './ResumenHoyCard.jsx'
import CapturaRapidaBoton from './CapturaRapida.jsx'
import { getTareas, getSesiones, saveSesion, uid, getOrganizacion, updateOrganizacion, getOpponents, getBienestar, upsertBienestar, disponibilidadDe, getInjuries, getPartidosNpa } from '../db.js'
import { PLANTILLAS_COMUNICACION, datosUltimoPartido } from '../ideasRoles.js'
import { gruposAviso } from '../ayudasUsuario.js'
import { resultadosPropios } from '../resultados.js'
import { getEventsInRange } from '../eventsEngine.js'
import { addDays, toISODate, parseISODate } from '../dateUtils.js'
import { fechaLarga, mensajeConvocatoria } from '../matchday.js'
import { focoActual } from '../utilidades.js'
import { ALL_SECTIONS } from '../navigation.js'
import { datosStaff, semaforo } from './staffDatos.js'
import {
  planDesdeProblema, leerActas, tablaLiga, golesPorTramo, portalJugadorHtml, leerRespuestasJugadores, respuestasABienestar,
  PLANTILLAS_TEXTO, rellenarPlantilla, resumenTiempo,
} from '../ayudasEntrenador.js'
import { PLANTILLAS_PIZARRA } from '../pizarraSistemas.js'
import { pildoraDeLaSemana } from '../prepFisica.js'

const ir = (tab) => { window.location.hash = `/${tab}` }
const leerLocal = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def } catch { return def } }
const guardarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* nada */ } }

function entrenosProximos(dias = 14) {
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  const ev = getEventsInRange(hoy, addDays(hoy, dias))
  return Object.entries(ev).flatMap(([iso, d]) => d.trainings.filter((t) => !t.cancelled).map((t) => ({ fecha: iso, hora: t.time || '' }))).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
}

const bloquesDe = (tareas) => tareas.map((t) => ({ id: uid(), nombre: t.nombre, tareaId: t.id, minutos: t.duracion || '', contenido: t.contenido || '', momento: t.momento || 'Principal', objetivo: t.objetivo || '', espacio: t.espacio || '', equipos: '', pautas: t.pautas?.length ? t.pautas : String(t.descripcion || '').split('\n').filter(Boolean), observaciones: '' }))

function copiar(texto, setMsg) {
  navigator.clipboard?.writeText(texto).then(() => setMsg?.('Copiado ✓'), () => setMsg?.('No se pudo copiar'))
}

// ---------- Del problema a la sesión ----------
export function ProblemaSesionView() {
  const [texto, setTexto] = useState('')
  const [plan, setPlan] = useState(null)
  const [msg, setMsg] = useState('')
  const proximo = useMemo(() => entrenosProximos()[0] || null, [])
  const todas = plan ? [...new Map([...plan.tareas, ...plan.sesion.tareas].map((t) => [t.id, t])).values()] : []
  function buscar() {
    const d = datosStaff()
    setPlan(planDesdeProblema({ texto, tareas: getTareas(), sesiones: getSesiones(), fecha: proximo?.fecha || d.hoy, disponibles: d.players.filter((p) => p.posicion !== 'Portero').length, porteros: d.players.filter((p) => p.posicion === 'Portero').length }))
    setMsg('')
  }
  function crearSesion() {
    saveSesion({ fecha: proximo?.fecha || '', hora: proximo?.hora || '', plantilla: !proximo, estado: 'planificada', titulo: plan.problema?.titulo || texto.slice(0, 60), objetivo: texto, contenidos: plan.problema ? [plan.problema.contenido] : [], etiquetas: ['del problema'], observaciones: '', valoracion: '', duracion: '', bloques: bloquesDe(todas) })
    setMsg(proximo ? `Sesión creada para el ${fechaLarga(proximo.fecha)}. Ábrela en Tareas → Sesiones para retocarla.` : 'Sesión guardada como plantilla en Tareas → Sesiones.')
  }
  function abrirPizarra() {
    guardarLocal('nexo:pizarraAbrir', plan.problema.pizarra)
    ir('pizarra')
  }
  return (
    <div>
      <PageHeader icon={Lightbulb} title="Del problema a la sesión" hint="Escribe lo que viste en el partido. Nexo busca tareas en tu banco, propone una sesión y la jugada en la pizarra. Solo es una propuesta." />
      <section className="card" style={{ marginTop: 0 }}>
        <div className="row" style={{ gap: 8 }}>
          <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && texto.trim() && buscar()} placeholder="Ej. «nos cuesta salir ante presión 1-2-1», «nos marcan en los córners»" style={{ flex: 1 }} aria-label="Problema detectado" />
          <button type="button" className="btn btn-primary" onClick={buscar} disabled={!texto.trim()}>Proponer</button>
        </div>
      </section>
      {plan && (
        <div className="grid cols-2">
          <section className="card">
            <h3 className="card-title">{plan.problema ? plan.problema.titulo : 'Sin un problema concreto reconocido'}</h3>
            {plan.problema && <p className="muted" style={{ fontSize: 13 }}>Contenido: {plan.problema.contenido} · jugada para explicarlo: {PLANTILLAS_PIZARRA[plan.problema.pizarra]?.nombre}</p>}
            <h4 className="pc-vistazo__h">Tareas de tu banco que encajan</h4>
            {plan.tareas.length ? <ul className="plain-list">{plan.tareas.map((t) => <li key={t.id}>{t.nombre}{t.contenido ? <span className="muted"> · {t.contenido}</span> : null}</li>)}</ul> : <p className="muted" style={{ fontSize: 13 }}>No hay tareas con esas palabras en tu banco. La sesión propuesta usa tareas generales.</p>}
            {plan.problema && <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 10 }} onClick={abrirPizarra}><Presentation size={14} /> Abrir la jugada en la pizarra</button>}
          </section>
          <section className="card">
            <h3 className="card-title">Sesión propuesta {proximo ? `· ${fechaLarga(proximo.fecha)}` : ''}</h3>
            <ol className="plain-list">{todas.map((t) => <li key={t.id}>{t.nombre} <span className="muted">· {t.momento}</span></li>)}</ol>
            {plan.sesion.motivo && <p className="muted" style={{ fontSize: 12.5 }}>{plan.sesion.motivo}</p>}
            <button type="button" className="btn btn-primary btn-sm" onClick={crearSesion} disabled={!todas.length}><CalendarRange size={14} /> {proximo ? 'Crear la sesión en el próximo entreno' : 'Guardar como plantilla'}</button>
            {msg && <p className="pos" style={{ fontSize: 13 }}>{msg}</p>}
          </section>
        </div>
      )}
    </div>
  )
}

// ---------- Actas de la liga ----------
export function ActasLigaView() {
  const org = getOrganizacion()
  const [texto, setTexto] = useState(org.actasTexto || '')
  const [equipo, setEquipo] = useState('')
  const [msg, setMsg] = useState('')
  const datos = useMemo(() => leerActas(texto), [texto])
  const tabla = useMemo(() => tablaLiga(datos.partidos), [datos])
  const tramos = golesPorTramo(datos.goles, equipo)
  const max = Math.max(1, ...tramos.map((t) => t.goles))
  const tarjetas = datos.tarjetas.filter((t) => !equipo || t.equipo.toLowerCase() === equipo.toLowerCase())
  return (
    <div>
      <PageHeader icon={ClipboardList} title="Actas de la liga" hint="Pega resultados y actas copiados de la web de la federación. Nexo saca la tabla, las rachas, los goles por tramo y las tarjetas de cada equipo. Opcional." />
      <section className="card" style={{ marginTop: 0 }}>
        <textarea rows={7} value={texto} onChange={(e) => { setTexto(e.target.value); setMsg('') }} placeholder={'Jornada 5\nEquipo Uno 3 - 1 Equipo Dos\n12\' Nombre (Equipo Uno)\nTarjeta amarilla Nombre (Equipo Dos)'} style={{ width: '100%', fontFamily: 'inherit' }} aria-label="Actas pegadas" />
        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { updateOrganizacion({ actasTexto: texto }); setMsg('Guardado ✓') }}>Guardar para la próxima vez</button>
          <span className="muted" style={{ fontSize: 12.5 }}>{datos.partidos.length} resultados · {datos.goles.length} goles con minuto · {datos.tarjetas.length} tarjetas</span>
          {msg && <span className="pos" style={{ fontSize: 13 }}>{msg}</span>}
        </div>
      </section>
      {tabla.length > 0 && (
        <div className="grid cols-2">
          <section className="card">
            <h3 className="card-title">Tabla y racha (últimos 5)</h3>
            <table className="eval-table ib-tabla"><thead><tr><th>Equipo</th><th>PJ</th><th>Pts</th><th>GF</th><th>GC</th><th>Racha</th></tr></thead>
              <tbody>{tabla.map((f) => <tr key={f.equipo} className={f.equipo === equipo ? 'is-sel' : ''} onClick={() => setEquipo(f.equipo === equipo ? '' : f.equipo)} style={{ cursor: 'pointer' }}><td>{f.equipo}</td><td className="num">{f.pj}</td><td className="num"><strong>{f.pts}</strong></td><td className="num">{f.gf}</td><td className="num">{f.gc}</td><td className="num">{f.racha.map((r, i) => <span key={i} className={`racha racha--${r}`}>{r}</span>)}</td></tr>)}</tbody>
            </table>
            <p className="muted" style={{ fontSize: 12 }}>Toca un equipo para ver sus goles por tramo y sus tarjetas.</p>
          </section>
          <section className="card">
            <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>Goles por tramo {equipo ? `· ${equipo}` : '· todos'}</h3>
              <select value={equipo} onChange={(e) => setEquipo(e.target.value)} style={{ width: 'auto' }} aria-label="Equipo"><option value="">Todos</option>{tabla.map((f) => <option key={f.equipo}>{f.equipo}</option>)}</select></div>
            <div className="tramos">{tramos.map((t) => <div key={t.desde} className="tramos__col" title={`${t.desde}-${t.hasta}': ${t.goles}`}><b>{t.goles || ''}</b><span style={{ height: `${(t.goles / max) * 100}%` }} /><small>{t.desde}'</small></div>)}</div>
            <p className="muted" style={{ fontSize: 12.5 }}>Tarjetas: {tarjetas.filter((t) => t.tipo === 'amarilla').length} amarillas · {tarjetas.filter((t) => t.tipo === 'roja').length} rojas</p>
          </section>
        </div>
      )}
    </div>
  )
}

// ---------- Portal del jugador (y respuestas por WhatsApp) ----------
export function PortalJugadorView() {
  const d = useMemo(() => datosStaff(), [])
  const org = getOrganizacion()
  const [tel, setTel] = useState(org.telefonoEntrenador || '')
  const [mensajes, setMensajes] = useState({})
  const [pegado, setPegado] = useState('')
  const [msg, setMsg] = useState('')
  const respuestas = useMemo(() => leerRespuestasJugadores(pegado), [pegado])
  const nombre = (id) => d.players.find((p) => p.id === id)?.nombre || '¿jugador desconocido?'
  function descargar(p) {
    const html = portalJugadorHtml({
      player: p, equipo: [org.clubCorto || org.clubNombre, org.equipoCorto || org.equipo].filter(Boolean).join(' · '), fecha: d.hoy,
      objetivos: (p.objetivos || []).filter((o) => o.estado !== 'conseguido' && o.estado !== 'descartado'),
      feedback: mensajes[p.id]?.trim() ? [{ texto: mensajes[p.id].trim() }] : [],
      evidencias: p.evidencias || [], minutos: p.stats?.minutos || null, telefono: tel, consejo: pildoraDeLaSemana(d.hoy),
    })
    const blob = new Blob([html], { type: 'text/html' })
    const nombreArchivo = `ficha-${p.nombre.replace(/\s+/g, '-').toLowerCase()}.html`
    const file = new File([blob], nombreArchivo, { type: 'text/html' })
    if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], title: `Ficha de ${p.nombre}` }).catch(() => {})
    else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = nombreArchivo
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    }
  }
  function guardarRespuestas() {
    const validas = respuestas.filter((r) => d.players.some((p) => p.id === r.playerId))
    const r = upsertBienestar(respuestasABienestar(validas, getBienestar()))
    setMsg(`Guardadas: ${r.added} nuevas y ${r.updated} actualizadas en Bienestar y carga.`)
    setPegado('')
  }
  return (
    <div>
      <PageHeader icon={Share2} title="Portal del jugador" hint="Opcional. Cada jugador recibe su ficha (un archivo que se abre en el móvil): sus objetivos, sus clips y tu mensaje. Desde ahí te manda cómo está por WhatsApp y tú lo pegas aquí. Sin cuentas ni servidores." />
      <section className="card" style={{ marginTop: 0 }}>
        <label className="field"><span className="field__label">Tu WhatsApp (para que te lleguen las respuestas; opcional)</span>
          <input type="tel" value={tel} onChange={(e) => setTel(e.target.value)} onBlur={() => updateOrganizacion({ telefonoEntrenador: tel })} placeholder="+34 …" style={{ maxWidth: 220 }} /></label>
        <p className="muted" style={{ fontSize: 12.5 }}>Las notas del cuerpo técnico y las sanitarias <strong>no</strong> van en la ficha: solo sus objetivos en curso, sus clips (Competencias) y el mensaje que escribas aquí.</p>
        <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Mensaje para él (opcional)</th><th /></tr></thead>
          <tbody>{d.players.map((p) => (
            <tr key={p.id}><td>{p.nombre}</td>
              <td><input type="text" value={mensajes[p.id] || ''} onChange={(e) => setMensajes({ ...mensajes, [p.id]: e.target.value })} placeholder="Ej. Muy bien en el repliegue, sigue así" style={{ width: '100%' }} aria-label={`Mensaje para ${p.nombre}`} /></td>
              <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => descargar(p)}><Download size={13} /> Ficha</button></td></tr>
          ))}</tbody></table>
      </section>
      <section className="card">
        <h3 className="card-title">Pegar respuestas de WhatsApp</h3>
        <textarea rows={4} value={pegado} onChange={(e) => { setPegado(e.target.value); setMsg('') }} placeholder="Pega aquí los mensajes (o el chat exportado). Nexo reconoce las líneas NEXO|…" style={{ width: '100%', fontFamily: 'inherit' }} aria-label="Respuestas pegadas" />
        {respuestas.length > 0 && (
          <>
            <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Fecha</th><th>RPE</th><th>Sueño</th><th>Fatiga</th><th>Dolor</th><th>¿Viene?</th></tr></thead>
              <tbody>{respuestas.map((r) => <tr key={`${r.playerId}${r.fecha}`}><td>{nombre(r.playerId)}</td><td className="num">{r.fecha}</td><td className="num">{r.rpe ?? '—'}</td><td className="num">{r.sueno ?? '—'}</td><td className="num">{r.fatiga ?? '—'}</td><td className="num">{r.dolor ?? '—'}</td><td className="num">{r.viene == null ? '—' : r.viene ? 'Sí' : 'No'}</td></tr>)}</tbody></table>
            <button type="button" className="btn btn-primary btn-sm" onClick={guardarRespuestas}>Guardar en Bienestar y carga</button>
          </>
        )}
        {msg && <p className="pos" style={{ fontSize: 13 }}>{msg}</p>}
      </section>
    </div>
  )
}

// ---------- Datos para los textos listos y la rutina del lunes ----------
function datosTextos() {
  const d = datosStaff()
  const org = d.org
  const opp = getOpponents()
  const prox = d.matches.filter((m) => m.date >= d.hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
  const ult = d.matches.filter((m) => m.date < d.hoy && m.resultText).sort((a, b) => b.date.localeCompare(a.date))[0]
  const rival = prox ? opp.find((o) => o.id === prox.opponentId) : null
  const entrenos = entrenosProximos(7)
  const hoyD = parseISODate(d.hoy)
  const lunes = toISODate(addDays(hoyD, -((hoyD.getDay() + 6) % 7)))
  const inj = getInjuries()
  const bajas = d.players.filter((p) => disponibilidadDe(p.id, inj).estado === 'no_disponible')
  const convocados = (prox?.convocatoria?.jugadores || []).map((id) => d.players.find((p) => p.id === id)?.nombre).filter(Boolean)
  return {
    prox, rival, lunesISO: lunes, convocadosIds: prox?.convocatoria?.jugadores || [],
    valores: {
      equipo: org.equipoCorto || org.equipo || '', rival: rival?.name || '', fecha_partido: prox ? `${fechaLarga(prox.date)}${prox.time ? ` a las ${prox.time}` : ''}` : '',
      lugar: prox ? (prox.isHome ? 'en casa' : 'fuera') : '', cita: prox?.horaCitacion || '', pabellon: org.pabellonLocal?.nombre || '',
      convocados: convocados.join(', '), equipacion: org.equipacion || '', entrenos_semana: entrenos.map((e) => `${fechaLarga(e.fecha)}${e.hora ? ` (${e.hora})` : ''}`).join(', '),
      proximo_entreno: entrenos[0] ? `${fechaLarga(entrenos[0].fecha)}${entrenos[0].hora ? ` a las ${entrenos[0].hora}` : ''}` : '',
      lunes: fechaLarga(lunes), ultimo_resultado: ult ? `${ult.resultText} contra ${opp.find((o) => o.id === ult.opponentId)?.name || 'rival'}` : '',
      disponibles: d.players.length - bajas.length, bajas: bajas.map((p) => p.nombre).join(', ') || 'ninguna', foco: focoActual(d.matches, []) || '',
      claves_rival: (rival?.scouting?.highlights || []).filter(Boolean).join('; '),
      ...datosUltimoPartido({ resultados: resultadosPropios({ matches: d.matches, partidosNpa: getPartidosNpa(), opponents: opp }), partidosNpa: getPartidosNpa(), matches: d.matches, hoy: d.hoy }),
    },
  }
}

// ---------- Textos listos ----------
const TODAS_PLANTILLAS = [...PLANTILLAS_TEXTO, ...PLANTILLAS_COMUNICACION]
export function TextosListosView() {
  const org = getOrganizacion()
  const [propios, setPropios] = useState(org.textosPropios || {})
  const [sel, setSel] = useState(PLANTILLAS_TEXTO[0].id)
  const [editar, setEditar] = useState(false)
  const [msg, setMsg] = useState('')
  const { valores: valoresBase, convocadosIds } = useMemo(() => datosTextos(), [])
  // A quién va el aviso: todo el grupo o un grupo derivado de puesto, convocatoria o lesiones.
  const [dest, setDest] = useState('todos')
  const grupos = useMemo(() => {
    const d = datosStaff()
    const inj = getInjuries()
    return gruposAviso({ players: d.players, convocados: convocadosIds, lesionados: d.players.filter((p) => ['no_disponible', 'readaptacion'].includes(disponibilidadDe(p.id, inj).estado)).map((p) => p.id) })
  }, [convocadosIds])
  const grupo = grupos.find((x) => x.id === dest) || grupos[0]
  const valores = { ...valoresBase, destinatarios: grupo.nombres.length ? grupo.nombres.join(', ') : 'todo el grupo' }
  const base = TODAS_PLANTILLAS.find((p) => p.id === sel)
  const plantilla = propios[sel] ?? base.texto
  const texto = rellenarPlantilla(plantilla, valores)
  function guardarPlantilla(v) {
    const n = { ...propios, [sel]: v }
    setPropios(n)
    updateOrganizacion({ textosPropios: n })
  }
  return (
    <div>
      <PageHeader icon={MessageCircle} title="Textos listos" hint="Convocatoria, mensaje a familias, recordatorio, informe para el club y plan de partido, ya rellenos con tus datos. Lo que falte sale entre [corchetes] para que lo completes." />
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
        {TODAS_PLANTILLAS.map((p) => <button key={p.id} type="button" className={`chip${sel === p.id ? ' is-active' : ''}`} onClick={() => { setSel(p.id); setEditar(false); setMsg('') }}>{p.titulo}</button>)}
      </div>
      {sel === 'cambio' && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }} role="group" aria-label="A quién va el aviso">
          <span className="muted" style={{ fontSize: 12.5, alignSelf: 'center' }}>Para:</span>
          {grupos.map((g) => <button key={g.id} type="button" className={`chip${grupo.id === g.id ? ' is-active' : ''}`} onClick={() => setDest(g.id)}>{g.label}{g.nombres.length ? ` · ${g.nombres.length}` : ''}</button>)}
        </div>
      )}
      <section className="card" style={{ marginTop: 0 }}>
        {editar ? (
          <>
            <textarea rows={8} value={plantilla} onChange={(e) => guardarPlantilla(e.target.value)} style={{ width: '100%', fontFamily: 'inherit' }} aria-label="Plantilla" />
            <p className="muted" style={{ fontSize: 12 }}>Huecos disponibles: {Object.keys(valores).map((k) => `{{${k}}}`).join(' ')}</p>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditar(false)}>Ver resultado</button>
              {propios[sel] != null && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const n = { ...propios }; delete n[sel]; setPropios(n); updateOrganizacion({ textosPropios: n }) }}>Volver al texto original</button>}
            </div>
          </>
        ) : (
          <>
            <pre className="texto-listo">{texto}</pre>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => copiar(texto, setMsg)}><Copy size={13} /> Copiar</button>
              <a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer"><MessageCircle size={13} /> WhatsApp</a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditar(true)}>Cambiar la plantilla</button>
              {msg && <span className="pos" style={{ fontSize: 13 }}>{msg}</span>}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

// ---------- Rutina del lunes ----------
function PasoLunes({ hecho, onMarcar, titulo, children }) {
  return (
    <section className={`card lunes-paso${hecho ? ' is-hecho' : ''}`}>
      <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>{titulo}</h3>
        <button type="button" className={`btn btn-sm ${hecho ? 'btn-secondary' : 'btn-ghost'}`} onClick={onMarcar}><CheckCircle2 size={14} /> {hecho ? 'Hecho' : 'Marcar hecho'}</button></div>
      {!hecho && <div style={{ marginTop: 8 }}>{children}</div>}
    </section>
  )
}

export function RutinaLunesView() {
  const d = useMemo(() => datosStaff(), [])
  const t = useMemo(() => datosTextos(), [])
  const clave = `nexo:lunes:${t.lunesISO}`
  const [hechos, setHechos] = useState(() => leerLocal(clave, {}))
  const [semana, setSemana] = useState(false)
  const [msg, setMsg] = useState('')
  const marcar = (k) => () => { const n = { ...hechos, [k]: !hechos[k] }; setHechos(n); guardarLocal(clave, n) }
  const opp = getOpponents()
  const ult = d.matches.filter((m) => m.date < d.hoy).sort((a, b) => b.date.localeCompare(a.date))[0]
  const inj = getInjuries()
  const estado = (p) => disponibilidadDe(p.id, inj).estado
  const dudas = d.players.filter((p) => ['seguimiento', 'restricciones', 'readaptacion', 'no_disponible'].includes(estado(p)))
  const cargados = semaforo(d).filter((f) => f.nivel === 'muy_alto' || f.nivel === 'alto')
  const actas = leerActas(d.org.actasTexto || '')
  const filaRival = t.rival ? tablaLiga(actas.partidos).find((f) => f.equipo.toLowerCase().includes(t.rival.name.toLowerCase().split(' ')[0])) : null
  const convocados = t.convocadosIds.map((id) => d.players.find((p) => p.id === id)).filter(Boolean)
  const textoConv = t.prox && convocados.length ? mensajeConvocatoria({ match: t.prox, rival: t.rival?.name, convocados, sede: t.prox.isHome ? d.org.pabellonLocal : null, equipacion: d.org.equipacion, equipo: d.org.equipoCorto || d.org.equipo }) : ''
  return (
    <div>
      <PageHeader icon={CalendarRange} title="Rutina del lunes" hint={`Semana del ${t.valores.lunes}. Todo lo de la semana en una pantalla: revisa de arriba abajo y acepta o toca lo que no te encaje. Ningún paso es obligatorio.`} />
      <PasoLunes hecho={hechos.partido} onMarcar={marcar('partido')} titulo="1. El último partido">
        {ult ? <p style={{ margin: 0 }}>{fechaLarga(ult.date)} contra {opp.find((o) => o.id === ult.opponentId)?.name || 'rival'}: <strong>{ult.resultText || 'sin resultado anotado'}</strong></p> : <p className="muted" style={{ margin: 0 }}>Aún no hay partidos jugados.</p>}
        <div className="row" style={{ gap: 6, marginTop: 8 }}><button type="button" className="btn btn-secondary btn-sm" onClick={() => ir('jornada')}>Jornada y post-partido</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => ir('informes')}>Informe</button></div>
      </PasoLunes>
      <PasoLunes hecho={hechos.disponibles} onMarcar={marcar('disponibles')} titulo="2. Quién está disponible y quién va cargado">
        <p style={{ margin: 0 }}>{d.players.length - dudas.filter((p) => estado(p) === 'no_disponible').length} disponibles de {d.players.length}.</p>
        {dudas.length > 0 && <p style={{ margin: '4px 0 0' }}>Bajas o dudas: {dudas.map((p) => `${p.nombre} (${estado(p).replace('_', ' ')})`).join(', ')}</p>}
        {cargados.length > 0 && <p style={{ margin: '4px 0 0' }}>Cargados: {cargados.map((f) => f.player.nombre).join(', ')}</p>}
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => ir('carga')}>Semáforo de carga</button>
      </PasoLunes>
      <PasoLunes hecho={hechos.rival} onMarcar={marcar('rival')} titulo="3. El próximo rival">
        {t.rival ? (
          <>
            <p style={{ margin: 0 }}><strong>{t.rival.name}</strong> · {t.valores.fecha_partido} ({t.valores.lugar})</p>
            {filaRival && <p style={{ margin: '4px 0 0' }}>En la liga (actas): {filaRival.pts} pts, {filaRival.gf} GF / {filaRival.gc} GC, racha {filaRival.racha.join(' ')}</p>}
            <div className="row" style={{ gap: 6, marginTop: 8 }}><button type="button" className="btn btn-secondary btn-sm" onClick={() => ir('rival-ficha')}>Ficha automática del rival</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => ir('actas')}>Actas de la liga</button></div>
          </>
        ) : <p className="muted" style={{ margin: 0 }}>No hay partido próximo en el calendario.</p>}
      </PasoLunes>
      <PasoLunes hecho={hechos.semana} onMarcar={marcar('semana')} titulo="4. La semana de entrenos">
        <p className="muted" style={{ marginTop: 0 }}>Nexo propone una sesión para cada entreno sin sesión (fase de carga según el partido, foco de la semana y tareas que te funcionaron).</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setSemana(true)}><CalendarRange size={14} /> Proponer la semana</button>
        {semana && <SemanaClic onCerrar={() => setSemana(false)} onHecho={() => { setSemana(false); setMsg('Sesiones creadas en Tareas → Sesiones.') }} />}
        {msg && <p className="pos" style={{ fontSize: 13 }}>{msg}</p>}
      </PasoLunes>
      <PasoLunes hecho={hechos.mensajes} onMarcar={marcar('mensajes')} titulo="5. Mensajes">
        {textoConv ? (
          <>
            <pre className="texto-listo">{textoConv}</pre>
            <div className="row" style={{ gap: 6 }}><button type="button" className="btn btn-primary btn-sm" onClick={() => copiar(textoConv, setMsg)}><Copy size={13} /> Copiar convocatoria</button><a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(textoConv)}`} target="_blank" rel="noreferrer"><MessageCircle size={13} /> WhatsApp</a></div>
          </>
        ) : <p className="muted" style={{ marginTop: 0 }}>Cuando hagas la convocatoria (Jornada), el mensaje aparece aquí redactado.</p>}
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => ir('textos')}>Más textos listos (familias, club, recordatorio)</button>
      </PasoLunes>
    </div>
  )
}

// ---------- Solo lo de hoy ----------
export function SoloHoyView() {
  const hoy = toISODate(new Date())
  const entrenoHoy = useMemo(() => entrenosProximos(0).find((e) => e.fecha === hoy) || null, [hoy])
  return (
    <div className="solo-hoy">
      <PageHeader icon={Sun} title="Solo lo de hoy" hint="Vista mínima para el móvil en el pabellón. El resto de Nexo sigue a un toque.">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => ir('minexo')}>Volver a Nexo completo</button>
      </PageHeader>
      <ResumenHoyCard onNavigate={ir} />
      <section className="card">
        <h3 className="card-title">{entrenoHoy ? `Entreno hoy${entrenoHoy.hora ? ` a las ${entrenoHoy.hora}` : ''}` : 'Hoy no hay entreno en el calendario'}</h3>
        <div className="solo-hoy__botones">
          <CapturaRapidaBoton etiqueta="Apuntar algo (voz o texto)" className="btn btn-primary" />
          <button type="button" className="btn btn-secondary" onClick={() => ir('asistencia')}>Pasar lista</button>
          <button type="button" className="btn btn-secondary" onClick={() => ir('sesiones')}>Sesión de hoy</button>
          <button type="button" className="btn btn-secondary" onClick={() => ir('pista')}>Modo pista</button>
        </div>
      </section>
    </div>
  )
}

// ---------- Dónde se va tu tiempo ----------
export function TiempoView() {
  const datos = leerLocal('nexo:tiempoUso', {})
  const hoy = new Date()
  const iso = (n) => toISODate(addDays(hoy, n))
  const semana = resumenTiempo(datos, { desde: iso(-6), hasta: iso(0) })
  const anterior = resumenTiempo(datos, { desde: iso(-13), hasta: iso(-7) })
  const total = semana.reduce((s, x) => s + x.seg, 0)
  const totalAnt = anterior.reduce((s, x) => s + x.seg, 0)
  const max = Math.max(1, ...semana.map((x) => x.seg))
  const label = (id) => ALL_SECTIONS.find((s) => s.id === id)?.label || id
  const fmt = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`))
  return (
    <div>
      <PageHeader icon={Clock} title="Dónde se va tu tiempo" hint="Lo mide este dispositivo mientras usas Nexo (no se envía a ningún sitio). Sirve para ver qué te come más tiempo y qué conviene automatizar." />
      <section className="card" style={{ marginTop: 0 }}>
        <p style={{ marginTop: 0 }}>Últimos 7 días: <strong>{fmt(total)}</strong>{totalAnt ? <span className="muted"> · la semana anterior {fmt(totalAnt)}</span> : null}</p>
        {semana.length === 0 && <p className="muted">Aún no hay datos: se empiezan a contar desde hoy.</p>}
        {semana.slice(0, 12).map((x) => (
          <div key={x.seccion} className="tiempo-fila"><span>{label(x.seccion)}</span><div className="tiempo-fila__barra"><span style={{ width: `${(x.seg / max) * 100}%` }} /></div><small>{fmt(x.seg)}</small></div>
        ))}
      </section>
    </div>
  )
}
