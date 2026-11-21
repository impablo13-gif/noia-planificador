import { useMemo, useState } from 'react'
import { BookHeart, Copy, Check, Trash2, Mic, Printer } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { DictadoBoton, PreguntarAqui } from './IaComponents.jsx'
import { getDiario, saveEntradaDiario, removeEntradaDiario, getOrganizacion } from '../db.js'
import { promptDiario, promptResumenDiario, diarioPorTemas, temasDiario } from '../staffVirtual.js'
import { AREAS_AUTOEVAL, promptAutoevaluacion } from '../utilidades.js'
import { memoriaTemporada, memoriaATexto } from '../analisisEquipo.js'
import { getPartidosNpa, getSesiones, getAsistencia, getInjuries, getPlayers } from '../db.js'
import { getIaConfig, iaActiva } from '../ia.js'
import { toISODate } from '../dateUtils.js'

const TIPOS = ['Sesión', 'Partido', 'Charla / grupo', 'Formación', 'Otro']

// Diario del entrenador: dictas un minuto tras la sesión o el partido y la IA
// lo convierte en una página ordenada (qué pasó, qué aprendí, qué cambiaría).
// Sin IA activa, se copia el texto preparado para pegarlo en cualquier chat.
export default function DiarioView() {
  const org = getOrganizacion()
  const ia = iaActiva(getIaConfig())
  const [entradas, setEntradas] = useState(getDiario)
  const [nueva, setNueva] = useState({ fecha: toISODate(new Date()), tipo: 'Sesión', dictado: '' })
  const [abierta, setAbierta] = useState(null)
  const [vista, setVista] = useState('entradas')
  const [copiado, setCopiado] = useState(false)
  const porTemas = useMemo(() => diarioPorTemas(entradas), [entradas])
  const copiar = async (t) => { await navigator.clipboard.writeText(t).catch(() => {}); setCopiado(true); setTimeout(() => setCopiado(false), 1500) }

  function crear() {
    if (!nueva.dictado.trim()) return
    const lista = saveEntradaDiario({ ...nueva, dictado: nueva.dictado.trim(), pagina: '', temas: temasDiario(nueva.dictado) })
    setEntradas(lista)
    setAbierta(lista[0].id)
    setNueva({ ...nueva, dictado: '' })
  }
  const actualizar = (e, patch) => setEntradas(saveEntradaDiario({ ...e, ...patch, temas: temasDiario(`${patch.dictado ?? e.dictado} ${patch.pagina ?? e.pagina}`) }))

  return (
    <div>
      <PageHeader icon={BookHeart} title="Diario del entrenador" hint="Un minuto dictado después de entrenar o competir. La IA lo ordena en una página; a final de temporada te lo devuelve por temas.">
        <div className="segmented">
          <button type="button" className={vista === 'entradas' ? 'is-active' : ''} onClick={() => setVista('entradas')}>Entradas</button>
          <button type="button" className={vista === 'temas' ? 'is-active' : ''} onClick={() => setVista('temas')}>Por temas</button>
          <button type="button" className={vista === 'auto' ? 'is-active' : ''} onClick={() => setVista('auto')}>Autoevaluación</button>
        </div>
      </PageHeader>

      {vista === 'entradas' && (
        <>
          <section className="card diario-nueva">
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input type="date" value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} style={{ width: 'auto' }} aria-label="Fecha" />
              <select value={nueva.tipo} onChange={(e) => setNueva({ ...nueva, tipo: e.target.value })} style={{ width: 'auto' }} aria-label="Tipo">{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
              <span className="muted" style={{ fontSize: 12.5 }}><Mic size={12} /> Pulsa el micro y habla; o escribe.</span>
            </div>
            <div className="diario-dictado">
              <textarea rows={4} value={nueva.dictado} onChange={(e) => setNueva({ ...nueva, dictado: e.target.value })} placeholder="Qué ha pasado hoy, qué ha funcionado, qué no, qué te llevas…" aria-label="Dictado" />
              <DictadoBoton onTexto={(t) => setNueva((n) => ({ ...n, dictado: `${n.dictado ? `${n.dictado} ` : ''}${t}` }))} />
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={crear} disabled={!nueva.dictado.trim()}>Guardar en el diario</button>
          </section>

          {entradas.length === 0 && <p className="ops-empty">Tu primera entrada aparecerá aquí.</p>}
          <div className="diario-lista">
            {entradas.map((e) => (
              <article key={e.id} className={`diario-entrada${abierta === e.id ? ' is-open' : ''}`}>
                <button type="button" className="diario-entrada__head" onClick={() => setAbierta(abierta === e.id ? null : e.id)}>
                  <strong>{e.fecha}</strong> <span className="tag-soft">{e.tipo}</span> {(e.temas || []).map((t) => <span key={t} className="muted" style={{ fontSize: 12 }}>· {t}</span>)}
                  <span className="diario-entrada__resumen">{(e.pagina || e.dictado).slice(0, 110)}{(e.pagina || e.dictado).length > 110 ? '…' : ''}</span>
                </button>
                {abierta === e.id && (
                  <div className="diario-entrada__cuerpo">
                    <div className="field"><label className="field__label row spread">Dictado <DictadoBoton onTexto={(t) => actualizar(e, { dictado: `${e.dictado} ${t}` })} /></label><textarea rows={3} defaultValue={e.dictado} onBlur={(ev) => ev.target.value !== e.dictado && actualizar(e, { dictado: ev.target.value })} /></div>
                    {ia ? (
                      <PreguntarAqui etiqueta={e.pagina ? 'Rehacer la página' : 'Desarrollar en una página'} etiquetaGuardar="Usar como página del diario" onGuardarRespuesta={(t) => actualizar(e, { pagina: t })} prompt={promptDiario(e, { equipo: [org.clubNombre, org.equipo].filter(Boolean).join(' · ') })} />
                    ) : (
                      <p className="muted" style={{ fontSize: 12.5 }}>Sin IA activa en Ajustes: <button type="button" className="link-btn" onClick={() => copiar(promptDiario(e))}>{copiado ? 'copiado ✓' : 'copia el texto preparado'}</button>, pégalo en tu chat de IA y pega aquí la página.</p>
                    )}
                    <div className="field"><label className="field__label">Página del diario</label><textarea rows={8} defaultValue={e.pagina} key={e.pagina} onBlur={(ev) => ev.target.value !== (e.pagina || '') && actualizar(e, { pagina: ev.target.value })} placeholder="Aquí queda la página desarrollada (editable)" /></div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm('¿Borrar esta entrada del diario?') && setEntradas(removeEntradaDiario(e.id))}><Trash2 size={13} /> Borrar</button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {vista === 'auto' && <Autoevaluacion entradas={entradas} onGuardar={(e) => setEntradas(saveEntradaDiario(e))} />}

      {vista === 'temas' && (
        <section className="card informe">
          <div className="row spread no-print" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="muted">{entradas.length} entradas</span>
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => copiar(promptResumenDiario(entradas))}>{copiado ? <Check size={13} /> : <Copy size={13} />} Copiar para resumir con IA</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer size={13} /> PDF</button>
            </div>
          </div>
          {ia && entradas.length > 0 && <div className="no-print"><PreguntarAqui etiqueta="Resumen de la temporada por temas" prompt={promptResumenDiario(entradas)} /></div>}
          {porTemas.map(([tema, lista]) => (
            <div key={tema} style={{ marginTop: 14 }}>
              <h3 style={{ margin: '0 0 6px' }}>{tema} <span className="muted" style={{ fontSize: 13 }}>({lista.length})</span></h3>
              {lista.map((e) => <p key={e.id} style={{ margin: '0 0 8px', fontSize: 13.5, whiteSpace: 'pre-wrap' }}><strong>{e.fecha} · {e.tipo}.</strong> {e.pagina || e.dictado}</p>)}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

// Autoevaluación trimestral (opcional): los datos de los últimos 3 meses,
// tu nota por áreas y una reflexión; la IA te ayuda a redactarla.
function Autoevaluacion({ entradas, onGuardar }) {
  const hoy = toISODate(new Date())
  const desde = toISODate(new Date(Date.now() - 91 * 86400000))
  const datos = useMemo(() => {
    const m = memoriaTemporada({ partidos: getPartidosNpa(), sesiones: getSesiones(), asistencia: getAsistencia(), injuries: getInjuries(), players: getPlayers(), desde, hasta: hoy })
    const delPeriodo = entradas.filter((e) => e.fecha >= desde)
    return `${memoriaATexto(m, { titulo: 'Últimos 3 meses' })}\nEntradas del diario: ${delPeriodo.length}${delPeriodo.length ? ` (temas: ${[...new Set(delPeriodo.flatMap((e) => e.temas || []))].join(', ')})` : ''}`
  }, [entradas, desde, hoy])
  const [notas, setNotas] = useState({})
  const [reflexion, setReflexion] = useState('')
  const [texto, setTexto] = useState('')
  const [ok, setOk] = useState(false)
  return (
    <section className="card">
      <h3 className="card-title">Autoevaluación de los últimos 3 meses</h3>
      <pre className="auto-datos">{datos}</pre>
      <div className="auto-areas">
        {AREAS_AUTOEVAL.map((a) => (
          <div key={a} className="row" style={{ gap: 6 }}>
            <span style={{ minWidth: 170, fontSize: 13 }}>{a}</span>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={`rpe-btn${notas[a] === n ? ' is-on' : ''}`} style={{ '--h': `${n * 24}` }} onClick={() => setNotas({ ...notas, [a]: n })}>{n}</button>)}
          </div>
        ))}
      </div>
      <div className="field"><label className="field__label row spread">Reflexión (opcional) <DictadoBoton onTexto={(t) => setReflexion((r) => `${r ? `${r} ` : ''}${t}`)} /></label><textarea rows={3} value={reflexion} onChange={(e) => setReflexion(e.target.value)} /></div>
      <PreguntarAqui etiqueta="Redactar autoevaluación" etiquetaGuardar="Usar este texto" onGuardarRespuesta={setTexto} prompt={promptAutoevaluacion({ datos, notas, reflexion })} />
      <div className="field"><label className="field__label">Autoevaluación</label><textarea rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escríbela tú o pide un borrador a la IA" /></div>
      <button type="button" className="btn btn-primary btn-sm" disabled={!texto.trim() && !reflexion.trim()} onClick={() => { onGuardar({ fecha: hoy, tipo: 'Autoevaluación', dictado: reflexion || 'Autoevaluación trimestral', pagina: texto, notasAreas: notas, temas: ['Yo como entrenador'] }); setOk(true) }}>{ok ? 'Guardada en el diario ✓' : 'Guardar en el diario'}</button>
    </section>
  )
}
