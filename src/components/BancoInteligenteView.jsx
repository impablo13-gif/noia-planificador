import { useMemo, useState } from 'react'
import { Library, Search, Star, LayoutGrid, Table2, X, ArrowRight, AlertTriangle, CheckCircle2, Lightbulb, Dumbbell } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { TareaThumb } from './TareasView.jsx'
import { getTareas } from '../db.js'
import { analizarBanco, buscarTareas, relacionadas, carenciasBanco, conceptoPorId, quitarDuplicados, CONCEPTOS, DIMENSIONES } from '../tareasConocimiento.js'
import { densidadTarea } from '../prepFisica.js'

const leerFav = () => { try { return JSON.parse(localStorage.getItem('nexo:bancoFavoritos') || '[]') } catch { return [] } }
const NIVEL = ['nada', 'baja', 'media', 'alta']

// Banco inteligente: el mismo banco de tareas leído desde los fundamentos.
// Buscar por conceptos, filtrar por lo que cada tarea provoca, ver su ficha
// completa, sus relaciones y las carencias del banco. No modifica las tareas.
export default function BancoInteligenteView() {
  const tareas = useMemo(() => getTareas(), [])
  const mapa = useMemo(() => analizarBanco(tareas), [tareas])
  const todas = useMemo(() => [...mapa.values()], [mapa])
  const [vista, setVista] = useState('tarjetas')
  const [pestana, setPestana] = useState('buscar')
  const [consulta, setConsulta] = useState('')
  const [buscada, setBuscada] = useState('')
  const [f, setF] = useState({ concepto: '', dim: '', metodologia: '', transferencia: '', fisico: '', momento: '', porteros: '', min: '', max: '', soloFav: false })
  const [fav, setFav] = useState(leerFav)
  const [abierta, setAbierta] = useState(null)
  const set = (patch) => setF((x) => ({ ...x, ...patch }))
  const alternarFav = (id) => { const n = fav.includes(id) ? fav.filter((x) => x !== id) : [...fav, id]; setFav(n); try { localStorage.setItem('nexo:bancoFavoritos', JSON.stringify(n)) } catch { /* nada */ } }

  const resultados = useMemo(() => {
    const base = buscada.trim() ? buscarTareas(tareas, buscada, { analisis: mapa, max: 300 }) : quitarDuplicados(tareas.map((t) => ({ tarea: t, analisis: mapa.get(t.id), puntos: 0, razones: [] })), (x) => x.tarea)
    return base.filter(({ tarea: t, analisis: a }) => {
      if (f.soloFav && !fav.includes(t.id)) return false
      if (f.concepto && !a.conceptos.includes(f.concepto)) return false
      if (f.dim && !a.porDimension[f.dim]?.length) return false
      if (f.metodologia && a.metodologia.tipo !== f.metodologia) return false
      if (f.transferencia && a.metodologia.transferencia !== f.transferencia) return false
      if (f.fisico && a.fisico.nivel !== f.fisico) return false
      if (f.momento && t.momento !== f.momento) return false
      if (f.porteros && String(a.extraccion.porteros) !== f.porteros) return false
      const j = a.extraccion.jugadores
      if (f.min && (!j || j < Number(f.min))) return false
      if (f.max && (!j || j > Number(f.max))) return false
      return true
    })
  }, [tareas, mapa, buscada, f, fav])

  const repetidas = resultados.reduce((s, x) => s + (x.duplicados || 0), 0)
  const [mostrar, setMostrar] = useState(48)
  const carencias = useMemo(() => carenciasBanco(todas), [todas])
  const tiposMet = [...new Set(todas.map((a) => a.metodologia.tipo))]
  const sel = abierta ? { tarea: tareas.find((t) => t.id === abierta), analisis: mapa.get(abierta) } : null

  if (!tareas.length) {
    return (
      <div>
        <PageHeader icon={Library} title="Banco inteligente" hint="Cuando tengas tareas en la biblioteca, aquí las verás analizadas desde sus fundamentos." />
        <p className="muted">Tu biblioteca está vacía. Impórtala desde Herramientas → Importar documentación (archivos .nexo.json, ZIP o carpetas) o crea tareas en Biblioteca de tareas.</p>
      </div>
    )
  }

  return (
    <div>
      <PageHeader icon={Library} title="Banco inteligente" hint={`${tareas.length} tareas leídas desde sus fundamentos: qué provoca cada una y por qué, cómo se relacionan y qué le falta al banco. El análisis no cambia tus tareas.`}>
        <div className="segmented" role="group" aria-label="Sección">
          <button type="button" className={pestana === 'buscar' ? 'is-active' : ''} onClick={() => setPestana('buscar')}>Buscar</button>
          <button type="button" className={pestana === 'carencias' ? 'is-active' : ''} onClick={() => setPestana('carencias')}>Carencias del banco</button>
        </div>
      </PageHeader>

      {pestana === 'buscar' && (
        <>
          <section className="card" style={{ marginTop: 0 }}>
            <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); setBuscada(consulta); setMostrar(48) }}>
              <div className="input-icon" style={{ flex: 1 }}><Search size={15} /><input type="text" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Busca por idea: «agresividad defensiva en la trayectoria», «salir ante presión», «tercer hombre»…" aria-label="Buscar por conceptos" /></div>
              <button type="submit" className="btn btn-primary">Buscar</button>
              {buscada && <button type="button" className="btn btn-ghost" onClick={() => { setConsulta(''); setBuscada('') }}><X size={14} /> Limpiar</button>}
            </form>
            <div className="banco-filtros">
              <select value={f.dim} onChange={(e) => set({ dim: e.target.value, concepto: '' })} aria-label="Dimensión"><option value="">Todas las dimensiones</option>{DIMENSIONES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
              <select value={f.concepto} onChange={(e) => set({ concepto: e.target.value })} aria-label="Contenido"><option value="">Cualquier contenido</option>{CONCEPTOS.filter((c) => !f.dim || c.dim === f.dim).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
              <select value={f.metodologia} onChange={(e) => set({ metodologia: e.target.value })} aria-label="Metodología"><option value="">Cualquier metodología</option>{tiposMet.map((m) => <option key={m}>{m}</option>)}</select>
              <select value={f.transferencia} onChange={(e) => set({ transferencia: e.target.value })} aria-label="Parecido al partido"><option value="">Parecido al partido</option>{['Alta', 'Media', 'Baja'].map((x) => <option key={x}>{x}</option>)}</select>
              <select value={f.fisico} onChange={(e) => set({ fisico: e.target.value })} aria-label="Exigencia física"><option value="">Exigencia física</option>{['alta', 'media', 'baja'].map((x) => <option key={x}>{x}</option>)}</select>
              <select value={f.momento} onChange={(e) => set({ momento: e.target.value })} aria-label="Momento"><option value="">Momento de la sesión</option>{['Calentamiento', 'Principal', 'Vuelta a la calma'].map((x) => <option key={x}>{x}</option>)}</select>
              <select value={f.porteros} onChange={(e) => set({ porteros: e.target.value })} aria-label="Porteros"><option value="">Con o sin porteros</option><option value="true">Con porteros</option><option value="false">Sin porteros</option></select>
              <input type="number" min={1} value={f.min} onChange={(e) => set({ min: e.target.value })} placeholder="Jug. mín" aria-label="Jugadores mínimo" style={{ width: 90 }} />
              <input type="number" min={1} value={f.max} onChange={(e) => set({ max: e.target.value })} placeholder="Jug. máx" aria-label="Jugadores máximo" style={{ width: 90 }} />
              <button type="button" className={`chip${f.soloFav ? ' is-active' : ''}`} onClick={() => set({ soloFav: !f.soloFav })}><Star size={12} /> Favoritas</button>
            </div>
          </section>

          <div className="row spread" style={{ margin: '4px 0 10px' }}>
            <span className="muted" style={{ fontSize: 13 }}>{resultados.length} tareas{buscada ? ` para «${buscada}», de más a menos relevante` : ''}{repetidas ? ` · ${repetidas} repetidas agrupadas` : ''}</span>
            <div className="segmented" role="group" aria-label="Vista">
              <button type="button" className={vista === 'tarjetas' ? 'is-active' : ''} onClick={() => setVista('tarjetas')}><LayoutGrid size={13} /> Tarjetas</button>
              <button type="button" className={vista === 'tabla' ? 'is-active' : ''} onClick={() => setVista('tabla')}><Table2 size={13} /> Tabla</button>
            </div>
          </div>

          {vista === 'tarjetas' ? (
            <div className="banco-grid">
              {resultados.slice(0, mostrar).map(({ tarea: t, analisis: a, razones, duplicados }) => (
                <article key={t.id} className="banco-card" onClick={() => setAbierta(t.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAbierta(t.id)}>
                  <div className="banco-card__img"><TareaThumb fileId={t.fotoFileId} /></div>
                  <div className="banco-card__body">
                    <div className="row spread" style={{ alignItems: 'flex-start', gap: 6 }}>
                      <strong>{t.nombre}{duplicados > 0 && <small className="muted" title="La misma tarea aparece varias veces en tu biblioteca"> (×{duplicados + 1})</small>}</strong>
                      <button type="button" className={`banco-fav${fav.includes(t.id) ? ' is-on' : ''}`} onClick={(e) => { e.stopPropagation(); alternarFav(t.id) }} aria-label="Favorita" aria-pressed={fav.includes(t.id)}><Star size={14} /></button>
                    </div>
                    <div className="banco-chips">{[...new Set([...a.declarados, ...a.provocados])].slice(0, 4).map((id) => <span key={id} className={`banco-chip${a.declarados.includes(id) ? ' is-declarado' : ''}`} title={a.declarados.includes(id) ? 'Lo dice la tarea' : 'Lo provocan sus reglas'}>{conceptoPorId(id)?.label}</span>)}</div>
                    <small className="muted">{a.metodologia.tipo} · partido {a.metodologia.transferencia.toLowerCase()} · físico {a.fisico.nivel}</small>
                    {razones.length > 0 && <small className="banco-razon"><Lightbulb size={11} /> {razones.slice(0, 2).join('; ')}</small>}
                  </div>
                </article>
              ))}
              {resultados.length > mostrar && <button type="button" className="btn btn-ghost" style={{ gridColumn: '1 / -1' }} onClick={() => setMostrar(mostrar + 48)}>Ver más ({resultados.length - mostrar} restantes)</button>}
            </div>
          ) : (
            <table className="eval-table ib-tabla">
              <thead><tr><th>Tarea</th><th>Provoca</th><th>Metodología</th><th>Partido</th><th>Físico</th><th>Jug.</th><th>Espacio</th></tr></thead>
              <tbody>{resultados.slice(0, 300).map(({ tarea: t, analisis: a }) => (
                <tr key={t.id} onClick={() => setAbierta(t.id)} style={{ cursor: 'pointer' }}>
                  <td>{fav.includes(t.id) ? '★ ' : ''}{t.nombre}</td>
                  <td>{[...new Set([...a.declarados, ...a.provocados])].slice(0, 3).map((id) => conceptoPorId(id)?.label).join(', ')}</td>
                  <td>{a.metodologia.tipo}</td><td className="num">{a.metodologia.transferencia}</td><td className="num">{a.fisico.nivel}</td>
                  <td className="num">{a.extraccion.jugadores ?? '—'}</td><td className="num">{a.extraccion.espacio ? `${a.extraccion.espacio.largo}x${a.extraccion.espacio.ancho}` : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </>
      )}

      {pestana === 'carencias' && (
        <div className="grid cols-2">
          <section className="card" style={{ marginTop: 0 }}>
            <h3 className="card-title">Qué le falta al banco</h3>
            {carencias.avisos.length ? <ul className="plain-list">{carencias.avisos.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted">Banco equilibrado según lo que se puede leer en las tareas.</p>}
            <p className="muted" style={{ fontSize: 12.5 }}>{carencias.conPortero} tareas con porteros · {carencias.transferenciaAlta} muy parecidas al partido · {carencias.total} en total.</p>
            <h4 className="pc-vistazo__h">Por dimensión</h4>
            {DIMENSIONES.map((d) => <div key={d.id} className="tiempo-fila"><span>{d.label}</span><div className="tiempo-fila__barra"><span style={{ width: `${(carencias.porDim[d.id] / Math.max(1, carencias.total)) * 100}%` }} /></div><small>{carencias.porDim[d.id]}</small></div>)}
          </section>
          <section className="card" style={{ marginTop: 0 }}>
            <h3 className="card-title">Tareas por contenido</h3>
            {CONCEPTOS.slice().sort((x, y) => carencias.cuenta[x.id] - carencias.cuenta[y.id]).map((c) => (
              <div key={c.id} className="tiempo-fila"><span>{c.label}</span><div className="tiempo-fila__barra"><span style={{ width: `${(carencias.cuenta[c.id] / Math.max(1, carencias.total)) * 100}%` }} /></div><small>{carencias.cuenta[c.id]}</small></div>
            ))}
          </section>
        </div>
      )}

      {sel?.tarea && <FichaInteligente tarea={sel.tarea} analisis={sel.analisis} todas={todas} tareas={tareas} onAbrir={setAbierta} onCerrar={() => setAbierta(null)} />}
    </div>
  )
}

function FichaInteligente({ tarea: t, analisis: a, todas, tareas, onAbrir, onCerrar }) {
  const rel = useMemo(() => relacionadas(a, todas), [a, todas])
  const nombre = (id) => tareas.find((x) => x.id === id)?.nombre || id
  const e = a.extraccion
  return (
    <div className="modal-backdrop" onClick={onCerrar}>
      <div className="modal banco-ficha" onClick={(ev) => ev.stopPropagation()} role="dialog" aria-label={`Ficha de ${t.nombre}`}>
        <div className="row spread"><h3 style={{ margin: 0 }}>{t.nombre}</h3><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onCerrar} aria-label="Cerrar"><X size={15} /></button></div>
        <p className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{[t.momento, t.origen].filter(Boolean).join(' · ')}</p>
        <div className="banco-ficha__grid">
          <div>
            <div className="banco-ficha__img"><TareaThumb fileId={t.fotoFileId} /></div>
            <h4>1. Organización (lo que consta)</h4>
            <ul className="plain-list">
              <li>Jugadores: {e.enfrentamiento ? `${e.enfrentamiento.a} contra ${e.enfrentamiento.b}${e.comodines ? ` + ${e.comodines} comodín${e.comodines > 1 ? 'es' : ''}` : ''}` : e.jugadores ?? 'no consta'}{e.porteros ? ' · con porteros' : ''}</li>
              <li>Espacio: {e.espacio ? `${e.espacio.largo} x ${e.espacio.ancho} m` : 'no consta'}</li>
              <li>Duración: {e.series ? `${e.series.n} x ${e.series.min}'` : e.duracionMin ? `${e.duracionMin}'` : 'no consta'}</li>
              {e.material.length > 0 && <li>Material: {e.material.join(', ')}</li>}
              <li>Objetivo declarado: {e.objetivoDeclarado || 'no consta'}</li>
            </ul>
            {e.reglas.length > 0 && <><h4>Reglas y consignas escritas</h4><ul className="plain-list">{e.reglas.map((r) => <li key={r}>{r}</li>)}</ul></>}
          </div>
          <div>
            <h4>2-3. Cómo funciona: condicionantes y mecanismo</h4>
            {a.condicionantes.length ? a.condicionantes.map((c) => <div key={c.id} className="banco-cond"><strong>{c.label}</strong><p>{c.mecanismo}</p></div>) : <p className="muted" style={{ fontSize: 13 }}>No hay datos de organización suficientes para explicar el mecanismo.</p>}
            <h4>Qué trabaja, desde los fundamentos</h4>
            {a.mecanismos.slice(0, 8).map((m) => (
              <div key={m.id} className="banco-meca"><strong>{m.concepto}</strong> <span className="muted">— {m.porque.length ? `lo provoca: ${m.porque.join(', ')}` : 'solo declarado'}</span><br /><small>Fundamentos: {m.fundamentos.join(', ')}</small></div>
            ))}
          </div>
        </div>
        <div className="grid cols-2" style={{ marginTop: 10 }}>
          <div>
            <h4>4. Metodología</h4>
            <ul className="plain-list">
              <li>{a.metodologia.tipo}</li>
              <li>Parecido al partido: {a.metodologia.transferencia} ({a.metodologia.representatividad}/3)</li>
              <li>Incertidumbre: {NIVEL[a.metodologia.incertidumbre]} · Autonomía: {a.metodologia.autonomia}</li>
              {densidadTarea(e).m2PorJugador != null && <li>Densidad: {densidadTarea(e).m2PorJugador} m² por jugador ({densidadTarea(e).comparado})</li>}
              <li><Dumbbell size={12} /> Exigencia física {a.fisico.nivel}{a.fisico.estimulos.length ? `: ${a.fisico.estimulos.join(', ').toLowerCase()}` : ''}. <span className="muted">{a.fisico.nota}</span></li>
            </ul>
            <h4>5. Evaluación</h4>
            {a.evaluacion.fuertes.map((x) => <p key={x} className="banco-eval banco-eval--ok"><CheckCircle2 size={13} /> {x}</p>)}
            {a.evaluacion.riesgos.map((x) => <p key={x} className="banco-eval banco-eval--riesgo"><AlertTriangle size={13} /> {x}</p>)}
            {a.evaluacion.limitaciones.map((x) => <p key={x} className="banco-eval">{x}</p>)}
          </div>
          <div>
            <h4>Variantes y qué cambia</h4>
            {a.variantes.map((v) => <div key={v.tipo + v.cambio} className="banco-var"><strong>{v.tipo}:</strong> {v.cambio}<br /><small className="muted">{v.efecto}</small></div>)}
          </div>
        </div>
        <h4>Relaciones con tu banco</h4>
        {rel.progresion.length > 1 && (
          <div className="banco-progresion">
            <small className="muted">Progresión de {conceptoPorId(rel.principal)?.label.toLowerCase()} (de menos a más parecido al partido):</small>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>{rel.progresion.map((x, i) => <span key={x.id} className="row" style={{ gap: 4 }}>{i > 0 && <ArrowRight size={12} />}<button type="button" className={`chip${x.id === t.id ? ' is-active' : ''}`} onClick={() => onAbrir(x.id)}>{nombre(x.id)}</button></span>)}</div>
          </div>
        )}
        <div className="grid cols-2">
          <div><small className="muted">Parecidas</small><div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{rel.similares.length ? rel.similares.map((x) => <button key={x.id} type="button" className="chip" onClick={() => onAbrir(x.id)}>{nombre(x.id)}</button>) : <span className="muted">—</span>}</div></div>
          <div><small className="muted">Complementarias (mismo contenido, otro estímulo físico)</small><div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{rel.complementarias.length ? rel.complementarias.map((x) => <button key={x.id} type="button" className="chip" onClick={() => onAbrir(x.id)}>{nombre(x.id)}</button>) : <span className="muted">—</span>}</div></div>
        </div>
      </div>
    </div>
  )
}
