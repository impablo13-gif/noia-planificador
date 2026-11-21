import { useMemo, useState } from 'react'
import { BookOpenCheck, Printer, Copy, Check } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { PreguntarAqui } from './IaComponents.jsx'
import { getPartidosNpa, getSesiones, getAsistencia, getInjuries, getMovimientosManuales, getPlayers, getOrganizacion, inicioTemporada } from '../db.js'
import { listaMovimientos } from '../movimientos.js'
import { memoriaTemporada, memoriaATexto } from '../analisisEquipo.js'

// Memoria de temporada o de fase, montada sola con lo que ya hay en la app.
// Lo único opcional es escribir unas conclusiones.
export default function MemoriaView() {
  const org = getOrganizacion()
  const partidos = useMemo(() => getPartidosNpa(), [])
  const fechas = partidos.map((p) => p.date).sort()
  const [desde, setDesde] = useState(inicioTemporada() || fechas[0] || '')
  const [hasta, setHasta] = useState('')
  const [notas, setNotas] = useState('')
  const [tipo, setTipo] = useState('temporada')
  const [copiado, setCopiado] = useState(false)
  const m = useMemo(() => {
    const asistencia = getAsistencia()
    return memoriaTemporada({
      partidos, sesiones: getSesiones(), asistencia, injuries: getInjuries(), players: getPlayers(),
      movs: listaMovimientos({ asistencia, manuales: getMovimientosManuales(), matches: partidos }), desde, hasta,
    })
  }, [partidos, desde, hasta])
  const titulo = tipo === 'mensual' ? `Informe mensual · ${new Date(`${desde}T12:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}` : `Memoria ${org.temporada ? `temporada ${org.temporada}` : ''}`.trim()
  const texto = memoriaATexto(m, { equipo: [org.clubNombre, org.equipo].filter(Boolean).join(' · '), titulo })
  const maxT = Math.max(1, ...m.tramos.map((t) => Math.max(t.gf, t.gc)))
  const maxC = Math.max(1, ...m.contenidos.map((c) => c.min))
  const fases = Object.entries(m.fases).sort((a, b) => b[1].favor + b[1].contra - a[1].favor - a[1].contra)

  return (
    <div>
      <PageHeader icon={BookOpenCheck} title="Memoria de temporada" hint="Se monta sola con partidos, sesiones, asistencia, lesiones y movimientos. Elige el periodo y, si quieres, añade conclusiones.">
        <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(`${texto}${notas ? `\n\nConclusiones:\n${notas}` : ''}`).catch(() => {}); setCopiado(true); setTimeout(() => setCopiado(false), 1500) }}>{copiado ? <Check size={14} /> : <Copy size={14} />} Copiar texto</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
      </PageHeader>
      <div className="row no-print" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div className="segmented">
          <button type="button" onClick={() => { const d = new Date(); setDesde(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 1)).toISOString().slice(0, 10)); setHasta(''); setTipo('mensual') }}>Este mes</button>
          <button type="button" onClick={() => { const d = new Date(); setDesde(new Date(Date.UTC(d.getFullYear(), d.getMonth() - 1, 1)).toISOString().slice(0, 10)); setHasta(new Date(Date.UTC(d.getFullYear(), d.getMonth(), 0)).toISOString().slice(0, 10)); setTipo('mensual') }}>Mes anterior</button>
          <button type="button" onClick={() => { setDesde(inicioTemporada()); setHasta(''); setTipo('temporada') }}>Temporada</button>
        </div>
        <label className="range-label">Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="range-label">Hasta <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
      </div>

      <div className="card informe">
        <h2 style={{ margin: '0 0 4px' }}>{titulo}</h2>
        <p className="muted" style={{ margin: '0 0 14px' }}>{[org.clubNombre, org.equipo].filter(Boolean).join(' · ')} · {m.desde || '—'} a {m.hasta || 'hoy'}</p>
        <div className="pc-kpis">
          <div className="pc-kpi"><strong>{m.rec.pj}</strong><span>partidos</span></div>
          <div className="pc-kpi pc-kpi--ok"><strong>{m.rec.g}-{m.rec.e}-{m.rec.p}</strong><span>G-E-P</span></div>
          <div className="pc-kpi"><strong>{m.rec.gf}-{m.rec.gc}</strong><span>goles</span></div>
          <div className="pc-kpi"><strong>{m.sesiones}</strong><span>entrenos ({Math.round(m.minutosEntreno / 60)} h)</span></div>
          <div className="pc-kpi"><strong>{m.asistenciaPct != null ? `${m.asistenciaPct}%` : '—'}</strong><span>asistencia</span></div>
        </div>

        <div className="grid cols-2" style={{ marginTop: 14 }}>
          <section>
            <h4 className="pc-vistazo__h">Goles por tramo (10')</h4>
            {m.tramos.length === 0 ? <p className="muted">Sin minutos de gol.</p> : m.tramos.map((t) => (
              <div key={t.label} className="mem-tramo">
                <span>{t.label}</span>
                <span className="mem-tramo__barras"><span className="mem-gf" style={{ width: `${(t.gf / maxT) * 50}%` }} /><span className="mem-gc" style={{ width: `${(t.gc / maxT) * 50}%` }} /></span>
                <span className="muted">{t.gf}-{t.gc}</span>
              </div>
            ))}
          </section>
          <section>
            <h4 className="pc-vistazo__h">Goles por fase (favor-contra)</h4>
            {fases.length === 0 ? <p className="muted">Sin fases anotadas.</p> : fases.map(([k, v]) => (
              <div key={k} className="row spread" style={{ fontSize: 13, padding: '2px 0' }}><span>{k}</span><span><span className="pos">{v.favor}</span> - <span className="neg">{v.contra}</span></span></div>
            ))}
          </section>
          <section>
            <h4 className="pc-vistazo__h">Destacados</h4>
            {[['minutos', 'Más minutos'], ['goles', 'Goles'], ['asistencias', 'Asistencias'], ['masMenos', 'Mejor +/−']].map(([k, l]) => (
              <p key={k} style={{ margin: '3px 0', fontSize: 13 }}><strong>{l}:</strong> {m.lideres[k].length ? m.lideres[k].map((x) => `${x.nombre} (${x.valor})`).join(', ') : '—'}</p>
            ))}
            <p style={{ margin: '3px 0', fontSize: 13 }}><strong>Lesiones:</strong> {m.lesiones} · <strong>Movimientos con otros equipos:</strong> {m.movimientos}</p>
          </section>
          <section>
            <h4 className="pc-vistazo__h">Contenidos entrenados</h4>
            {m.contenidos.length === 0 ? <p className="muted">Sin sesiones registradas.</p> : m.contenidos.map((c) => (
              <div key={c.id} className="ib-bar"><span className="ib-bar__label">{c.label}</span><span className="ib-bar__track"><span style={{ width: `${(c.min / maxC) * 100}%` }} /></span><strong>{Math.round(c.min / 60)} h</strong></div>
            ))}
          </section>
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label className="field__label">Conclusiones (opcional)</label>
          <textarea rows={4} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Lo que destacarías de este periodo" />
        </div>
        <div className="no-print"><PreguntarAqui etiqueta="Redactar memoria" etiquetaGuardar="Usar como conclusiones" onGuardarRespuesta={setNotas} prompt={`Redacta una memoria breve y profesional de este periodo de un equipo de fútbol sala, con logros, puntos de mejora y 3 prioridades para la siguiente fase. Usa solo estos datos y marca como [Hipótesis] lo que no se pueda afirmar.\n\n${texto}`} /></div>
      </div>
    </div>
  )
}
