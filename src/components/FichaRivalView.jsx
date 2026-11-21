import { useMemo, useState } from 'react'
import { ShieldHalf, Printer, FileDown } from 'lucide-react'
import { PreguntarAqui } from './IaComponents.jsx'
import { docxScouting } from '../hojas.js'
import { MIME_DOCX } from '../docxWriter.js'
import PageHeader from './PageHeader.jsx'
import { getOpponents, getPartidosNpa, getMatches, updateOpponent, getOrganizacion } from '../db.js'
import { fichaRival } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'

const SCOUT = [['sistemaJuego', 'Sistema'], ['jugadoresClave', 'Jugadores clave'], ['puntosFuertes', 'Puntos fuertes'], ['puntosDebiles', 'Puntos débiles'], ['abp', 'ABP']]

// Ficha del rival que se completa sola: precedentes de Quinteto (resultado,
// fases y tramos de gol) + lo que tengas anotado en su scouting.
export default function FichaRivalView({ onNavigate }) {
  const [rivales, setRivales] = useState(() => getOpponents())
  const hoy = toISODate(new Date())
  const prox = getMatches().filter((m) => m.date >= hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
  const [id, setId] = useState(prox?.opponentId || rivales[0]?.id || '')
  const rival = rivales.find((r) => r.id === id)
  const f = useMemo(() => (rival ? fichaRival(rival, getPartidosNpa()) : null), [rival])
  const pro = rival?.scoutingPro || {}
  const setPro = (k, v) => { updateOpponent(rival.id, { scoutingPro: { ...pro, [k]: v } }); setRivales(getOpponents()) }
  const CAMPOS_PRO = [['sistema', 'Sistema habitual'], ['jugadoresClave', 'Jugadores clave'], ['salidaPresion', 'Salida de presión'], ['ataque', 'Ataque posicional'], ['transiciones', 'Transiciones'], ['defensa', 'Defensa'], ['abpFavor', 'ABP a favor (suyas)'], ['abpContra', 'ABP en contra (cómo defienden)'], ['portero', 'Portero / portero-jugador'], ['conclusiones', 'Conclusiones para el plan']]
  function word() {
    const org = getOrganizacion()
    const sc = rival.scouting || {}
    const info = {
      rival: rival.name, fecha: prox?.opponentId === rival.id ? prox.date : '',
      sistema: pro.sistema || sc.sistemaJuego, jugadoresClave: pro.jugadoresClave || sc.jugadoresClave, abpFavor: pro.abpFavor || sc.abp,
      ...Object.fromEntries(CAMPOS_PRO.filter(([k]) => !['sistema', 'jugadoresClave', 'abpFavor'].includes(k)).map(([k]) => [k, pro[k] || ''])),
      precedentes: f.partidos.slice(0, 5).map((m) => `${m.date}: ${m.teamGoals}-${m.rivalScore}`),
      fases: Object.entries(f.fases).map(([k, v]) => `Goles ${k}: ${v.favor}-${v.contra}`),
    }
    const url = URL.createObjectURL(new Blob([docxScouting(info, { club: org.clubNombre, equipo: org.equipo })], { type: MIME_DOCX }))
    const a = document.createElement('a')
    a.href = url
    a.download = `Scouting - ${rival.name}.docx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const fases = f ? Object.entries(f.fases).sort((a, b) => b[1].favor + b[1].contra - a[1].favor - a[1].contra) : []
  return (
    <div>
      <PageHeader icon={ShieldHalf} title="Ficha automática del rival" hint="Se llena sola con vuestros partidos contra él (Quinteto) y su scouting. Solo añade lo que hayas visto.">
        <select value={id} onChange={(e) => setId(e.target.value)} style={{ width: 'auto' }} aria-label="Rival">{rivales.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
        {rival && <button type="button" className="btn btn-primary btn-sm" onClick={word}><FileDown size={14} /> Informe de scouting (Word)</button>}
      </PageHeader>
      {!rival ? <p className="ops-empty">Añade rivales en la sección Rivales.</p> : (
        <section className="card informe">
          <h2 style={{ margin: '0 0 8px' }}>{rival.name}</h2>
          <div className="grid cols-2">
            <div>
              <h4 className="pc-vistazo__h">Precedentes</h4>
              {f.partidos.length === 0 ? <p className="muted">Sin partidos importados contra este rival.</p> : (
                <>
                  <p style={{ margin: '0 0 6px' }}><strong>{f.balance.g}G {f.balance.e}E {f.balance.p}P</strong> · goles {f.balance.gf}-{f.balance.gc}</p>
                  <ul className="sheet-list">{f.partidos.slice(0, 5).map((m) => <li key={m.id || m.date}>{m.date}: {m.teamGoals}-{m.rivalScore}</li>)}</ul>
                  <p style={{ fontSize: 13 }}>Primeros 5' de cada parte: <span className="pos">{f.tramos.primeros5.f}</span>-<span className="neg">{f.tramos.primeros5.c}</span> · últimos 5': <span className="pos">{f.tramos.ultimos5.f}</span>-<span className="neg">{f.tramos.ultimos5.c}</span></p>
                </>
              )}
              {fases.length > 0 && (<><h4 className="pc-vistazo__h">Goles por fase (favor-contra)</h4>{fases.map(([k, v]) => <div key={k} className="row spread" style={{ fontSize: 13 }}><span>{k}</span><span><span className="pos">{v.favor}</span> - <span className="neg">{v.contra}</span></span></div>)}</>)}
            </div>
            <div>
              <h4 className="pc-vistazo__h">Scouting</h4>
              {SCOUT.map(([k, l]) => rival.scouting?.[k]?.trim() && <p key={k} style={{ margin: '4px 0', fontSize: 13 }}><strong>{l}:</strong> {rival.scouting[k]}</p>)}
              {!SCOUT.some(([k]) => rival.scouting?.[k]?.trim()) && <p className="muted">Sin scouting anotado. {onNavigate && <button type="button" className="link-btn" onClick={() => onNavigate('rivales')}>Añadir en Rivales</button>}</p>}
            </div>
          </div>
          <details className="plan-partido no-print" open={Object.keys(pro).length > 0}>
            <summary className="link-btn">Informe de scouting completo (opcional): lo que hayas visto, por fases</summary>
            <div className="grid cols-2" style={{ marginTop: 8 }}>
              {CAMPOS_PRO.map(([k, l]) => (
                <div key={`${rival.id}-${k}-${(pro[k] || "").length}`} className="field"><label className="field__label">{l}</label><textarea rows={2} defaultValue={pro[k] || ''} onBlur={(e) => e.target.value !== (pro[k] || '') && setPro(k, e.target.value)} placeholder="Una idea por línea" /></div>
              ))}
            </div>
            <PreguntarAqui etiqueta="Proponer conclusiones" etiquetaGuardar="Usar como conclusiones" onGuardarRespuesta={(t) => setPro('conclusiones', t)} prompt={`Soy entrenador de fútbol sala. Con este scouting del rival ${rival.name}, propón 4 conclusiones concretas para nuestro plan de partido (qué explotar, qué neutralizar). No inventes datos.\n\n${CAMPOS_PRO.map(([k, l]) => `${l}: ${pro[k] || rival.scouting?.[k] || '—'}`).join('\n')}\nPrecedentes: ${f.partidos.slice(0, 3).map((m) => `${m.teamGoals}-${m.rivalScore}`).join(', ') || '—'}`} />
          </details>
        </section>
      )}
    </div>
  )
}
