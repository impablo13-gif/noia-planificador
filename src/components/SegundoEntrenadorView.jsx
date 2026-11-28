import { useMemo, useState } from 'react'
import { ClipboardCheck, Printer, Presentation, Plus } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getSegundo, updateSegundo, getOpponents, getTareas, getSesiones, saveSesion, getPendientes, updatePendiente, uid, getPartidosNpa } from '../db.js'
import { datosStaff } from './staffDatos.js'
import { superioridades } from '../futsalPro.js'
import { guionConversacion, repartoTemporada } from '../utilidades.js'
import { buscarTareas } from '../tareasConocimiento.js'
import {
  ABP_ROLES, CHECKLIST_BASE, hojaBanquillo, sugerenciaEnsayoAbp, CATEGORIAS_NOTA, guionDescanso, resumenRival, amarillasEnPista,
  bloqueActual, resumenSaques, resumenPenaltis, revisarAcuerdos, termometro, seguimientoMenosMinutos, parejasYTrios,
} from '../segundoEntrenador.js'

const PESTANAS = [['antes', 'Antes del partido'], ['partido', 'En el partido'], ['semana', 'Semana'], ['estadistica', 'Estadística']]
const ir = (tab) => { window.location.hash = `/${tab}` }
const abrirPizarra = (id) => { try { localStorage.setItem('nexo:pizarraAbrir', JSON.stringify(id)) } catch { /* nada */ } ir('pizarra') }

// Segundo entrenador: lo que prepara antes del partido, lo que anota durante
// él y lo que revisa en la semana. Todo opcional.
export default function SegundoEntrenadorView() {
  const d = useMemo(() => datosStaff(), [])
  const [sg, setSg] = useState(getSegundo)
  const guardar = (patch) => setSg(updateSegundo(patch))
  const [pestana, setPestana] = useState('antes')
  const opp = getOpponents()
  const partidosOrden = [...d.matches].sort((a, b) => (a.date < b.date ? -1 : 1))
  const [matchId, setMatchId] = useState(() => (partidosOrden.find((m) => m.date >= d.hoy) || partidosOrden[partidosOrden.length - 1])?.id || '')
  const match = d.matches.find((m) => m.id === matchId)
  const rival = match ? opp.find((o) => o.id === match.opponentId) : null
  const nombre = (id) => d.players.find((p) => p.id === id)?.nombre || '—'
  const convocados = (match?.convocatoria?.jugadores || []).map((id) => d.players.find((p) => p.id === id)).filter(Boolean)
  const lista = convocados.length ? convocados : d.players
  return (
    <div>
      <PageHeader icon={ClipboardCheck} title="Segundo entrenador" hint="Hoja de banquillo, ABP, checklist, notas del partido, guion del descanso, rival en directo, rotaciones, 5x4, saques del portero, penaltis, acuerdos y vestuario. Opcional." >
        <select value={matchId} onChange={(e) => setMatchId(e.target.value)} style={{ width: 'auto' }} aria-label="Partido">
          {partidosOrden.map((m) => <option key={m.id} value={m.id}>{m.date} · {opp.find((o) => o.id === m.opponentId)?.name || 'rival'}</option>)}
        </select>
      </PageHeader>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {PESTANAS.map(([id, l]) => <button key={id} type="button" className={`chip${pestana === id ? ' is-active' : ''}`} onClick={() => setPestana(id)}>{l}</button>)}
      </div>
      {!match && pestana !== 'semana' && pestana !== 'estadistica' && <p className="muted">No hay partidos en el calendario.</p>}
      {match && pestana === 'antes' && <Antes {...{ d, sg, guardar, match, rival, lista, nombre }} />}
      {match && pestana === 'partido' && <Partido {...{ d, sg, guardar, match, lista, nombre }} />}
      {pestana === 'semana' && <Semana {...{ d, sg, guardar }} />}
      {pestana === 'estadistica' && <Estadistica {...{ d, sg }} />}
    </div>
  )
}

function SelectJugador({ value, onChange, lista, label }) {
  return <select value={value || ''} onChange={(e) => onChange(e.target.value)} style={{ width: 'auto' }} aria-label={label}><option value="">—</option>{lista.map((p) => <option key={p.id} value={p.id}>{p.dorsal != null && p.dorsal !== '' ? `${p.dorsal} ` : ''}{p.nombre}</option>)}</select>
}

function Antes({ d, sg, guardar, match, rival, lista }) {
  const rot = sg.rotacion[match.id] || { bloques: [], defensaFinal: [] }
  const setRot = (r) => guardar({ rotacion: { ...sg.rotacion, [match.id]: r } })
  const hoja = hojaBanquillo({ match, rival: rival?.name, players: d.players, abp: sg.abp, rotacion: rot, ciclo: Number(d.org.cicloAmarillas) || 5, scouting: rival?.scouting })
  const base = sg.checklistBase || CHECKLIST_BASE
  const marcados = sg.checklist[match.id] || {}
  const ensayo = sugerenciaEnsayoAbp(match, getSesiones())
  const contraRival = useMemo(() => {
    const t = [rival?.scouting?.sistemaJuego, rival?.scouting?.puntosFuertes, rival?.scouting?.abp, ...(rival?.scouting?.highlights || [])].filter(Boolean).join(' ')
    return t ? buscarTareas(getTareas(), t, { max: 5 }) : []
  }, [rival])
  const [nuevoItem, setNuevoItem] = useState('')
  function anadirEnsayo() {
    const s = ensayo.sesion
    saveSesion({ ...s, bloques: [...(s.bloques || []), { id: uid(), nombre: 'Ensayo de ABP del partido', contenido: 'ABP', momento: 'Principal', minutos: 10, objetivo: 'Ensayar las ABP previstas (Segundo entrenador → responsables)', pautas: [], observaciones: '' }] })
    guardar({})
  }
  return (
    <div>
      <section className="card" style={{ marginTop: 0 }}>
        <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>Hoja de banquillo · {hoja.titulo}</h3><button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}><Printer size={13} /> Imprimir</button></div>
        <div className="grid cols-2 hoja-banquillo">
          <div>
            <p><strong>Inicial:</strong> {hoja.inicial.join(', ') || 'sin definir (Jornada)'}</p>
            <p><strong>Convocados:</strong> {hoja.convocados.join(', ') || '—'}</p>
            {hoja.bloques.length > 0 && <><strong>Rotación por bloques</strong><ul className="plain-list">{hoja.bloques.map((b) => <li key={b}>{b}</li>)}</ul></>}
            {hoja.defensaFinal.length > 0 && <p><strong>Defender el final:</strong> {hoja.defensaFinal.join(', ')}</p>}
            {hoja.amarillasRiesgo.length > 0 && <p className="neg"><strong>A una amarilla de sanción:</strong> {hoja.amarillasRiesgo.join(', ')}</p>}
          </div>
          <div>
            {hoja.abp.map((a) => <p key={a.label} style={{ margin: '2px 0' }}><strong>{a.label}:</strong> {a.roles.join(' · ')}</p>)}
            {hoja.rival.length > 0 && <><strong>Rival</strong><ul className="plain-list">{hoja.rival.map((x) => <li key={x}>{x}</li>)}</ul></>}
          </div>
        </div>
      </section>
      <div className="grid cols-2">
        <section className="card">
          <h3 className="card-title">Responsables de ABP</h3>
          {ABP_ROLES.map((r) => (
            <div key={r.id} style={{ marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>{r.label}</strong>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{r.roles.map((rol) => <label key={rol} className="row" style={{ gap: 4, fontSize: 12.5 }}>{rol} <SelectJugador value={sg.abp[r.id]?.[rol]} lista={lista} label={`${r.label} ${rol}`} onChange={(v) => guardar({ abp: { ...sg.abp, [r.id]: { ...(sg.abp[r.id] || {}), [rol]: v } } })} /></label>)}</div>
            </div>
          ))}
          <div className="row" style={{ gap: 6 }}><button type="button" className="btn btn-ghost btn-sm" onClick={() => abrirPizarra('SE')}><Presentation size={13} /> SE en la pizarra</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => abrirPizarra('SBC')}><Presentation size={13} /> SBC en la pizarra</button></div>
          {ensayo && <p style={{ fontSize: 13 }} className={ensayo.tiene ? 'pos' : ''}>{ensayo.texto} {!ensayo.tiene && <button type="button" className="link-btn" onClick={anadirEnsayo}>Añadir 10' de ensayo</button>}</p>}
        </section>
        <section className="card">
          <h3 className="card-title">Checklist del día de partido</h3>
          {base.map((it) => <label key={it} className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={!!marcados[it]} onChange={() => guardar({ checklist: { ...sg.checklist, [match.id]: { ...marcados, [it]: !marcados[it] } } })} />{it}</label>)}
          <div className="row" style={{ gap: 6, marginTop: 6 }}><input type="text" value={nuevoItem} onChange={(e) => setNuevoItem(e.target.value)} placeholder="Añadir a la lista (para todos los partidos)" style={{ flex: 1 }} aria-label="Nuevo elemento" /><button type="button" className="btn btn-ghost btn-sm" disabled={!nuevoItem.trim()} onClick={() => { guardar({ checklistBase: [...base, nuevoItem.trim()] }); setNuevoItem('') }}><Plus size={13} /></button></div>
        </section>
        <section className="card">
          <h3 className="card-title">Rotación por bloques y final del partido</h3>
          {rot.bloques.map((b, i) => (
            <div key={i} className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <input type="text" value={b.nombre} onChange={(e) => setRot({ ...rot, bloques: rot.bloques.map((x, k) => (k === i ? { ...x, nombre: e.target.value } : x)) })} style={{ width: 90 }} aria-label="Nombre del bloque" />
              <input type="number" value={b.minutos} onChange={(e) => setRot({ ...rot, bloques: rot.bloques.map((x, k) => (k === i ? { ...x, minutos: Number(e.target.value) } : x)) })} style={{ width: 60 }} aria-label="Minutos" title="Minutos" />
              {lista.map((p) => <label key={p.id} className="row" style={{ gap: 2, fontSize: 12 }}><input type="checkbox" checked={b.jugadores.includes(p.id)} onChange={() => setRot({ ...rot, bloques: rot.bloques.map((x, k) => (k === i ? { ...x, jugadores: x.jugadores.includes(p.id) ? x.jugadores.filter((j) => j !== p.id) : [...x.jugadores, p.id] } : x)) })} />{p.dorsal ?? p.nombre.split(' ')[0]}</label>)}
            </div>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRot({ ...rot, bloques: [...rot.bloques, { nombre: `Bloque ${rot.bloques.length + 1}`, minutos: 3, jugadores: [] }] })}><Plus size={13} /> Bloque</button>
          <p style={{ fontSize: 13, marginBottom: 2 }}>Quinteto para defender el final:</p>
          <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{lista.map((p) => <label key={p.id} className="row" style={{ gap: 2, fontSize: 12 }}><input type="checkbox" checked={(rot.defensaFinal || []).includes(p.id)} onChange={() => setRot({ ...rot, defensaFinal: (rot.defensaFinal || []).includes(p.id) ? rot.defensaFinal.filter((x) => x !== p.id) : [...(rot.defensaFinal || []), p.id] })} />{p.nombre.split(' ')[0]}</label>)}</div>
        </section>
        <section className="card">
          <h3 className="card-title">5x4 propio y defensa del 4x5</h3>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 13 }}>
            <label className="row" style={{ gap: 4 }}>Portero-jugador <SelectJugador value={sg.cincoXcuatro.portero} lista={lista} label="Portero-jugador" onChange={(v) => guardar({ cincoXcuatro: { ...sg.cincoXcuatro, portero: v } })} /></label>
            <select value={sg.cincoXcuatro.sistema || ''} onChange={(e) => guardar({ cincoXcuatro: { ...sg.cincoXcuatro, sistema: e.target.value } })} style={{ width: 'auto' }} aria-label="Sistema 5x4"><option value="">Sistema</option><option>3-2</option><option>2-1-2</option></select>
          </div>
          <input type="text" value={sg.cincoXcuatro.perdida || ''} onChange={(e) => guardar({ cincoXcuatro: { ...sg.cincoXcuatro, perdida: e.target.value } })} placeholder="Si perdemos el balón: quién vuelve a la portería" style={{ width: '100%', marginTop: 6 }} aria-label="Plan tras pérdida en 5x4" />
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 13, marginTop: 8 }}>
            <select value={sg.cuatroXcinco.sistema || ''} onChange={(e) => guardar({ cuatroXcinco: { ...sg.cuatroXcinco, sistema: e.target.value } })} style={{ width: 'auto' }} aria-label="Defensa del 4x5"><option value="">Defensa del 4x5</option><option>Rombo (1-2-1)</option><option>Cuadrado (2-2)</option></select>
            <label className="row" style={{ gap: 4 }}>Segundo palo <SelectJugador value={sg.cuatroXcinco.segundoPalo} lista={lista} label="Vigilancia del segundo palo" onChange={(v) => guardar({ cuatroXcinco: { ...sg.cuatroXcinco, segundoPalo: v } })} /></label>
          </div>
          <input type="text" value={sg.cuatroXcinco.robar || ''} onChange={(e) => guardar({ cuatroXcinco: { ...sg.cuatroXcinco, robar: e.target.value } })} placeholder="Cuándo saltar a robar" style={{ width: '100%', marginTop: 6 }} aria-label="Cuándo saltar a robar" />
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => abrirPizarra('5x4')}><Presentation size={13} /> 5x4 en la pizarra</button>
        </section>
        <section className="card">
          <h3 className="card-title">Ejercicios para entrenar contra este rival</h3>
          {contraRival.length ? <ul className="plain-list">{contraRival.map((x) => <li key={x.tarea.id}>{x.tarea.nombre} <span className="muted">· {x.razones[0] || ''}</span></li>)}</ul> : <p className="muted" style={{ fontSize: 13 }}>Completa el scouting del rival (Rivales) para buscar tareas de tu banco que lo reproduzcan.</p>}
        </section>
        <section className="card">
          <h3 className="card-title">La pista y el árbitro</h3>
          <textarea rows={2} value={sg.pistas[match.opponentId] || ''} onChange={(e) => guardar({ pistas: { ...sg.pistas, [match.opponentId]: e.target.value } })} placeholder="Pista: medidas, suelo, bote, techo, distancia del banquillo…" style={{ width: '100%', fontFamily: 'inherit' }} aria-label="Notas de la pista" />
          <ArbitroNotas sg={sg} guardar={guardar} />
        </section>
      </div>
    </div>
  )
}

function ArbitroNotas({ sg, guardar }) {
  const [arb, setArb] = useState('')
  return (
    <div style={{ marginTop: 6 }}>
      <input type="text" value={arb} onChange={(e) => setArb(e.target.value)} placeholder="Árbitro (nombre)" style={{ width: '100%' }} aria-label="Árbitro" list="arbitros-lista" />
      <datalist id="arbitros-lista">{Object.keys(sg.arbitros).map((a) => <option key={a} value={a} />)}</datalist>
      {arb.trim() && <textarea rows={2} value={sg.arbitros[arb.trim()] || ''} onChange={(e) => guardar({ arbitros: { ...sg.arbitros, [arb.trim()]: e.target.value } })} placeholder="Cómo pita: contacto, 4 segundos, faltas… (privado)" style={{ width: '100%', fontFamily: 'inherit', marginTop: 4 }} aria-label="Notas del árbitro" />}
    </div>
  )
}

function Partido({ d, sg, guardar, match, lista, nombre }) {
  const notas = sg.notas[match.id] || []
  const [nota, setNota] = useState({ categoria: 'Defensa', texto: '', parte: 1, minuto: '' })
  const eventos = sg.rival[match.id] || []
  const amarillas = sg.amarillas[match.id] || []
  const saques = sg.saques[match.id] || []
  const [minuto, setMinuto] = useState(0)
  const rot = sg.rotacion[match.id] || { bloques: [] }
  const bloque = bloqueActual(rot.bloques, minuto * 60)
  const enPista = match.banquillo?.pista?.enPista || []
  const enRiesgo = amarillasEnPista({ enPista, amarillas, players: d.players })
  const guion = guionDescanso({ notas, parte: nota.parte, marcador: match.banquillo?.pista?.marcador || null })
  const [pen, setPen] = useState({ equipo: 'propio', lanzador: '', lado: 'izquierda', gol: true })
  const addRival = (ev) => guardar({ rival: { ...sg.rival, [match.id]: [...eventos, ev] } })
  const addSaque = (s) => guardar({ saques: { ...sg.saques, [match.id]: [...saques, s] } })
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Notas rápidas</h3>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{CATEGORIAS_NOTA.map((c) => <button key={c} type="button" className={`chip${nota.categoria === c ? ' is-active' : ''}`} onClick={() => setNota({ ...nota, categoria: c })}>{c}</button>)}</div>
        <form className="row" style={{ gap: 6, marginTop: 6 }} onSubmit={(e) => { e.preventDefault(); if (!nota.texto.trim()) return; guardar({ notas: { ...sg.notas, [match.id]: [...notas, { id: uid(), ...nota, texto: nota.texto.trim() }] } }); setNota({ ...nota, texto: '', minuto: '' }) }}>
          <select value={nota.parte} onChange={(e) => setNota({ ...nota, parte: Number(e.target.value) })} style={{ width: 'auto' }} aria-label="Parte"><option value={1}>1.ª</option><option value={2}>2.ª</option></select>
          <input type="number" value={nota.minuto} onChange={(e) => setNota({ ...nota, minuto: e.target.value })} placeholder="min" style={{ width: 60 }} aria-label="Minuto" />
          <input type="text" value={nota.texto} onChange={(e) => setNota({ ...nota, texto: e.target.value })} placeholder="Ej. el pívot recibe solo" style={{ flex: 1 }} aria-label="Nota" />
          <button type="submit" className="btn btn-primary btn-sm">Anotar</button>
        </form>
        {notas.slice(-6).reverse().map((n) => <p key={n.id} style={{ fontSize: 12.5, margin: '2px 0' }}><span className="banco-chip">{n.categoria}</span> {n.parte}.ª {n.minuto ? `${n.minuto}'` : ''} · {n.texto}</p>)}
        <h4 className="pc-vistazo__h">Guion del descanso ({nota.parte}.ª parte)</h4>
        <pre className="texto-listo">{guion.texto}</pre>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => guardar({ acuerdos: [...sg.acuerdos, ...guion.puntos.map((p) => ({ id: uid(), fecha: match.date, texto: p.ejemplo, origen: 'descanso' }))] })}>Guardar como acuerdos para revisar</button>
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Rival en directo</h3>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{['3-1', '4-0', '2-2', '1-2-1 (def.)', '1-1-2 (def.)', 'Individual', '5x4'].map((s) => <button key={s} type="button" className="chip" onClick={() => addRival({ tipo: 'sistema', valor: s })}>{s}</button>)}</div>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 6 }}>{['izquierda', 'derecha'].flatMap((lado) => ['nada', 'tiro', 'gol'].map((res) => <button key={lado + res} type="button" className="chip" onClick={() => addRival({ tipo: 'abp', lado, resultado: res })}>ABP {lado} · {res}</button>))}</div>
        <p style={{ fontSize: 13 }}>{resumenRival(eventos).texto || 'Sin anotaciones.'}</p>
        <h4 className="pc-vistazo__h">Amarillas de este partido</h4>
        <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{lista.map((p) => <button key={p.id} type="button" className={`chip${amarillas.includes(p.id) ? ' is-active' : ''}`} onClick={() => guardar({ amarillas: { ...sg.amarillas, [match.id]: amarillas.includes(p.id) ? amarillas.filter((x) => x !== p.id) : [...amarillas, p.id] } })}>{p.nombre.split(' ')[0]}</button>)}</div>
        {enRiesgo.length > 0 && <p className="aviso aviso--alta" style={{ margin: '6px 0' }}>En pista con amarilla: {enRiesgo.join(', ')}. Cuidado con los duelos ante jugadores desequilibrantes.</p>}
        {rot.bloques.length > 0 && (
          <>
            <h4 className="pc-vistazo__h">Bloque de rotación</h4>
            <label className="row" style={{ gap: 6, fontSize: 13 }}>Minuto de juego <input type="number" min={0} max={40} value={minuto} onChange={(e) => setMinuto(Number(e.target.value))} style={{ width: 70 }} /></label>
            {bloque && <p style={{ fontSize: 13 }}>Toca <strong>{bloque.actual.nombre}</strong> ({bloque.actual.jugadores.map(nombre).join(', ')}); después {bloque.siguiente.nombre}.</p>}
          </>
        )}
      </section>
      <section className="card">
        <h3 className="card-title">Saques del portero</h3>
        {['propio', 'rival'].map((equipo) => (
          <div key={equipo} style={{ marginBottom: 8 }}>
            <strong style={{ fontSize: 13 }}>{equipo === 'propio' ? 'Nuestro portero' : 'Portero rival'}</strong>
            <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>{['corto', 'largo'].flatMap((dist) => ['izquierda', 'centro', 'derecha'].map((lado) => <button key={dist + lado} type="button" className="chip" onClick={() => addSaque({ equipo, distancia: dist, lado })}>{dist} {lado}</button>))}
              <button type="button" className="chip" onClick={() => { const ult = [...saques].reverse().find((s) => s.equipo === equipo); if (ult) guardar({ saques: { ...sg.saques, [match.id]: saques.map((s) => (s === ult ? { ...s, perdido: true } : s)) } }) }}>último: perdido</button></div>
            {(() => { const r = resumenSaques(saques, equipo); return r.total ? <p className="muted" style={{ fontSize: 12.5, margin: '2px 0' }}>{r.total} saques: {r.corto} cortos, {r.largo} largos · {r.lados.map(([l, n]) => `${l} ${n}`).join(', ')} · {r.perdidosPct} % perdidos</p> : null })()}
          </div>
        ))}
      </section>
      <section className="card">
        <h3 className="card-title">Penaltis y dobles penaltis</h3>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={pen.equipo} onChange={(e) => setPen({ ...pen, equipo: e.target.value })} style={{ width: 'auto' }} aria-label="Equipo"><option value="propio">Nuestro</option><option value="rival">Rival</option></select>
          <input type="text" value={pen.lanzador} onChange={(e) => setPen({ ...pen, lanzador: e.target.value })} placeholder="Lanzador (nombre o dorsal)" style={{ width: 160 }} aria-label="Lanzador" />
          <select value={pen.lado} onChange={(e) => setPen({ ...pen, lado: e.target.value })} style={{ width: 'auto' }} aria-label="Lado">{['izquierda', 'centro', 'derecha'].map((l) => <option key={l}>{l}</option>)}</select>
          <label className="row" style={{ gap: 4, fontSize: 13 }}><input type="checkbox" checked={pen.gol} onChange={(e) => setPen({ ...pen, gol: e.target.checked })} /> Gol</label>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!pen.lanzador.trim()} onClick={() => { guardar({ penaltis: [...sg.penaltis, { ...pen, fecha: match.date, rival: getOpponents().find((o) => o.id === match.opponentId)?.name || '' }] }); setPen({ ...pen, lanzador: '' }) }}>Anotar</button>
        </div>
        <p className="muted" style={{ fontSize: 12.5 }}>El resumen por lanzador y lado está en Estadística.</p>
      </section>
    </div>
  )
}

function Semana({ d, sg, guardar }) {
  const pendientes = getPendientes().filter((t) => t.estado !== 'hecha').slice(0, 12)
  const [, refrescar] = useState(0)
  const [pid, setPid] = useState(d.players[0]?.id || '')
  const p = d.players.find((x) => x.id === pid)
  const reparto = repartoTemporada({ players: d.players, partidos: getPartidosNpa() })
  const filaP = reparto.filas.find((f) => f.player.id === pid)
  const guion = p ? guionConversacion({ nombre: p.nombre, minutos: filaP?.pct || 0, objetivos: (p.objetivos || []).filter((o) => o.estado === 'en_curso').map((o) => o.texto) }) : null
  const [notaCharla, setNotaCharla] = useState('')
  const [acuerdo, setAcuerdo] = useState('')
  const acuerdos = revisarAcuerdos(sg.acuerdos, getSesiones())
  const termo = termometro(sg.termometro)
  const [nivel, setNivel] = useState(3)
  const menos = seguimientoMenosMinutos(reparto.filas, sg.charlas)
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Reparto de tareas del cuerpo técnico</h3>
        {pendientes.length ? pendientes.map((t) => (
          <div key={t.id} className="row" style={{ gap: 6, fontSize: 13, margin: '3px 0' }}>
            <span style={{ flex: 1 }}>{t.titulo}{t.fecha ? <span className="muted"> · {t.fecha}</span> : null}</span>
            <select value={t.responsable || ''} onChange={(e) => { updatePendiente(t.id, { responsable: e.target.value }); refrescar((x) => x + 1) }} style={{ width: 'auto' }} aria-label={`Responsable de ${t.titulo}`}><option value="">Sin asignar</option>{['Primer entrenador', 'Segundo entrenador', 'Preparador físico', 'Analista', 'Fisio', 'Delegado'].map((r) => <option key={r}>{r}</option>)}</select>
          </div>
        )) : <p className="muted">No hay tareas pendientes (Mi Nexo).</p>}
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Charla individual</h3>
        <select value={pid} onChange={(e) => setPid(e.target.value)} style={{ width: 'auto' }} aria-label="Jugador">{d.players.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        {guion && <><p style={{ fontSize: 13 }}>{filaP ? `${filaP.pct} % de minutos · ${filaP.jugados} partidos jugados.` : ''}</p><ul className="plain-list">{guion.preguntas.map((q) => <li key={q}>{q}</li>)}</ul></>}
        <div className="row" style={{ gap: 6 }}><input type="text" value={notaCharla} onChange={(e) => setNotaCharla(e.target.value)} placeholder="Qué se habló (privado)" style={{ flex: 1 }} aria-label="Resumen de la charla" /><button type="button" className="btn btn-secondary btn-sm" disabled={!notaCharla.trim()} onClick={() => { guardar({ charlas: [...sg.charlas, { playerId: pid, fecha: d.hoy, nota: notaCharla.trim() }] }); setNotaCharla('') }}>Registrar</button></div>
      </section>
      <section className="card">
        <h3 className="card-title">Lo acordado y si se trabajó</h3>
        <div className="row" style={{ gap: 6 }}><input type="text" value={acuerdo} onChange={(e) => setAcuerdo(e.target.value)} placeholder="Ej. cerrar la línea de pase al pívot" style={{ flex: 1 }} aria-label="Nuevo acuerdo" /><button type="button" className="btn btn-secondary btn-sm" disabled={!acuerdo.trim()} onClick={() => { guardar({ acuerdos: [...sg.acuerdos, { id: uid(), fecha: d.hoy, texto: acuerdo.trim(), origen: 'semana' }] }); setAcuerdo('') }}>Añadir</button></div>
        {acuerdos.slice(-10).reverse().map((a) => <p key={a.id} style={{ fontSize: 13, margin: '3px 0' }} className={a.trabajadoEn ? 'pos' : ''}>{a.trabajadoEn ? `✓ Trabajado el ${a.trabajadoEn}` : '· Pendiente de trabajar'} — {a.texto} <span className="muted">({a.origen}, {a.fecha})</span></p>)}
      </section>
      <section className="card">
        <h3 className="card-title">Vestuario (privado)</h3>
        <div className="row" style={{ gap: 6, alignItems: 'center', fontSize: 13 }}>Ambiente hoy {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={`chip${nivel === n ? ' is-active' : ''}`} onClick={() => setNivel(n)}>{n}</button>)}<button type="button" className="btn btn-secondary btn-sm" onClick={() => guardar({ termometro: [...sg.termometro, { fecha: d.hoy, nivel }] })}>Guardar</button></div>
        {termo && <p style={{ fontSize: 13 }}>Media reciente {termo.media}/5 · {termo.tendencia > 0 ? 'mejorando' : termo.tendencia < 0 ? 'empeorando' : 'estable'}</p>}
        <h4 className="pc-vistazo__h">Los que menos juegan</h4>
        {menos.length ? menos.map((m) => <p key={m.player.id} style={{ fontSize: 13, margin: '3px 0' }}>{m.texto}</p>) : <p className="muted" style={{ fontSize: 13 }}>Nadie por debajo del 25 % de minutos ni con dos partidos seguidos sin jugar.</p>}
      </section>
    </div>
  )
}

function Estadistica({ d, sg }) {
  const partidos = useMemo(() => getPartidosNpa(), [])
  const pyt = useMemo(() => parejasYTrios(partidos), [partidos])
  const sup = superioridades(partidos)
  const pens = resumenPenaltis(sg.penaltis)
  const todosSaques = Object.values(sg.saques).flat()
  const fila = (g) => <tr key={g.jugadores.join()}><td>{g.jugadores.join(' + ')}</td><td className="num">{g.minutos}'</td><td className="num">{g.gf}-{g.gc}</td><td className="num">{g.por40 > 0 ? '+' : ''}{g.por40}</td></tr>
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Parejas y tríos que funcionan</h3>
        <p className="muted" style={{ fontSize: 12.5 }}>Con al menos 10' juntos en pista (Quinteto). +/− por 40'.</p>
        {pyt.parejas.length ? (
          <>
            <table className="eval-table ib-tabla"><thead><tr><th>Pareja</th><th>Min</th><th>Goles</th><th>±/40'</th></tr></thead><tbody>{pyt.parejas.slice(0, 8).map(fila)}</tbody></table>
            <table className="eval-table ib-tabla" style={{ marginTop: 8 }}><thead><tr><th>Trío</th><th>Min</th><th>Goles</th><th>±/40'</th></tr></thead><tbody>{pyt.trios.slice(0, 6).map(fila)}</tbody></table>
          </>
        ) : <p className="muted">Hacen falta las rotaciones de Quinteto.</p>}
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">5x4 y 4x5 (temporada)</h3>
        {Object.keys(sup.fases || {}).length ? Object.entries(sup.fases).map(([k, v]) => <p key={k} style={{ fontSize: 13, margin: '2px 0' }}>{k}: {v.favor} a favor · {v.contra} en contra</p>) : <p className="muted">Sin datos de superioridades en Quinteto.</p>}
        <h4 className="pc-vistazo__h">Penaltis y dobles penaltis</h4>
        {pens.length ? pens.map((p) => <p key={p.lanzador} style={{ fontSize: 13, margin: '2px 0' }}>{p.lanzador}: {p.goles}/{p.tiros} ({p.pct} %) · suele tirar a la {p.ladoFavorito}</p>) : <p className="muted" style={{ fontSize: 13 }}>Anótalos en «En el partido».</p>}
        <h4 className="pc-vistazo__h">Saques del portero (todos los partidos)</h4>
        {['propio', 'rival'].map((e) => { const r = resumenSaques(todosSaques, e); return r.total ? <p key={e} style={{ fontSize: 13, margin: '2px 0' }}>{e === 'propio' ? 'Nuestro' : 'Rivales'}: {r.total} saques · {r.corto} cortos / {r.largo} largos · {r.perdidosPct} % perdidos</p> : null })}
      </section>
    </div>
  )
}
