import { useMemo, useState } from 'react'
import { Activity, Users, Timer, Target, Map as MapIcon, Swords, Hand } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { getPartidosNpa, getPlayers, getOrganizacion } from '../db.js'
import {
  quintetos, sugerenciasQuintetos, turnos, sugerenciasTurnos, superioridades, FASES_SUP, faltas, mapaZonas, ACCIONES_ZONA, ZONAS_GRUESAS, nombreZona,
  patronesGol, patronesOcasiones, sugerenciasPatrones, TRAMOS5,
} from '../futsalPro.js'

const VISTAS = [['patrones', 'Patrones de gol y ocasiones', Target], ['zonas', 'Mapa de zonas', MapIcon], ['quintetos', 'Quintetos', Users], ['turnos', 'Turnos en pista', Timer], ['sup', 'Superioridades', Swords], ['faltas', 'Faltas', Hand]]
const mmss = (s) => (s == null ? '—' : `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`)

function Barras({ datos, color = 'var(--accent-500)' }) {
  const max = Math.max(1, ...datos.map((d) => d.n))
  return datos.map((d) => (
    <div key={d.l} className="ib-bar"><span className="ib-bar__label">{d.l}</span><span className="ib-bar__track"><span style={{ width: `${(d.n / max) * 100}%`, background: color }} /></span><strong>{d.n}</strong></div>
  ))
}

function Tramos({ tramos, color }) {
  const max = Math.max(1, ...tramos[1], ...tramos[2])
  return (
    <div className="aj-tramos">
      {[1, 2].map((h) => (
        <div key={h}>
          <span className="muted" style={{ fontSize: 11.5 }}>{h}ª parte</span>
          <div className="aj-tramos__fila">{tramos[h].map((n, i) => <div key={i} className="aj-tramo" title={`${TRAMOS5[i]}: ${n}`}><span style={{ height: `${(n / max) * 100}%`, background: color }} /><small>{TRAMOS5[i]}</small><b>{n}</b></div>)}</div>
        </div>
      ))}
    </div>
  )
}

export function MapaPista({ cuenta, max, etiqueta = (n) => n }) {
  return (
    <div className="aj-pista" aria-label="Mapa de la pista: arriba la portería rival">
      {ZONAS_GRUESAS.map((z) => {
        const n = cuenta[z] || 0
        return <div key={z} className="aj-zona" style={{ background: `color-mix(in srgb, var(--accent-500) ${Math.round((n / max) * 85)}%, var(--surface))`, color: n / max > 0.55 ? '#fff' : 'var(--ink-900)' }} title={nombreZona(z)}><strong>{etiqueta(n, z)}</strong><small>{nombreZona(z)}</small></div>
      })}
      <span className="aj-pista__rival">Portería rival ↑</span>
    </div>
  )
}

// Análisis de juego con los datos de Quinteto: dónde y cuándo se generan y se
// conceden los goles y las ocasiones, qué quintetos funcionan, cuánto duran
// los turnos, cómo van las superioridades y las faltas. Solo lectura.
export default function AnalisisJuegoView() {
  const org = getOrganizacion()
  const todos = useMemo(() => getPartidosNpa().sort((a, b) => (a.date < b.date ? -1 : 1)), [])
  const players = useMemo(() => getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo), [org.equipo])
  const [vista, setVista] = useState('patrones')
  const [rango, setRango] = useState('todos')
  const [accion, setAccion] = useState('finalizaciones')
  const [jugador, setJugador] = useState('')
  const partidos = rango === 'todos' ? todos : todos.slice(-Number(rango))
  const conRot = partidos.filter((m) => (m.rotations || []).length).length
  const conZona = partidos.filter((m) => (m.zonedEvents || []).length).length
  const d = useMemo(() => ({
    g: patronesGol(partidos), o: patronesOcasiones(partidos, players), q: quintetos(partidos), t: turnos(partidos, players), s: superioridades(partidos), f: faltas(partidos, players),
  }), [partidos, players])
  const mz = mapaZonas(partidos, { accion, jugador })
  const sug = [...sugerenciasPatrones(d.g, d.o), ...sugerenciasQuintetos(d.q), ...sugerenciasTurnos(d.t)]

  return (
    <div>
      <PageHeader icon={Activity} title="Análisis de juego" hint={`${partidos.length} partidos de Quinteto · ${conRot} con rotaciones · ${conZona} con zonas. Vuelve a importar los partidos antiguos para tener zonas y faltas con minuto.`}>
        <select value={rango} onChange={(e) => setRango(e.target.value)} style={{ width: 'auto' }} aria-label="Partidos">
          <option value="todos">Toda la temporada</option><option value="5">Últimos 5</option><option value="10">Últimos 10</option>
        </select>
      </PageHeader>
      <SugerenciasPanel modulo="analisisJuego" titulo="Lo que dicen los datos" items={sug} />
      <div className="segmented" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {VISTAS.map(([id, l, I]) => <button key={id} type="button" className={vista === id ? 'is-active' : ''} onClick={() => setVista(id)}><I size={13} /> {l}</button>)}
      </div>

      {partidos.length === 0 && <p className="ops-empty">Importa partidos de Quinteto (Estadísticas) para ver el análisis.</p>}

      {partidos.length > 0 && vista === 'patrones' && (
        <div className="grid cols-2">
          {[['favor', 'Goles a favor', 'var(--success-600)'], ['contra', 'Goles en contra', 'var(--danger-600)']].map(([k, titulo, color]) => (
            <section key={k} className="card" style={{ marginTop: 0 }}>
              <h3 className="card-title">{titulo} ({d.g[k].total})</h3>
              <h4 className="pc-vistazo__h">Por fase</h4>
              <Barras color={color} datos={Object.entries(d.g[k].fases).sort((a, b) => b[1] - a[1]).map(([l, n]) => ({ l, n }))} />
              <h4 className="pc-vistazo__h">Por tramo de 5'</h4>
              <Tramos tramos={d.g[k].tramos} color={color} />
              <h4 className="pc-vistazo__h">Con el marcador</h4>
              <p style={{ fontSize: 13, margin: 0 }}>Ganando {d.g[k].estados.ganando} · empate {d.g[k].estados.empate} · perdiendo {d.g[k].estados.perdiendo}</p>
              <h4 className="pc-vistazo__h">En pista cuando {k === 'favor' ? 'marcamos' : 'encajamos'}</h4>
              <p style={{ fontSize: 13, margin: 0 }}>{Object.entries(d.g[k].enPista).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => `${n} ${c}`).join(' · ') || '—'}</p>
            </section>
          ))}
          <section className="card" style={{ marginTop: 0 }}>
            <h3 className="card-title">Ocasiones a favor</h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>{d.o.conZona} ocasiones con zona{d.o.favorTotales ? ` · ${d.o.favorTotales} contadas en total` : ''}.</p>
            <MapaPista cuenta={Object.fromEntries(Object.entries(d.o.porZona).map(([z, v]) => [z, v.ocasiones]))} max={Math.max(1, ...Object.values(d.o.porZona).map((v) => v.ocasiones))} etiqueta={(n, z) => (n ? `${n} · ${d.o.porZona[z]?.conversion ?? 0}%` : '')} />
            <p className="muted" style={{ fontSize: 12 }}>Número de ocasiones · % convertido en gol desde esa zona.</p>
            <h4 className="pc-vistazo__h">Por tramo de 5'</h4>
            <Tramos tramos={d.o.tramos} color="var(--accent-500)" />
          </section>
          <section className="card" style={{ marginTop: 0 }}>
            <h3 className="card-title">Ocasiones por jugador</h3>
            <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Ocasiones</th><th>A puerta</th><th>Goles</th><th>% conversión</th><th>Por 40'</th></tr></thead>
              <tbody>{d.o.jugadores.map((x) => <tr key={x.player.id}><td>{x.player.nombre}</td><td className="num">{x.ocasiones}</td><td className="num">{x.aPuerta}</td><td className="num">{x.goles}</td><td className="num">{x.conversion ?? '—'}%</td><td className="num">{x.por40 ?? '—'}</td></tr>)}</tbody>
            </table>
            <p className="muted" style={{ fontSize: 12 }}>Ocasiones en contra (contadas en Quinteto): {d.o.contra.ocasiones}{d.o.contra.ocasiones ? ` · el rival convirtió el ${Math.round((d.o.contra.goles / d.o.contra.ocasiones) * 100)}%` : ''}.</p>
          </section>
        </div>
      )}

      {partidos.length > 0 && vista === 'zonas' && (
        <section className="card">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <select value={accion} onChange={(e) => setAccion(e.target.value)} style={{ width: 'auto' }} aria-label="Acción">{ACCIONES_ZONA.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
            <select value={jugador} onChange={(e) => setJugador(e.target.value)} style={{ width: 'auto' }} aria-label="Jugador"><option value="">Todo el equipo</option>{players.map((p) => <option key={p.id} value={p.nombre}>{p.nombre}</option>)}</select>
            <span className="muted" style={{ fontSize: 12.5 }}>{mz.total} acciones con zona</span>
          </div>
          {mz.total === 0 ? <p className="ops-empty">Sin acciones con zona: en Quinteto se registran al anotar tiros, pérdidas, recuperaciones y faltas en directo. Reimporta los partidos.</p> : <MapaPista cuenta={mz.cuenta} max={mz.max} etiqueta={(n) => n || ''} />}
        </section>
      )}

      {partidos.length > 0 && vista === 'quintetos' && (
        <section className="card">
          {d.q.length === 0 ? <p className="ops-empty">Hacen falta las rotaciones de Quinteto (cambios registrados en directo).</p> : (
            <table className="eval-table ib-tabla"><thead><tr><th>Quinteto</th><th>Min juntos</th><th>GF</th><th>GC</th><th>+/−</th><th>+/− por 40'</th><th>Partidos</th></tr></thead>
              <tbody>{d.q.slice(0, 25).map((x) => <tr key={x.jugadores.join()}><td style={{ textAlign: 'left' }}>{x.jugadores.join(', ')}</td><td className="num">{x.minutos}</td><td className="num">{x.gf}</td><td className="num">{x.gc}</td><td className="num"><span className={x.masMenos > 0 ? 'pos' : x.masMenos < 0 ? 'neg' : ''}>{x.masMenos > 0 ? '+' : ''}{x.masMenos}</span></td><td className="num">{x.por40}</td><td className="num">{x.partidos}</td></tr>)}</tbody>
            </table>
          )}
          <p className="muted" style={{ fontSize: 12 }}>Grupos de 5 en pista (portero incluido) con al menos 2 minutos juntos. Con pocos minutos, el +/− es orientativo.</p>
        </section>
      )}

      {partidos.length > 0 && vista === 'turnos' && (
        <section className="card">
          {d.t.length === 0 ? <p className="ops-empty">Hacen falta las rotaciones de Quinteto.</p> : (
            <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Turnos</th><th>Turno medio</th><th>Más largo</th>{d.t[0].porTramo.map((t) => <th key={t.id}>GC/40' en {t.label}</th>)}<th>Mejor duración</th></tr></thead>
              <tbody>{d.t.map((x) => <tr key={x.player.id}><td>{x.player.nombre}</td><td className="num">{x.turnos}</td><td className="num">{mmss(x.mediaSeg)}</td><td className="num">{mmss(x.maxSeg)}</td>{x.porTramo.map((t) => <td key={t.id} className="num">{t.minutos >= 5 ? t.gcPor40 : '—'} <span className="muted">({t.minutos}')</span></td>)}<td className="num">{x.ideal?.label || '—'}</td></tr>)}</tbody>
            </table>
          )}
          <p className="muted" style={{ fontSize: 12 }}>Goles encajados por 40' según la duración del turno. Se calcula con los turnos de cada jugador; con pocos minutos en un tramo, no es fiable.</p>
        </section>
      )}

      {partidos.length > 0 && vista === 'sup' && (
        <section className="card">
          <div className="sup-grid">
            {FASES_SUP.map((f) => {
              const x = d.s.fases[f]
              return (
                <div key={f} className="sup-card">
                  <strong>{f}</strong>
                  <span><span className="pos">{x.favor}</span> a favor · <span className="neg">{x.contra}</span> en contra</span>
                  <small className="muted">Ganando {x.porEstado.ganando.f}-{x.porEstado.ganando.c} · empate {x.porEstado.empate.f}-{x.porEstado.empate.c} · perdiendo {x.porEstado.perdiendo.f}-{x.porEstado.perdiendo.c}</small>
                  <small className="muted">Últimos 5': {x.finales.f}-{x.finales.c}</small>
                </div>
              )
            })}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>Según la fase anotada en cada gol de Quinteto{d.s.sinFase ? ` (${d.s.sinFase} goles sin fase)` : ''}. Marcador = cómo iba el partido justo antes del gol.</p>
        </section>
      )}

      {partidos.length > 0 && vista === 'faltas' && (
        <section className="card">
          <p style={{ marginTop: 0 }}>Minuto medio en que llegáis a la 5ª falta: <strong>1ª parte {d.f.minutoQuinta1 ?? '—'}'</strong> · <strong>2ª parte {d.f.minutoQuinta2 ?? '—'}'</strong> <span className="muted" style={{ fontSize: 12 }}>({d.f.quintas.length} veces en {d.f.partidosConDetalle} partidos con faltas con minuto)</span></p>
          <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Faltas</th><th>Por 40'</th><th>Minutos</th></tr></thead>
            <tbody>{d.f.porJugador.map((x) => <tr key={x.player.id}><td>{x.player.nombre}</td><td className="num">{x.faltas}</td><td className="num">{x.por40}</td><td className="num">{x.minutos}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </div>
  )
}
