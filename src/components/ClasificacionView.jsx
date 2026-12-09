import { useEffect, useMemo, useState } from 'react'
import { Trophy } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import TablaClasificacion from './TablaClasificacion.jsx'
import { getMatches, getPartidosNpa, getOpponents, getOrganizacion, updateOrganizacion, updateMatch, getClubCrestFileId } from '../db.js'
import { resultadosPropios, puntosDe, esLiga, sinResultado, leerClasificacion, leerClasificacionJson, mismoNombre } from '../resultados.js'
import { nombreNuestro } from '../marca.js'
import { toISODate } from '../dateUtils.js'
import { espacioActivo, PRINCIPAL } from '../espacios.js'

// Solo el equipo en curso (espacio principal de tu versión) trae dirección; cualquier otro equipo empieza en blanco y puede añadir la suya.
const URL_AUTO_PRINCIPAL = 'https://raw.githubusercontent.com/impablo13-gif/nexo-datos/main/clasificacion.json'
const urlPorDefecto = () => (!import.meta.env.NEXO_PUBLICO && espacioActivo() === PRINCIPAL ? URL_AUTO_PRINCIPAL : '')

const fecha = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

// Anota el marcador de un partido pasado sin informe de NPA STATS.
function FilaPendiente({ r, onGuardado }) {
  const [gf, setGf] = useState('')
  const [gc, setGc] = useState('')
  const ok = gf !== '' && gc !== '' && Number(gf) >= 0 && Number(gc) >= 0
  const guardar = () => {
    const m = getMatches().find((x) => x.id === r.id)
    updateMatch(r.id, { golesF: Number(gf), golesC: Number(gc), status: 'jugado', resultText: m?.resultText || `${nombreNuestro()} ${gf} - ${gc} ${r.rival}` })
    onGuardado()
  }
  return (
    <li className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <span style={{ minWidth: 150 }}><strong>{fecha(r.fecha)}</strong>{r.jornada ? ` · J${r.jornada}` : ''} · {r.rival}</span>
      <input type="number" min={0} max={99} value={gf} onChange={(e) => setGf(e.target.value)} aria-label={`Goles nuestros contra ${r.rival}`} style={{ width: 58 }} />
      <span>-</span>
      <input type="number" min={0} max={99} value={gc} onChange={(e) => setGc(e.target.value)} aria-label={`Goles de ${r.rival}`} style={{ width: 58 }} />
      <button type="button" className="btn btn-primary btn-sm" disabled={!ok} onClick={guardar}>Guardar</button>
    </li>
  )
}

// Clasificación y jornada. Lo propio (resultados, puntos, posición estimada, próximo partido) se calcula solo
// con lo que hay en Nexo. La tabla de los demás equipos se pega de la web de la RFEF: desde la app no se puede
// leer (exige sesión con cookies y oculta los marcadores), así que es lo único manual.
export default function ClasificacionView() {
  const org = getOrganizacion()
  const hoy = toISODate(new Date())
  const [tick, setTick] = useState(0)
  const [texto, setTexto] = useState(org.clasificacionTexto || '')
  const [pegadaEl, setPegadaEl] = useState(org.clasificacionFecha || '')
  const res = useMemo(() => resultadosPropios({ matches: getMatches(), partidosNpa: getPartidosNpa(), opponents: getOpponents() }), [tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const liga = res.filter(esLiga)
  const jugados = liga.filter((r) => r.fecha <= hoy && r.gf != null)
  const pendientes = sinResultado(res, hoy)
  const puntos = jugados.reduce((a, r) => a + puntosDe(r), 0)
  const tabla = leerClasificacion(texto)
  const esMia = (f) => [nombreNuestro(), org.clubNombre].some((n) => mismoNombre(f.equipo, n))
  const mi = tabla.find(esMia)
  // Posición con tus resultados: solo si Nexo tiene más puntos que la tabla pegada (partidos jugados después de pegarla).
  const desfase = mi ? puntos - mi.puntos : 0
  const posEstimada = mi && desfase > 0 ? 1 + tabla.filter((f) => !esMia(f) && f.puntos > puntos).length : null
  const miPuntos = posEstimada ? puntos : mi?.puntos
  const proximo = liga.find((r) => r.fecha >= hoy && r.gf == null)
  const ultimo = [...jugados].reverse()[0]
  const rivalProx = proximo ? tabla.find((f) => mismoNombre(f.equipo, proximo.rival)) : null
  const guardarTabla = () => { updateOrganizacion({ clasificacionTexto: texto, clasificacionFecha: hoy }); setPegadaEl(hoy) }

  // Descarga automática: un JSON público que una tarea programada mantiene al día (ver docs/PUBLICAR.md).
  const [url, setUrl] = useState(org.clasificacionUrl ?? urlPorDefecto())
  const [auto, setAuto] = useState({ cargando: false, error: '', actualizado: org.clasificacionActualizada || '' })
  const traer = async (u = url) => {
    if (!u.trim()) return
    setAuto((a) => ({ ...a, cargando: true, error: '' }))
    try {
      const r = await fetch(u.trim(), { cache: 'no-store' })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = leerClasificacionJson(await r.json())
      if (!d) throw new Error('El archivo no trae una tabla válida.')
      updateOrganizacion({ clasificacionUrl: u.trim(), clasificacionTexto: d.texto, clasificacionFecha: hoy, clasificacionActualizada: d.actualizado, clasificacionForma: d.forma, clasificacionEscudos: d.escudos })
      setTexto(d.texto); setPegadaEl(hoy); setAuto({ cargando: false, error: '', actualizado: d.actualizado })
    } catch (e) { setAuto((a) => ({ ...a, cargando: false, error: `No se pudo actualizar (${e.message}). Se mantiene la última tabla.` })) }
  }
  useEffect(() => {
    const ult = Date.parse(org.clasificacionActualizada || '') || 0
    const u = org.clasificacionUrl ?? urlPorDefecto()
    if (u && Date.now() - ult > 3600e3) traer(u) // como mucho una vez por hora
    // Con la pantalla abierta: cada 30 min y al volver a la pestaña (la tarea de la RFEF publica cada 3 h).
    const fresca = () => { const l = Date.parse(getOrganizacion().clasificacionActualizada || '') || 0; const x = getOrganizacion().clasificacionUrl ?? urlPorDefecto(); if (x && Date.now() - l > 1800e3) traer(x) }
    const t = setInterval(fresca, 1800e3)
    const alVolver = () => { if (!document.hidden) fresca() }
    document.addEventListener('visibilitychange', alVolver)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', alVolver) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHeader icon={Trophy} title="Clasificación y jornada" hint="Tus puntos, tu posición y tu próxima jornada se calculan solos con tus resultados. La tabla de los demás equipos se pega de la web de la RFEF." />
      <div className="pc-kpis">
        <div className="pc-kpi"><strong>{puntos}</strong><span>puntos en {jugados.length} partidos de liga con resultado</span></div>
        <div className="pc-kpi"><strong>{mi ? `${mi.pos}º` : '—'}</strong><span>{mi ? `en la tabla pegada (${mi.puntos} pts${pegadaEl ? `, pegada el ${fecha(pegadaEl)}` : ''})` : 'pega la clasificación'}</span></div>
        <div className={`pc-kpi${posEstimada ? ' pc-kpi--ok' : ''}`}><strong>{posEstimada ? `${posEstimada}º` : '—'}</strong><span>{posEstimada ? `con tus resultados (+${desfase} pts desde que pegaste la tabla)` : 'posición estimada: aparece si hay resultados nuevos'}</span></div>
        <div className={`pc-kpi${pendientes.length ? ' pc-kpi--aviso' : ''}`}><strong>{pendientes.length}</strong><span>partidos jugados sin resultado</span></div>
      </div>

      <div className="grid cols-2">
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Jornada</h3>
          {proximo ? (
            <p style={{ margin: '0 0 6px' }}>Próximo: <strong>{proximo.jornada ? `J${proximo.jornada} · ` : ''}{fecha(proximo.fecha)} · {proximo.local ? 'vs' : '@'} {proximo.rival}</strong>
              {rivalProx ? <span className="muted"> · {rivalProx.pos}º con {rivalProx.puntos} pts{mi && Math.abs(rivalProx.pos - mi.pos) <= 2 ? ' · rival directo' : ''}{miPuntos != null ? ` (${rivalProx.puntos - miPuntos >= 0 ? '+' : ''}${rivalProx.puntos - miPuntos} pts sobre ti)` : ''}</span> : null}</p>
          ) : <p className="muted" style={{ margin: '0 0 6px' }}>No hay más partidos de liga en el calendario.</p>}
          {ultimo && <p style={{ margin: 0 }}>Último: {fecha(ultimo.fecha)} · {ultimo.rival} <strong>{ultimo.gf} - {ultimo.gc}</strong> <span className="muted">({ultimo.fuente === 'npa' ? 'informe NPA STATS' : ultimo.fuente === 'manual' ? 'anotado a mano' : 'del texto del resultado'})</span></p>}
          <h3 className="card-title" style={{ marginTop: 14 }}>Sin resultado</h3>
          {pendientes.length === 0 ? <p className="muted" style={{ margin: 0 }}>Todos los partidos jugados tienen resultado.</p> : (
            <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 6, margin: 0 }}>{pendientes.map((r) => <FilaPendiente key={r.id} r={r} onGuardado={() => setTick((t) => t + 1)} />)}</ul>
          )}
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Actualización automática</h3>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Dirección del archivo clasificacion.json" aria-label="Dirección de la clasificación automática" style={{ flex: 1, minWidth: 0 }} />
            <button type="button" className="btn btn-secondary btn-sm" disabled={auto.cargando || !url.trim()} onClick={() => traer()}>{auto.cargando ? 'Actualizando…' : 'Actualizar'}</button>
          </div>
          <p className="muted" style={{ fontSize: 12.5, margin: '0 0 10px' }}>{auto.error || (auto.actualizado ? `Tabla de la RFEF actualizada el ${new Date(auto.actualizado).toLocaleString('es-ES')}.` : 'Este equipo no tiene dirección automática: añade la suya o pega la tabla a mano aquí abajo.')}</p>
          <h3 className="card-title">Pegar la clasificación</h3>
          <textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="En la web de la RFEF: Clasificación → selecciona la tabla → copia y pega aquí." aria-label="Clasificación pegada" style={{ width: '100%', fontFamily: 'inherit' }} />
          <div className="row" style={{ gap: 8, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={guardarTabla}>Guardar tabla</button>
            <span className="muted" style={{ fontSize: 12.5 }}>{tabla.length} equipos leídos</span>
          </div>
        </section>
      </div>

      {tabla.length > 0 && (
        <section className="card">
          <h3 className="card-title">Clasificación</h3>
          <TablaClasificacion tabla={tabla} esMia={esMia} rivales={getOpponents()} escudoPropio={getClubCrestFileId()} proximo={proximo?.rival} forma={org.clasificacionForma} escudos={org.clasificacionEscudos} />
        </section>
      )}
    </div>
  )
}
