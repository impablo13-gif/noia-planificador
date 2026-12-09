import { useState } from 'react'
import { Flag, Plus, Trash2, Copy, Wand2 } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getSeleccion, saveSeleccion, saveProyecto, addPendiente, uid } from '../db.js'
import {
  MODOS, CATEGORIAS, PUESTOS, cuentaAtras, semaforo, cobertura, propuestaConvocatoria, afinidades,
  ideasVistas, cargaTorneo, resumenPartido, trayectoria, devolucionPorClub, traspasoSiguienteCategoria, siguienteCategoria,
} from '../seleccion.js'

const PASTILLA = { verde: '🟢', ambar: '🟠', rojo: '🔴' }
const TABS = [['ventana', 'Ventana'], ['pool', 'Pool'], ['convocatoria', 'Convocatoria'], ['partido', 'Partido y torneo'], ['despues', 'Después']]
const copiar = (t) => navigator.clipboard?.writeText(t)

export default function SeleccionView() {
  const [sel, setSel] = useState(getSeleccion)
  const [tab, setTab] = useState('ventana')
  const [vid, setVid] = useState(null)
  const guardar = (next) => setSel(saveSeleccion(next))
  const { config, pool, ventanas } = sel
  const ventana = ventanas.find((v) => v.id === vid) || ventanas[0] || null
  const setConfig = (patch) => guardar({ ...sel, config: { ...config, ...patch } })
  const upd = (patch) => guardar({ ...sel, ventanas: ventanas.map((v) => (v.id === ventana.id ? { ...v, ...patch } : v)) })
  const updJ = (id, patch) => guardar({ ...sel, pool: pool.map((j) => (j.id === id ? { ...j, ...patch } : j)) })
  const auto = config.modo === 'autonomica'

  return (
    <div>
      <PageHeader icon={Flag} title="Selección" hint="Para trabajar solo como seleccionador: ventana con cuenta atrás, pool, convocatoria con razones y devolución a los clubes.">
        <select value={config.modo} onChange={(e) => setConfig({ modo: e.target.value })} aria-label="Tipo de selección">{MODOS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
        <select value={config.categoria} onChange={(e) => setConfig({ categoria: e.target.value })} aria-label="Categoría">{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
      </PageHeader>
      <p className="muted">{MODOS.find((m) => m.id === config.modo)?.texto}</p>
      <div className="section-tabs" role="tablist">
        {TABS.map(([id, label]) => <button key={id} type="button" className={`section-tab${tab === id ? ' is-active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      {tab === 'ventana' && <VentanaTab sel={sel} guardar={guardar} ventana={ventana} setVid={setVid} upd={upd} auto={auto} />}
      {tab === 'pool' && <PoolTab sel={sel} guardar={guardar} updJ={updJ} />}
      {tab !== 'ventana' && tab !== 'pool' && !ventana && <section className="card"><p className="muted">Crea primero una {auto ? 'competición' : 'ventana'} en la pestaña «Ventana».</p></section>}
      {ventana && tab === 'convocatoria' && <ConvocatoriaTab sel={sel} ventana={ventana} upd={upd} />}
      {ventana && tab === 'partido' && <PartidoTab sel={sel} ventana={ventana} upd={upd} />}
      {ventana && tab === 'despues' && <DespuesTab sel={sel} ventana={ventana} upd={upd} />}
    </div>
  )
}

function VentanaTab({ sel, guardar, ventana, setVid, upd, auto }) {
  const [f, setF] = useState({ nombre: '', inicio: '', fin: '', competicion: '', rival: '' })
  const { config, ventanas } = sel

  function crear(e) {
    e.preventDefault()
    const nombre = f.nombre.trim() || (auto ? 'Competición' : 'Ventana')
    const tareas = cuentaAtras({ modo: config.modo, inicio: f.inicio, fin: f.fin, competicion: f.competicion, sesiones: config.sesiones })
    const proyecto = saveProyecto({ nombre: `Selección · ${nombre}`, objetivo: `Preparar ${nombre}`, plazo: f.competicion || f.fin || f.inicio, indicadores: [] })[0]
    tareas.forEach((t) => addPendiente({ titulo: t.titulo, fecha: t.fecha, relacion: { tipo: 'proyecto', id: proyecto.id, etiqueta: proyecto.nombre } }))
    const nueva = { id: uid(), nombre, ...f, proyectoId: proyecto.id, ideas: [], convocatoria: [], descartes: [], registro: {}, penaltis: [], eventos: [], informe: {} }
    guardar({ ...sel, ventanas: [nueva, ...ventanas] })
    setVid(nueva.id)
    setF({ nombre: '', inicio: '', fin: '', competicion: '', rival: '' })
  }
  const campo = (k, label, type = 'text') => <div className="field"><label className="field__label">{label}</label><input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></div>

  return (
    <>
      <form className="card" onSubmit={crear}>
        <h3 className="card-title">{auto ? 'Nueva competición' : 'Nueva ventana'} (crea la cuenta atrás en Proyectos y Mi Nexo)</h3>
        <div className="grid cols-2">
          {campo('nombre', 'Nombre')}{campo('rival', 'Rival / torneo')}
          {auto ? campo('competicion', 'Fecha de la competición', 'date') : <>{campo('inicio', 'Inicio de la concentración', 'date')}{campo('fin', 'Fin', 'date')}</>}
          {auto && <div className="field"><label className="field__label">Sesiones semanales</label><input type="number" min="1" max="20" value={config.sesiones} onChange={(e) => guardar({ ...sel, config: { ...config, sesiones: Number(e.target.value) || 8 } })} /></div>}
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={auto ? !f.competicion : !f.inicio}><Plus size={14} /> Crear con cuenta atrás</button>
      </form>
      {ventanas.length > 0 && (
        <section className="card">
          <select value={ventana?.id} onChange={(e) => setVid(e.target.value)} aria-label="Ventana activa">{ventanas.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select>
          {ventana && <Ideas ventana={ventana} upd={upd} />}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm(`¿Eliminar «${ventana.nombre}»? Sus tareas siguen en Proyectos.`) && guardar({ ...sel, ventanas: ventanas.filter((v) => v.id !== ventana.id) })}><Trash2 size={13} /> Eliminar</button>
        </section>
      )}
    </>
  )
}

function Ideas({ ventana, upd }) {
  const [t, setT] = useState('')
  const r = ideasVistas(ventana.ideas)
  const set = (i, patch) => upd({ ideas: ventana.ideas.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
  return (
    <div className="field">
      <label className="field__label">Ideas innegociables (5-6) · vistas {r.vistas}/{r.total}</label>
      <ul className="tareas">
        {ventana.ideas.map((i, k) => (
          <li key={k} className="row" style={{ gap: 6 }}>
            <span style={{ flex: 1 }}>{i.texto}</span>
            <select value={i.visto === true ? 's' : i.visto === false ? 'n' : ''} onChange={(e) => set(k, { visto: e.target.value === '' ? null : e.target.value === 's' })} aria-label="¿Se vio en el partido?">
              <option value="">Sin valorar</option><option value="s">Se vio</option><option value="n">No se vio</option>
            </select>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Quitar" onClick={() => upd({ ideas: ventana.ideas.filter((_, j) => j !== k) })}><Trash2 size={12} /></button>
          </li>
        ))}
      </ul>
      <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (t.trim()) { upd({ ideas: [...ventana.ideas, { texto: t.trim(), visto: null }] }); setT('') } }}>
        <input value={t} onChange={(e) => setT(e.target.value)} placeholder="Ej.: salida de presión con el cierre" style={{ flex: 1 }} />
        <button type="submit" className="btn btn-secondary btn-sm btn-icon" aria-label="Añadir idea"><Plus size={13} /></button>
      </form>
    </div>
  )
}

function PoolTab({ sel, guardar, updJ }) {
  const { pool, config, ventanas } = sel
  const [f, setF] = useState({ nombre: '', club: '', posicion: 'Ala', anio: '', valoracion: '3', minutos: '' })
  const sig = siguienteCategoria(config.categoria)
  function anadir(e) {
    e.preventDefault()
    if (!f.nombre.trim()) return
    guardar({ ...sel, pool: [...pool, { id: uid(), estado: 'ok', amarillas: 0, nota: '', ...f, nombre: f.nombre.trim() }] })
    setF({ ...f, nombre: '', minutos: '' })
  }
  return (
    <section className="card">
      <form className="row" style={{ gap: 6, flexWrap: 'wrap' }} onSubmit={anadir}>
        <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Nombre" aria-label="Nombre" />
        <input value={f.club} onChange={(e) => setF({ ...f, club: e.target.value })} placeholder="Club" aria-label="Club" />
        <select value={f.posicion} onChange={(e) => setF({ ...f, posicion: e.target.value })} aria-label="Puesto">{PUESTOS.map((p) => <option key={p}>{p}</option>)}</select>
        <input type="number" value={f.anio} onChange={(e) => setF({ ...f, anio: e.target.value })} placeholder="Año nac." style={{ width: 90 }} aria-label="Año de nacimiento" />
        <input type="number" min="1" max="5" value={f.valoracion} onChange={(e) => setF({ ...f, valoracion: e.target.value })} style={{ width: 60 }} aria-label="Valoración 1-5" />
        <input type="number" value={f.minutos} onChange={(e) => setF({ ...f, minutos: e.target.value })} placeholder="Min. recientes" style={{ width: 110 }} aria-label="Minutos recientes" />
        <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Añadir</button>
      </form>
      {pool.length === 0 && <p className="muted">Pool vacío. Es tu lista larga: añade jugadores con lo que sepas de ellos.</p>}
      <ul className="tareas">
        {pool.map((j) => {
          const tray = trayectoria(j.id, ventanas)
          return (
            <li key={j.id} className="tarea" style={{ display: 'grid', gap: 4 }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span title="Semáforo">{PASTILLA[semaforo(j, config)]}</span>
                <strong>{j.nombre}</strong><span className="muted">{j.posicion} · {j.club || 'sin club'}{j.anio ? ` · ${j.anio}` : ''}</span>
                <select value={j.estado} onChange={(e) => updJ(j.id, { estado: e.target.value })} aria-label="Estado según su club"><option value="ok">Disponible</option><option value="duda">Duda</option><option value="lesion">Lesionado</option></select>
                <label className="muted">Min. <input type="number" value={j.minutos ?? ''} onChange={(e) => updJ(j.id, { minutos: e.target.value })} style={{ width: 70 }} /></label>
                <label className="muted">Amar. <input type="number" min="0" value={j.amarillas} onChange={(e) => updJ(j.id, { amarillas: Number(e.target.value) || 0 })} style={{ width: 54 }} /></label>
                <label className="muted"><input type="checkbox" checked={!!j.sancionado} onChange={(e) => updJ(j.id, { sancionado: e.target.checked })} /> Sancionado</label>
                {sig && <label className="muted"><input type="checkbox" checked={!!j.pasa} onChange={(e) => updJ(j.id, { pasa: e.target.checked })} /> Pasa a {sig}</label>}
                <button type="button" className="btn btn-ghost btn-sm" aria-label={`Quitar ${j.nombre}`} onClick={() => guardar({ ...sel, pool: pool.filter((x) => x.id !== j.id) })}><Trash2 size={12} /></button>
              </div>
              <input value={j.nota} onChange={(e) => updJ(j.id, { nota: e.target.value })} placeholder="Tu nota sobre el jugador" aria-label="Nota" />
              {tray.length > 0 && <span className="muted" style={{ fontSize: 12 }}>{tray.map((t) => `${t.ventana}: ${t.estado}`).join(' · ')}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ConvocatoriaTab({ sel, ventana, upd }) {
  const { pool, config, ventanas } = sel
  const ids = ventana.convocatoria.map((c) => c.id)
  const cob = cobertura(ids, pool, config)
  const afin = afinidades(ids, pool, ventanas.filter((v) => v.id !== ventana.id))
  const setConv = (conv) => upd({ convocatoria: conv, descartes: ventana.descartes.filter((d) => !conv.some((c) => c.id === d.id)) })
  const setDesc = (id, patch) => upd({ descartes: [...ventana.descartes.filter((d) => d.id !== id), { ...(ventana.descartes.find((d) => d.id === id) || { id }), ...patch }] })
  return (
    <section className="card">
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConv(propuestaConvocatoria(pool, config))}><Wand2 size={13} /> Proponer convocatoria</button>
      <p><strong>{cob.total}</strong>/{config.maxConvocados} · {PUESTOS.map((p) => `${cob.porPuesto[p]} ${p.toLowerCase()}${cob.porPuesto[p] === 1 ? '' : 's'}`).join(' · ')}</p>
      {cob.avisos.length > 0 && <ul>{cob.avisos.map((a) => <li key={a} className="low-text">{a}</li>)}</ul>}
      {afin.length > 0 && <p className="muted">Se conocen: {afin.map((a) => `${a.a} + ${a.b} (${a.motivo})`).join('; ')}</p>}
      <ul className="tareas">
        {pool.map((j) => {
          const c = ventana.convocatoria.find((x) => x.id === j.id)
          const d = ventana.descartes.find((x) => x.id === j.id)
          return (
            <li key={j.id} className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <input type="checkbox" checked={!!c} aria-label={`Convocar a ${j.nombre}`} onChange={(e) => setConv(e.target.checked ? [...ventana.convocatoria, { id: j.id, motivo: '' }] : ventana.convocatoria.filter((x) => x.id !== j.id))} />
              <span>{PASTILLA[semaforo(j, config)]} {j.nombre} <span className="muted">({j.posicion})</span></span>
              {c ? <input style={{ flex: 1 }} placeholder="Por qué entra" value={c.motivo} onChange={(e) => setConv(ventana.convocatoria.map((x) => (x.id === j.id ? { ...x, motivo: e.target.value } : x)))} />
                : <>
                  <input style={{ flex: 1 }} placeholder="Por qué no" value={d?.motivo || ''} onChange={(e) => setDesc(j.id, { motivo: e.target.value })} />
                  <input style={{ flex: 1 }} placeholder="Volvería si…" value={d?.reentrada || ''} onChange={(e) => setDesc(j.id, { reentrada: e.target.value })} />
                </>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function PartidoTab({ sel, ventana, upd }) {
  const { pool } = sel
  const [nota, setNota] = useState('')
  const conv = ventana.convocatoria.map((c) => pool.find((p) => p.id === c.id)).filter(Boolean)
  const reg = (id, patch) => upd({ registro: { ...ventana.registro, [id]: { ...(ventana.registro[id] || {}), ...patch } } })
  const evento = (e) => upd({ eventos: [...ventana.eventos, { ...e, id: uid(), t: Date.now() }] })
  const r = resumenPartido(ventana.eventos)
  const carga = cargaTorneo(ventana.registro, pool)
  const pen = ventana.penaltis
  return (
    <>
      <section className="card">
        <h3 className="card-title">Banquillo en solitario: marca con un toque</h3>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => evento({ tipo: 'falta', parte: 1 })}>Falta 1ª parte</button>
          <button type="button" className="btn btn-secondary" onClick={() => evento({ tipo: 'falta', parte: 2 })}>Falta 2ª parte</button>
          <button type="button" className="btn btn-secondary" onClick={() => evento({ tipo: 'tiempo' })}>Tiempo muerto</button>
          <button type="button" className="btn btn-secondary" onClick={() => evento({ tipo: 'rotacion' })}>Rotación</button>
          <button type="button" className="btn btn-ghost" onClick={() => upd({ eventos: ventana.eventos.slice(0, -1) })}>Deshacer</button>
        </div>
        <form className="row" style={{ gap: 6, marginTop: 6 }} onSubmit={(e) => { e.preventDefault(); if (nota.trim()) { evento({ tipo: 'nota', texto: nota.trim() }); setNota('') } }}>
          <input style={{ flex: 1 }} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota rápida del partido" />
          <button type="submit" className="btn btn-secondary btn-sm">Anotar</button>
        </form>
        <p>Faltas: {r.faltas1} (1ª) · {r.faltas2} (2ª) · Tiempos muertos: {r.tiemposMuertos} · Rotaciones: {r.rotaciones}</p>
        {r.notas.length > 0 && <ul>{r.notas.map((n, i) => <li key={i}>{n}</li>)}</ul>}
      </section>
      <section className="card">
        <h3 className="card-title">Modo torneo: minutos y amarillas acumulados</h3>
        <ul className="tareas">
          {conv.map((j) => (
            <li key={j.id} className="row" style={{ gap: 8 }}>
              <span style={{ flex: 1 }}>{j.nombre}</span>
              <label className="muted">Min. <input type="number" value={ventana.registro[j.id]?.minutos ?? ''} onChange={(e) => reg(j.id, { minutos: e.target.value })} style={{ width: 70 }} /></label>
              <label className="muted">Amar. <input type="number" min="0" value={ventana.registro[j.id]?.amarillas ?? ''} onChange={(e) => reg(j.id, { amarillas: e.target.value })} style={{ width: 54 }} /></label>
            </li>
          ))}
        </ul>
        {carga.some((c) => c.alta) && <p className="low-text">Carga alta (más de 1,4× la media): {carga.filter((c) => c.alta).map((c) => c.nombre).join(', ')}. Valora descansarlos.</p>}
        <h4 className="group-title">Orden de penaltis</h4>
        <ol>{pen.map((id, i) => <li key={id}>{pool.find((p) => p.id === id)?.nombre} <button type="button" className="btn btn-ghost btn-sm" onClick={() => upd({ penaltis: pen.filter((_, k) => k !== i) })} aria-label="Quitar"><Trash2 size={12} /></button></li>)}</ol>
        <select value="" onChange={(e) => e.target.value && upd({ penaltis: [...pen, e.target.value] })} aria-label="Añadir lanzador">
          <option value="">Añadir lanzador…</option>{conv.filter((j) => !pen.includes(j.id)).map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
        </select>
      </section>
    </>
  )
}

function DespuesTab({ sel, ventana, upd }) {
  const { pool, config, ventanas } = sel
  const conv = ventana.convocatoria.map((c) => pool.find((p) => p.id === c.id)).filter(Boolean)
  const inf = (id, patch) => upd({ informe: { ...ventana.informe, [id]: { ...(ventana.informe[id] || {}), ...patch } } })
  const dev = devolucionPorClub(ventana, pool)
  const traspasos = pool.filter((j) => j.pasa).map((j) => ({ j, t: traspasoSiguienteCategoria({ jugador: j, categoria: config.categoria, ventanas }) })).filter((x) => x.t)
  return (
    <>
      <section className="card">
        <h3 className="card-title">Informe por jugador (alimenta la devolución a los clubes)</h3>
        {conv.map((j) => (
          <div key={j.id} className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <strong style={{ minWidth: 130 }}>{j.nombre}</strong>
            <input type="number" placeholder="Min." style={{ width: 70 }} value={ventana.informe[j.id]?.minutos ?? ''} onChange={(e) => inf(j.id, { minutos: e.target.value })} aria-label="Minutos" />
            <input placeholder="Rol" style={{ width: 110 }} value={ventana.informe[j.id]?.rol ?? ''} onChange={(e) => inf(j.id, { rol: e.target.value })} aria-label="Rol" />
            <input placeholder="Qué hizo bien" style={{ flex: 1 }} value={ventana.informe[j.id]?.bien ?? ''} onChange={(e) => inf(j.id, { bien: e.target.value })} aria-label="Bien" />
            <input placeholder="A mejorar" style={{ flex: 1 }} value={ventana.informe[j.id]?.mejorar ?? ''} onChange={(e) => inf(j.id, { mejorar: e.target.value })} aria-label="A mejorar" />
          </div>
        ))}
      </section>
      <section className="card">
        <h3 className="card-title">Devolución a los clubes</h3>
        {dev.length === 0 && <p className="muted">Convoca jugadores primero.</p>}
        {dev.map((d) => (
          <div key={d.club} className="field">
            <label className="field__label">{d.club} <button type="button" className="btn btn-ghost btn-sm" onClick={() => copiar(d.texto)}><Copy size={12} /> Copiar</button></label>
            <textarea rows={Math.min(8, d.texto.split('\n').length + 1)} readOnly value={d.texto} />
          </div>
        ))}
      </section>
      <section className="card">
        <h3 className="card-title">Continuidad: traspaso a {siguienteCategoria(config.categoria) || 'la categoría siguiente'}</h3>
        {traspasos.length === 0 && <p className="muted">Marca «Pasa a …» en el Pool para los jugadores que cambian de categoría.</p>}
        {traspasos.map(({ j, t }) => (
          <div key={j.id} className="field">
            <label className="field__label">{j.nombre} → seleccionador {t.destino} <button type="button" className="btn btn-ghost btn-sm" onClick={() => copiar(t.texto)}><Copy size={12} /> Copiar</button></label>
            <textarea rows={7} readOnly value={t.texto} />
          </div>
        ))}
      </section>
    </>
  )
}
