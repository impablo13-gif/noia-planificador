import { useMemo, useState } from 'react'
import { Medal, Printer } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import RadarChart from './RadarChart.jsx'
import { getPlayers, getPartidosNpa, getOrganizacion, updatePlayer, updateOrganizacion } from '../db.js'
import { COMPETENCIAS, puestoCompetencias, mediaEvaluacion, listosParaSubir, quintetos } from '../futsalPro.js'
import { repartoTemporada } from '../utilidades.js'
import { toISODate } from '../dateUtils.js'
import { evolucionTrimestral } from '../ayudasEntrenador.js'

// Competencias del puesto: rúbrica sencilla 1-5 cuando quieras (no hay
// calendario obligatorio), evolución y perfil ideal. Y la lista de jugadores
// que más se acercan a dar el salto, para el coordinador.
export default function CompetenciasView() {
  const org = getOrganizacion()
  const hoy = toISODate(new Date())
  const [ver, setVer] = useState(0)
  const players = useMemo(() => getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo), [org.equipo, ver])
  const [selId, setSelId] = useState(players[0]?.id || '')
  const p = players.find((x) => x.id === selId)
  const puesto = p ? puestoCompetencias(p.posicion) : 'Ala'
  const comps = COMPETENCIAS[puesto]
  const evs = p?.competencias || []
  const ultima = evs[evs.length - 1]
  const [notas, setNotas] = useState({})
  const [clip, setClip] = useState({ competencia: '', enlace: '', nota: '' })
  const ideal = org.perfilIdeal?.[puesto] || {}
  const partidos = useMemo(() => getPartidosNpa(), [])
  const listos = useMemo(() => listosParaSubir({ players, reparto: repartoTemporada({ players, partidos }).filas, quintetosRes: quintetos(partidos), evaluaciones: Object.fromEntries(players.map((x) => [x.id, x.competencias || []])), hoy }), [players, partidos, hoy])

  function guardar() {
    if (!Object.keys(notas).length) return
    updatePlayer(p.id, { competencias: [...evs, { fecha: hoy, puesto, notas }] })
    setNotas({})
    setVer((v) => v + 1)
  }
  const valores = comps.map((c) => notas[c] ?? ultima?.notas?.[c] ?? 0)
  const evidencias = p?.evidencias || []
  const trimestres = evolucionTrimestral(evs)
  function anadirClip() {
    if (!clip.enlace.trim() && !clip.nota.trim()) return
    updatePlayer(p.id, { evidencias: [{ id: Date.now().toString(36), fecha: hoy, competencia: clip.competencia || comps[0], enlace: clip.enlace.trim(), nota: clip.nota.trim() }, ...evidencias] })
    setClip({ competencia: clip.competencia, enlace: '', nota: '' })
    setVer((v) => v + 1)
  }

  return (
    <div>
      <PageHeader icon={Medal} title="Competencias del puesto" hint="Una evaluación rápida (1-5) cuando te venga bien; Nexo guarda la evolución. Opcional." />
      <div className="grid cols-2">
        <section className="card" style={{ marginTop: 0 }}>
          <select value={selId} onChange={(e) => { setSelId(e.target.value); setNotas({}) }} style={{ width: 'auto', marginBottom: 10 }} aria-label="Jugador">{players.map((x) => <option key={x.id} value={x.id}>{x.nombre} · {x.posicion}</option>)}</select>
          {p && (
            <>
              <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>Rúbrica de {puesto.toLowerCase()} · {evs.length} evaluación{evs.length === 1 ? '' : 'es'}{ultima ? ` · última ${ultima.fecha} (media ${mediaEvaluacion(ultima)})` : ''}</p>
              {comps.map((c) => (
                <div key={c} className="row" style={{ gap: 6, marginBottom: 4 }}>
                  <span style={{ minWidth: 200, fontSize: 13 }}>{c}</span>
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={`rpe-btn${(notas[c] ?? ultima?.notas?.[c]) === n ? ' is-on' : ''}`} style={{ '--h': `${n * 24}` }} onClick={() => setNotas({ ...notas, [c]: n })}>{n}</button>)}
                  <input type="number" min={1} max={5} value={ideal[c] ?? ''} placeholder="ideal" title="Perfil ideal del puesto (opcional)" onChange={(e) => updateOrganizacionIdeal(puesto, c, e.target.value, setVer)} style={{ width: 54 }} aria-label={`Ideal ${c}`} />
                </div>
              ))}
              <button type="button" className="btn btn-primary btn-sm" onClick={guardar} disabled={!Object.keys(notas).length}>Guardar evaluación de hoy</button>
            </>
          )}
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          {p && (
            <div className="row" style={{ gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center' }}><RadarChart axes={comps.map((c) => ({ key: c, label: c.split(' ')[0] }))} values={Object.fromEntries(comps.map((c, i) => [c, valores[i]]))} max={5} size={220} /><div className="muted" style={{ fontSize: 12 }}>Actual</div></div>
              {Object.keys(ideal).length > 0 && <div style={{ textAlign: 'center' }}><RadarChart axes={comps.map((c) => ({ key: c, label: c.split(' ')[0] }))} values={Object.fromEntries(comps.map((c) => [c, Number(ideal[c]) || 0]))} max={5} size={220} color="var(--success-600)" /><div className="muted" style={{ fontSize: 12 }}>Perfil ideal del puesto</div></div>}
            </div>
          )}
          {evs.length > 1 && (
            <>
              <h4 className="pc-vistazo__h">Evolución (media)</h4>
              <div className="pc-spark">{evs.map((e, i) => <div key={i} className="pc-spark__col" title={`${e.fecha}: ${mediaEvaluacion(e)}`}><span style={{ height: `${(mediaEvaluacion(e) / 5) * 100}%` }} /><small>{e.fecha.slice(5)}</small></div>)}</div>
            </>
          )}
        </section>
      </div>
      {p && (
        <div className="grid cols-2">
          <section className="card">
            <h3 className="card-title">Clips como prueba (opcional)</h3>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>Enlaza 2-3 clips (o una nota con partido y minuto) a cada competencia: sirven en la reunión con el jugador o la familia y salen en su ficha del Portal.</p>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <select value={clip.competencia || comps[0]} onChange={(e) => setClip({ ...clip, competencia: e.target.value })} style={{ width: 'auto' }} aria-label="Competencia">{comps.map((c) => <option key={c}>{c}</option>)}</select>
              <input type="text" value={clip.enlace} onChange={(e) => setClip({ ...clip, enlace: e.target.value })} placeholder="Enlace al clip (opcional)" style={{ flex: 1, minWidth: 160 }} aria-label="Enlace del clip" />
              <input type="text" value={clip.nota} onChange={(e) => setClip({ ...clip, nota: e.target.value })} placeholder="Ej. J5 min 12: repliegue" style={{ flex: 1, minWidth: 140 }} aria-label="Nota del clip" />
              <button type="button" className="btn btn-secondary btn-sm" onClick={anadirClip}>Añadir</button>
            </div>
            {comps.filter((c) => evidencias.some((e) => e.competencia === c)).map((c) => (
              <div key={c} style={{ marginTop: 8 }}><strong style={{ fontSize: 13 }}>{c}</strong>
                <ul className="plain-list">{evidencias.filter((e) => e.competencia === c).map((e) => <li key={e.id}>{e.fecha} · {e.nota}{e.enlace && /^https?:/i.test(e.enlace) ? <> · <a href={e.enlace} target="_blank" rel="noreferrer">ver clip</a></> : e.enlace ? ` · ${e.enlace}` : ''} <button type="button" className="link-btn" onClick={() => { updatePlayer(p.id, { evidencias: evidencias.filter((x) => x.id !== e.id) }); setVer((v) => v + 1) }}>quitar</button></li>)}</ul>
              </div>
            ))}
          </section>
          <section className="card">
            <h3 className="card-title">Evolución por trimestre</h3>
            {trimestres.length ? (
              <table className="eval-table ib-tabla"><thead><tr><th>Competencia</th>{trimestres.map((t) => <th key={t.trimestre}>{t.trimestre.slice(-2)}</th>)}</tr></thead>
                <tbody>{comps.map((c) => <tr key={c}><td>{c}</td>{trimestres.map((t) => <td key={t.trimestre} className="num">{t.notas[c] ?? '—'}</td>)}</tr>)}</tbody></table>
            ) : <p className="muted" style={{ fontSize: 13 }}>Con la primera evaluación aparece aquí la media de cada trimestre (julio-septiembre, octubre-diciembre…).</p>}
          </section>
        </div>
      )}
      <section className="card">
        <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>Cerca de dar el salto</h3><button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}><Printer size={13} /> Informe para el coordinador</button></div>
        <p className="muted" style={{ fontSize: 12.5 }}>Orientativo: combina % de minutos, última evaluación de competencias y +/− en pista. La decisión es tuya y del club.</p>
        <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Puesto</th><th>Edad</th><th>% minutos</th><th>Competencias</th><th>+/− en pista</th></tr></thead>
          <tbody>{listos.slice(0, 10).map((x) => <tr key={x.player.id}><td>{x.player.nombre}</td><td className="num">{x.player.posicion}</td><td className="num">{x.edad ?? '—'}</td><td className="num">{x.pct}%</td><td className="num">{x.nota ?? '—'}</td><td className="num">{x.masMenos > 0 ? '+' : ''}{x.masMenos}</td></tr>)}</tbody>
        </table>
      </section>
    </div>
  )
}

function updateOrganizacionIdeal(puesto, comp, valor, setVer) {
  const pi = { ...(getOrganizacion().perfilIdeal || {}) }
  pi[puesto] = { ...(pi[puesto] || {}), [comp]: valor === '' ? undefined : Number(valor) }
  updateOrganizacion({ perfilIdeal: pi })
  setVer((v) => v + 1)
}
