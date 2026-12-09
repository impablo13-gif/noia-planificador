import { useMemo, useState } from 'react'
import { FileDown, Film, Target } from 'lucide-react'
import { getPartidosNpa, getAnalisisAtalaya, getPlaybookJugadas, getPlayers } from '../db.js'
import { tiemposVideo, mapaZonas, golesConContexto, nombreZona, zonaGruesa } from '../futsalPro.js'
import { construirTabla } from '../informesEngine.js'
import { docxInformePartido } from '../hojas.js'
import { MIME_DOCX } from '../docxWriter.js'
import { tieneFuncion } from '../ediciones.js'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

// Herramientas del analista en el post-partido (todas opcionales): informe
// de una página en Word, minuto de cada gol/ocasión en el vídeo de Atalaya y
// contadores de ABP por jugada.
export default function PostPartidoAnalista({ match, rival, org, onCambio }) {
  const real = useMemo(() => getPartidosNpa().find((m) => m.date === match.date), [match.date])
  const analisis = useMemo(() => getAnalisisAtalaya().find((a) => a.partidoId && real && a.partidoId === real.id && a.inicios), [real])
  const [verVideo, setVerVideo] = useState(false)
  const [verAbp, setVerAbp] = useState(false)
  const jugadas = getPlaybookJugadas()
  const abpIds = [...new Set([...(match.plan?.abp || []), ...Object.keys(match.abpUso || {})])]

  function informe() {
    const players = getPlayers()
    const t = construirTabla({ partidos: [real], analisis: [], players }, { metricas: ['minutos', 'goals', 'assists', 'tiros', 'recoveries', 'turnovers', 'masMenos'], agrupar: 'jugador' })
    const goles = golesConContexto(real).map((e) => `${e.type === 'for' ? 'A favor' : 'En contra'} · ${e.half}ª parte, min ${e.minuto ?? '?'}${e.phase ? ` · ${e.phase}` : ''}${e.authorName ? ` · ${e.authorName}` : ''}${e.zone ? ` · ${nombreZona(zonaGruesa(e.zone))}` : ''}`)
    const z = mapaZonas([real], { accion: 'finalizaciones' })
    const tiros = (real.players || []).reduce((a, p) => a + (p.shotsOn || 0) + (p.shotsOff || 0) + (p.shotsPost || 0), 0)
    const bytes = docxInformePartido({
      rival: rival?.name || real.rivalName, fecha: real.date, marcador: `${real.teamGoals}-${real.rivalScore}`, competicion: real.competition || match.competition,
      kpis: [['Ocasiones', real.occFor || tiros], ['Ocasiones rival', real.occAgainst ?? '—'], ['Recuperaciones', (real.players || []).reduce((a, p) => a + (p.recoveries || 0), 0)], ['Pérdidas', (real.players || []).reduce((a, p) => a + (p.turnovers || 0), 0)], ['Faltas', Object.values(real.teamFouls || {}).reduce((a, b) => a + b, 0)]],
      goles, zonas: z.cuenta,
      jugadores: t.filas.filter((f) => f.minutos > 0).sort((a, b) => b.minutos - a.minutos).map((f) => [f.label, f.minutos, f.valores.goals ?? 0, f.valores.assists ?? 0, f.valores.tiros ?? 0, f.valores.recoveries ?? 0, f.valores.turnovers ?? 0, f.valores.masMenos ?? 0]),
      claves: [...(match.debrief?.bien || []).filter(Boolean).map((x) => `Bien: ${x}`), ...(match.debrief?.mejorar || []).filter(Boolean).map((x) => `A mejorar: ${x}`)],
      notas: match.debrief?.foco ? `Foco de la semana: ${match.debrief.foco}` : '',
    }, { equipo: org.equipoCorto || org.equipo })
    const url = URL.createObjectURL(new Blob([bytes], { type: MIME_DOCX }))
    const a = document.createElement('a')
    a.href = url
    a.download = `Informe ${real.date} - ${rival?.name || real.rivalName}.docx`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  const usar = (id, k, d) => {
    const u = { ...(match.abpUso || {}) }
    u[id] = { lanzadas: 0, remates: 0, goles: 0, ...(u[id] || {}) }
    u[id][k] = Math.max(0, (u[id][k] || 0) + d)
    onCambio({ abpUso: u })
  }

  return (
    <div className="post-analista">
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {real && <button type="button" className="btn btn-secondary btn-sm" onClick={informe}><FileDown size={13} /> Informe de partido (Word, 1 página)</button>}
        {real && analisis && tieneFuncion('atalaya') && <button type="button" className={`btn btn-sm ${verVideo ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setVerVideo((v) => !v)}><Film size={13} /> Acciones en el vídeo</button>}
        <button type="button" className={`btn btn-sm ${verAbp ? 'btn-secondary' : 'btn-ghost'}`} onClick={() => setVerAbp((v) => !v)}><Target size={13} /> ABP por jugada</button>
      </div>
      {!real && <p className="muted" style={{ fontSize: 12 }}>Importa este partido desde Quinteto para el informe y el vídeo.</p>}
      {real && !analisis && <p className="muted" style={{ fontSize: 12 }}>Si vinculas el análisis de Atalaya a este partido (Informes → Constructor → Vídeo) y tiene marcados los inicios de parte, verás el minuto de vídeo de cada gol y ocasión.</p>}
      {verVideo && analisis && (
        <ul className="sheet-list post-video">
          {tiemposVideo(real, analisis.inicios).map((x, i) => <li key={i}><strong>{mmss(x.video)}</strong> · {x.tipo}{x.detalle ? <span className="muted"> · {x.detalle}</span> : null}</li>)}
        </ul>
      )}
      {verAbp && (
        <div className="post-abp">
          {abpIds.length === 0 ? <p className="muted" style={{ fontSize: 12.5 }}>Elige las ABP del partido en «Hoja de partido → plan de partido» o añade una aquí.</p> : abpIds.map((id) => {
            const j = jugadas.find((x) => x.id === id)
            const u = match.abpUso?.[id] || {}
            return (
              <div key={id} className="post-abp__fila">
                <strong>{j?.nombre || 'Jugada'}</strong>
                {[['lanzadas', 'Lanzadas'], ['remates', 'Rematadas'], ['goles', 'Gol']].map(([k, l]) => (
                  <span key={k} className="post-abp__cont"><small>{l}</small><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => usar(id, k, -1)}>−</button><b>{u[k] || 0}</b><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => usar(id, k, 1)}>+</button></span>
                ))}
              </div>
            )
          })}
          <select value="" onChange={(e) => e.target.value && usar(e.target.value, 'lanzadas', 0)} style={{ width: 'auto' }} aria-label="Añadir jugada"><option value="">+ Añadir jugada del Playbook</option>{jugadas.filter((j) => !abpIds.includes(j.id)).map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}</select>
        </div>
      )}
    </div>
  )
}
