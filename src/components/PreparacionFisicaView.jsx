import { useMemo, useState } from 'react'
import { Dumbbell, Copy, Upload, Plus } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getEvaluacionTests, saveEvaluacionTests, getEvaluacionSesiones, getMaterial, getTareas, getPrepFisica, updatePrepFisica, getPartidosNpa } from '../db.js'
import { historialJugador } from '../evaluaciones.js'
import { analizarBanco } from '../tareasConocimiento.js'
import { turnos, sugerenciasTurnos } from '../futsalPro.js'
import { datosStaff } from './staffDatos.js'
import {
  TESTS_PF, avisosTests, asimetria, madurez, hidratacion, cargaPartido, PROTOCOLOS_POST, dobleCompeticion, tendenciasBienestar,
  molestiasRecurrentes, periodosRiesgo, OBJETIVO_MD, cargaSesionEstimada, compararConObjetivo, materialSesion, leerCsvCarga,
  cargaExternaSemana, comparativaTemporada, faseCiclo, FASES_READAPTACION, estadoReadaptacion, informeMedico, informeTrimestral,
  CALENTAMIENTOS_MD, RUTINAS_PREVENCION, OBJETIVOS_GIMNASIO, sesionGimnasio, PERFIL_PUESTO, PF_PORTERO, NUTRICION, PILDORAS, pildoraDeLaSemana,
} from '../prepFisica.js'

const sumar = (iso, n) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const PESTANAS = [['semana', 'Semana'], ['tests', 'Tests y crecimiento'], ['gimnasio', 'Gimnasio y prevención'], ['readaptacion', 'Readaptación'], ['datos', 'Datos e informes'], ['habitos', 'Hábitos']]
const copiar = (t) => navigator.clipboard?.writeText(t)

// Preparación física: todo lo del PF en un sitio. Cada bloque es una ayuda
// que se puede ignorar; nada bloquea el resto de Nexo.
export default function PreparacionFisicaView() {
  const d = useMemo(() => datosStaff(), [])
  const [pestana, setPestana] = useState('semana')
  const [pf, setPf] = useState(getPrepFisica)
  const guardar = (patch) => setPf(updatePrepFisica(patch))
  return (
    <div>
      <PageHeader icon={Dumbbell} title="Preparación física" hint="Ayudas para planificar cargas, tests, gimnasio, prevención y readaptación. Orientan; no diagnostican. Ante dolor o lesión, valoración del fisio o del médico." />
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
        {PESTANAS.map(([id, l]) => <button key={id} type="button" className={`chip${pestana === id ? ' is-active' : ''}`} onClick={() => setPestana(id)}>{l}</button>)}
      </div>
      {pestana === 'semana' && <Semana d={d} pf={pf} guardar={guardar} />}
      {pestana === 'tests' && <Tests d={d} pf={pf} guardar={guardar} />}
      {pestana === 'gimnasio' && <Gimnasio d={d} pf={pf} guardar={guardar} />}
      {pestana === 'readaptacion' && <Readaptacion d={d} pf={pf} guardar={guardar} />}
      {pestana === 'datos' && <Datos d={d} pf={pf} guardar={guardar} />}
      {pestana === 'habitos' && <Habitos d={d} pf={pf} guardar={guardar} />}
    </div>
  )
}

function Semana({ d, pf, guardar }) {
  const tests = getEvaluacionTests()
  const evals = getEvaluacionSesiones()
  const ultimo = [...d.partidos].sort((a, b) => (a.date < b.date ? -1 : 1)).pop()
  const carga = cargaPartido(ultimo, d.players)
  const grupos = ['recuperacion', 'normal', 'compensatorio'].map((g) => ({ g, js: carga.filter((c) => c.grupo === g) })).filter((x) => x.js.length)
  const avisos = [
    ...avisosTests(tests, evals, d.players).map((a) => a.texto),
    ...tendenciasBienestar(d.bienestar, d.players, d.hoy).map((a) => a.texto),
    ...molestiasRecurrentes({ bienestar: d.bienestar, injuries: d.injuries, players: d.players, hoy: d.hoy }).map((a) => a.texto),
    ...dobleCompeticion({ matches: d.matches, movs: d.movs, players: d.players, hoy: d.hoy }).map((a) => a.texto),
    ...periodosRiesgo(d.sesiones.map((s) => s.fecha).filter(Boolean), d.hoy).map((a) => a.texto),
    ...sugerenciasTurnos(turnos(getPartidosNpa(), d.players)).map((s) => `Turnos: ${s.texto}`),
  ]
  const mapa = useMemo(() => analizarBanco(getTareas()), [])
  const proximas = d.sesiones.filter((s) => s.fecha >= d.hoy && s.fecha <= sumar(d.hoy, 7)).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  const inventario = getMaterial()
  // Misma semana de la temporada pasada (suma de RPE × 60 como aproximación de la carga).
  const semanaCarga = (desde) => d.bienestar.filter((b) => b.fecha >= desde && b.fecha <= sumar(desde, 6) && b.rpe != null).reduce((s, b) => s + b.rpe * 60, 0)
  const comp = comparativaTemporada(semanaCarga(sumar(d.hoy, -6)), semanaCarga(sumar(d.hoy, -370)))
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Avisos de la semana</h3>
        {avisos.length ? avisos.slice(0, 14).map((a) => <p key={a} className="aviso" style={{ margin: '4px 0' }}>{a}</p>) : <p className="muted">Sin avisos: nada fuera de lo normal en tests, bienestar, molestias ni calendario.</p>}
        {comp && <p className="muted" style={{ fontSize: 12.5 }}>{comp.texto}</p>}
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Después del último partido {ultimo ? `(${ultimo.date})` : ''}</h3>
        {grupos.length ? grupos.map(({ g, js }) => (
          <div key={g} style={{ marginBottom: 8 }}>
            <strong style={{ fontSize: 13 }}>{PROTOCOLOS_POST[g].titulo}</strong>
            <p className="muted" style={{ fontSize: 12.5, margin: '2px 0' }}>{PROTOCOLOS_POST[g].texto}</p>
            <p style={{ fontSize: 13, margin: 0 }}>{js.map((c) => `${c.player.nombre} (${c.minutos}')`).join(', ')}</p>
          </div>
        )) : <p className="muted">Importa partidos de Quinteto para ver los minutos de cada jugador.</p>}
      </section>
      <section className="card">
        <h3 className="card-title">Sesiones de los próximos 7 días frente al objetivo del día</h3>
        {proximas.length ? proximas.map((s) => {
          const md = pf.md[s.fecha] || ''
          const est = cargaSesionEstimada(s.bloques || [], mapa)
          const comparacion = compararConObjetivo(md, est)
          const mat = materialSesion((s.bloques || []).map((b) => mapa.get(b.tareaId)).filter(Boolean), inventario)
          return (
            <div key={s.id} className="pf-sesion">
              <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <strong>{s.fecha}</strong><span>{s.titulo || 'Sesión'}</span>
                <select value={md} onChange={(e) => guardar({ md: { ...pf.md, [s.fecha]: e.target.value } })} aria-label="Día del microciclo" style={{ width: 'auto' }}>
                  <option value="">Día del microciclo…</option>{Object.keys(OBJETIVO_MD).map((k) => <option key={k}>{k}</option>)}
                </select>
                {est && <span className="muted" style={{ fontSize: 12 }}>{est.minutos}' · exigencia {['', 'baja', 'media', 'alta'][est.nivel]}</span>}
              </div>
              {comparacion && <p style={{ fontSize: 13, margin: '4px 0' }} className={comparacion.dif === 0 ? 'pos' : ''}>{comparacion.texto}</p>}
              {md && CALENTAMIENTOS_MD[md] && <p className="muted" style={{ fontSize: 12.5, margin: '2px 0' }}>Calentamiento tipo {md}: {CALENTAMIENTOS_MD[md].join(' · ')}</p>}
              {mat.length > 0 && <p className="muted" style={{ fontSize: 12.5, margin: '2px 0' }}>Material: {mat.map((m) => `${m.material}${m.enInventario ? '' : ' (no está en tu inventario)'}`).join(', ')}</p>}
            </div>
          )
        }) : <p className="muted">No hay sesiones planificadas esta semana (Tareas → Sesiones).</p>}
      </section>
    </div>
  )
}

function Tests({ d, pf, guardar }) {
  const [tests, setTests] = useState(getEvaluacionTests)
  const evals = getEvaluacionSesiones()
  const faltan = TESTS_PF.filter((t) => !tests.some((x) => x.id === t.id))
  const ult = (id, p) => historialJugador(evals, id, p.id).pop()?.valor
  const [peso, setPeso] = useState({ playerId: '', pre: '', post: '' })
  const h = hidratacion(Number(peso.pre), Number(peso.post))
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Tests</h3>
        <p className="muted" style={{ fontSize: 13 }}>Se registran en Bienestar y carga → Evaluaciones físicas. Aquí ves avisos, asimetrías y crecimiento.</p>
        {faltan.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => { const n = [...tests, ...faltan]; saveEvaluacionTests(n); setTests(n) }}><Plus size={13} /> Añadir tests de PF: {faltan.map((t) => t.nombre).join(', ')}</button>}
        <h4 className="pc-vistazo__h">Asimetrías (salto a una pierna)</h4>
        {d.players.map((p) => { const a = asimetria(ult('cmjIzq', p), ult('cmjDer', p)); return a && <p key={p.id} style={{ fontSize: 13, margin: '2px 0' }}>{p.nombre}: {a.pct} % · pierna más débil {a.debil || '—'} {a.nivel !== 'normal' && <strong className={a.nivel === 'alta' ? 'neg' : ''}>({a.nivel === 'alta' ? 'alta: trabajo unilateral' : 'vigilar'})</strong>}</p> })}
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Maduración (categorías de formación)</h3>
        <p className="muted" style={{ fontSize: 12.5 }}>Necesita la fecha de nacimiento (ficha del jugador) y la altura (test «Altura»).</p>
        <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th><th>Edad</th><th>Años al estirón</th><th>Etapa</th></tr></thead>
          <tbody>{d.players.map((p) => { const m = madurez({ fechaNacimiento: p.fechaNacimiento, alturaCm: ult('altura', p), fecha: d.hoy, sexo: p.sexo === 'F' ? 'F' : 'M' }); return m && <tr key={p.id} title={m.consejo}><td>{p.nombre}</td><td className="num">{m.edad}</td><td className="num">{m.offset}</td><td>{m.etapa}</td></tr> })}</tbody></table>
        <p className="muted" style={{ fontSize: 11.5 }}>Ecuación de Moore (2015), error de ±1 año. Pasa el ratón por la fila para ver el consejo.</p>
        <h4 className="pc-vistazo__h">Hidratación (peso antes y después)</h4>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={peso.playerId} onChange={(e) => setPeso({ ...peso, playerId: e.target.value })} style={{ width: 'auto' }} aria-label="Jugador"><option value="">Jugador</option>{d.players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <input type="number" step="0.1" value={peso.pre} onChange={(e) => setPeso({ ...peso, pre: e.target.value })} placeholder="kg antes" style={{ width: 90 }} aria-label="Peso antes" />
          <input type="number" step="0.1" value={peso.post} onChange={(e) => setPeso({ ...peso, post: e.target.value })} placeholder="kg después" style={{ width: 100 }} aria-label="Peso después" />
          <button type="button" className="btn btn-secondary btn-sm" disabled={!peso.playerId || !h} onClick={() => { guardar({ pesos: [...pf.pesos, { playerId: peso.playerId, fecha: d.hoy, pre: Number(peso.pre), post: Number(peso.post) }] }); setPeso({ playerId: '', pre: '', post: '' }) }}>Guardar</button>
        </div>
        {h && <p style={{ fontSize: 13 }}>Pérdida {h.perdidaPct} % · reponer unos {h.litrosAReponer} l. {h.aviso}</p>}
        {pf.pesos.slice(-5).reverse().map((x, i) => { const r = hidratacion(x.pre, x.post); return <p key={i} className="muted" style={{ fontSize: 12, margin: 0 }}>{x.fecha} · {d.players.find((p) => p.id === x.playerId)?.nombre}: −{r?.perdidaPct} %</p> })}
      </section>
    </div>
  )
}

function Gimnasio({ d, pf, guardar }) {
  const [form, setForm] = useState({ objetivo: 'fuerza', md: 'MD-4', duracionMin: 40, material: ['ninguno'], limitaciones: '' })
  const s = sesionGimnasio({ ...form, limitaciones: form.limitaciones.split(',').map((x) => x.trim()).filter(Boolean) })
  const MATERIAL = ['barra', 'mancuerna', 'kettlebell', 'banco', 'goma', 'polea']
  const marcar = (pid, rid) => { const k = `${pid}|${rid}|${d.hoy}`; guardar({ cumplimiento: { ...pf.cumplimiento, [k]: !pf.cumplimiento[k] } }) }
  const asignar = (pid, rid) => { const act = pf.rutinas[pid] || []; guardar({ rutinas: { ...pf.rutinas, [pid]: act.includes(rid) ? act.filter((x) => x !== rid) : [...act, rid] } }) }
  return (
    <div>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Sesión de gimnasio</h3>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={form.objetivo} onChange={(e) => setForm({ ...form, objetivo: e.target.value })} style={{ width: 'auto' }} aria-label="Objetivo">{OBJETIVOS_GIMNASIO.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          <select value={form.md} onChange={(e) => setForm({ ...form, md: e.target.value })} style={{ width: 'auto' }} aria-label="Día del microciclo">{['MD-4', 'MD-3', 'MD-2', 'MD-1', 'MD', 'MD+1'].map((m) => <option key={m}>{m}</option>)}</select>
          <input type="number" min={15} max={90} value={form.duracionMin} onChange={(e) => setForm({ ...form, duracionMin: Number(e.target.value) })} style={{ width: 80 }} aria-label="Minutos" />
          {MATERIAL.map((m) => <label key={m} className="row" style={{ gap: 3, fontSize: 12.5 }}><input type="checkbox" checked={form.material.includes(m)} onChange={() => setForm({ ...form, material: form.material.includes(m) ? form.material.filter((x) => x !== m) : [...form.material, m] })} />{m}</label>)}
          <input type="text" value={form.limitaciones} onChange={(e) => setForm({ ...form, limitaciones: e.target.value })} placeholder="Evitar (p. ej. isquiotibiales)" style={{ width: 200 }} aria-label="Limitaciones" />
        </div>
        {s.avisos.map((a) => <p key={a} className="muted" style={{ fontSize: 12.5, margin: '4px 0' }}>{a}</p>)}
        {s.ejercicios.length > 0 && (
          <div style={{ overflowX: 'auto' }}><table className="eval-table ib-tabla pf-gym"><thead><tr><th>Ejercicio</th><th>Series × reps</th><th>RIR</th><th>Descanso</th><th>Por qué · ejecución · errores · progresión / regresión</th></tr></thead>
            <tbody>{s.ejercicios.map((e) => <tr key={e.id}><td><strong>{e.nombre}</strong><br /><small className="muted">{e.musculos}</small></td><td className="num">{e.series} × {e.reps}</td><td className="num">{e.rir}</td><td className="num">{e.descanso}</td><td style={{ fontSize: 12.5 }}>{e.porque} {e.ejecucion} <span className="muted">Errores: {e.errores} Progresión: {e.progresion} Regresión: {e.regresion}</span></td></tr>)}</tbody></table></div>
        )}
      </section>
      <div className="grid cols-2">
        <section className="card">
          <h3 className="card-title">Prevención individual</h3>
          <p className="muted" style={{ fontSize: 12.5 }}>Asigna rutinas con «+»; después, un clic marca que la ha hecho hoy (botón derecho la quita).</p>
          <table className="eval-table ib-tabla"><thead><tr><th>Jugador</th>{RUTINAS_PREVENCION.map((r) => <th key={r.id} title={`${r.ejercicios.join(' · ')} — ${r.frecuencia}`}>{r.zona}</th>)}</tr></thead>
            <tbody>{d.players.map((p) => <tr key={p.id}><td>{p.nombre}</td>{RUTINAS_PREVENCION.map((r) => { const asig = (pf.rutinas[p.id] || []).includes(r.id); const hecho = pf.cumplimiento[`${p.id}|${r.id}|${d.hoy}`]; return <td key={r.id} className="num"><button type="button" className={`pf-celda${asig ? ' is-asig' : ''}${hecho ? ' is-hecho' : ''}`} onClick={() => (asig ? marcar(p.id, r.id) : asignar(p.id, r.id))} onContextMenu={(e) => { e.preventDefault(); if (asig) asignar(p.id, r.id) }} aria-label={`${r.nombre} de ${p.nombre}: ${asig ? (hecho ? 'hecha hoy' : 'asignada') : 'sin asignar'}`}>{asig ? (hecho ? '✓' : '·') : '+'}</button></td> })}</tr>)}</tbody></table>
          <details style={{ marginTop: 8 }}><summary className="muted" style={{ fontSize: 12.5 }}>Ver las rutinas</summary>{RUTINAS_PREVENCION.map((r) => <p key={r.id} style={{ fontSize: 12.5 }}><strong>{r.nombre}</strong> ({r.frecuencia}): {r.ejercicios.join(' · ')}</p>)}</details>
        </section>
        <section className="card">
          <h3 className="card-title">Por puesto y porteros</h3>
          {Object.entries(PERFIL_PUESTO).map(([k, v]) => <p key={k} style={{ fontSize: 13, margin: '4px 0' }}><strong>{k}:</strong> {v}</p>)}
          <h4 className="pc-vistazo__h">Preparación física del portero</h4>
          <ul className="plain-list">{PF_PORTERO.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>
    </div>
  )
}

function Readaptacion({ d, pf, guardar }) {
  const lesiones = d.injuries.filter((l) => l.estado !== 'De alta' || (l.fechaAltaReal && l.fechaAltaReal >= sumar(d.hoy, -28)))
  const [msg, setMsg] = useState('')
  if (!lesiones.length) return <p className="muted">No hay lesiones activas ni altas recientes.</p>
  return (
    <div>
      {lesiones.map((l) => {
        const p = d.players.find((x) => x.id === l.playerId) || { nombre: '—', id: l.playerId }
        const marcados = pf.readaptacion[l.id] || {}
        const est = estadoReadaptacion(marcados)
        const alternar = (k) => guardar({ readaptacion: { ...pf.readaptacion, [l.id]: { ...marcados, [k]: !marcados[k] } } })
        return (
          <section key={l.id} className="card" style={{ marginTop: 0, marginBottom: 12 }}>
            <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}>{p.nombre} · {l.zona || l.tipo || 'lesión'} <span className="muted" style={{ fontSize: 13 }}>({l.estado})</span></h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { copiar(informeMedico({ player: p, lesion: l, bienestar: d.bienestar, sesiones: d.sesiones, partidos: d.matches })); setMsg('Informe copiado para el fisio o el médico') }}><Copy size={13} /> Informe para el fisio</button></div>
            <p style={{ fontSize: 13 }}>{est.alta ? 'Todos los criterios cumplidos: puede volver al grupo (con el visto bueno sanitario).' : `Fase actual: ${est.faseActual.nombre} · ${est.progresoPct} % de los criterios`}</p>
            <div className="grid cols-2">{FASES_READAPTACION.map((f) => (
              <div key={f.id}><strong style={{ fontSize: 13 }}>{f.nombre}</strong>{f.criterios.map((c) => <label key={c} className="row" style={{ gap: 6, fontSize: 12.5 }}><input type="checkbox" checked={!!marcados[`${f.id}:${c}`]} onChange={() => alternar(`${f.id}:${c}`)} />{c}</label>)}</div>
            ))}</div>
          </section>
        )
      })}
      {msg && <p className="pos" style={{ fontSize: 13 }}>{msg}</p>}
      <p className="muted" style={{ fontSize: 12 }}>Criterios orientativos de vuelta al juego; la decisión final es sanitaria.</p>
    </div>
  )
}

function Datos({ d, pf, guardar }) {
  const [csv, setCsv] = useState('')
  const filas = useMemo(() => leerCsvCarga(csv), [csv])
  const [ext, setExt] = useState({ playerId: '', minutos: '', intensidad: 5, que: '' })
  const [informe, setInforme] = useState('')
  const lunes = sumar(d.hoy, -((new Date(`${d.hoy}T12:00:00`).getDay() + 6) % 7))
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">GPS o pulsómetro (CSV)</h3>
        <p className="muted" style={{ fontSize: 12.5 }}>Pega el CSV exportado (Polar, Catapult, Wimu…): columnas de jugador, fecha y las métricas que tenga.</p>
        <textarea rows={4} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={'Jugador;Fecha;Distancia;Sprints\nNombre;27/11/2026;3200;14'} style={{ width: '100%', fontFamily: 'inherit' }} aria-label="CSV de carga externa" />
        {filas.length > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => { guardar({ gps: [...pf.gps, ...filas] }); setCsv('') }}><Upload size={13} /> Guardar {filas.length} registros</button>}
        {pf.gps.length > 0 && <p className="muted" style={{ fontSize: 12.5 }}>{pf.gps.length} registros guardados · últimos: {pf.gps.slice(-3).map((g) => `${g.nombre} ${g.fecha} (${Object.entries(g.metricas).slice(0, 2).map(([k, v]) => `${k} ${v}`).join(', ')})`).join(' · ')}</p>}
        <h4 className="pc-vistazo__h">Carga fuera del club (instituto, otro deporte, trabajo)</h4>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={ext.playerId} onChange={(e) => setExt({ ...ext, playerId: e.target.value })} style={{ width: 'auto' }} aria-label="Jugador"><option value="">Jugador</option>{d.players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <input type="text" value={ext.que} onChange={(e) => setExt({ ...ext, que: e.target.value })} placeholder="Qué (p. ej. educación física)" style={{ width: 170 }} aria-label="Actividad" />
          <input type="number" value={ext.minutos} onChange={(e) => setExt({ ...ext, minutos: e.target.value })} placeholder="min" style={{ width: 70 }} aria-label="Minutos" />
          <input type="number" min={1} max={10} value={ext.intensidad} onChange={(e) => setExt({ ...ext, intensidad: e.target.value })} style={{ width: 60 }} aria-label="Intensidad de 1 a 10" title="Intensidad de 1 a 10" />
          <button type="button" className="btn btn-secondary btn-sm" disabled={!ext.playerId || !ext.minutos} onClick={() => { guardar({ externas: { ...pf.externas, [ext.playerId]: [...(pf.externas[ext.playerId] || []), { fecha: d.hoy, minutos: Number(ext.minutos), intensidad: Number(ext.intensidad), que: ext.que }] } }); setExt({ ...ext, minutos: '', que: '' }) }}>Añadir hoy</button>
        </div>
        {d.players.filter((p) => (pf.externas[p.id] || []).length).map((p) => <p key={p.id} style={{ fontSize: 12.5, margin: '2px 0' }}>{p.nombre}: {cargaExternaSemana(pf.externas[p.id], { desde: lunes, hasta: d.hoy })} UA esta semana fuera del club</p>)}
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Informe trimestral</h3>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setInforme(informeTrimestral({ players: d.players, tests: getEvaluacionTests(), evalSesiones: getEvaluacionSesiones(), bienestar: d.bienestar, injuries: d.injuries, desde: sumar(d.hoy, -90), hasta: d.hoy }))}>Generar (últimos 90 días)</button>
        {informe && <><pre className="texto-listo">{informe}</pre><button type="button" className="btn btn-ghost btn-sm" onClick={() => copiar(informe)}><Copy size={13} /> Copiar</button></>}
      </section>
    </div>
  )
}

function Habitos({ d, pf, guardar }) {
  const [verCiclo, setVerCiclo] = useState(false)
  return (
    <div className="grid cols-2">
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Nutrición básica</h3>
        {NUTRICION.map((n) => <p key={n.cuando} style={{ fontSize: 13, margin: '4px 0' }}><strong>{n.cuando}:</strong> {n.texto}</p>)}
        <p className="muted" style={{ fontSize: 11.5 }}>Orientación general, no un plan nutricional ni médico.</p>
        <h4 className="pc-vistazo__h">Píldoras para los jugadores</h4>
        <p style={{ fontSize: 13 }}>Esta semana sale en su ficha del Portal: «{pildoraDeLaSemana(d.hoy)}»</p>
        <details><summary className="muted" style={{ fontSize: 12.5 }}>Todas</summary><ul className="plain-list">{PILDORAS.map((x) => <li key={x}>{x}</li>)}</ul></details>
      </section>
      <section className="card" style={{ marginTop: 0 }}>
        <h3 className="card-title">Ciclo menstrual (opcional y privado)</h3>
        <p className="muted" style={{ fontSize: 12.5 }}>Solo si la jugadora quiere compartirlo. Se guarda en este equipo y no sale en ningún informe ni en el Portal.</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setVerCiclo((v) => !v)}>{verCiclo ? 'Ocultar' : 'Mostrar'}</button>
        {verCiclo && d.players.map((p) => { const f = faseCiclo(pf.ciclo[p.id], d.hoy); return (
          <div key={p.id} className="row" style={{ gap: 6, alignItems: 'center', fontSize: 13, margin: '4px 0' }}>
            <span style={{ minWidth: 130 }}>{p.nombre}</span>
            <input type="date" value={pf.ciclo[p.id] || ''} onChange={(e) => guardar({ ciclo: { ...pf.ciclo, [p.id]: e.target.value } })} aria-label={`Inicio del último ciclo de ${p.nombre}`} />
            {f && <span className="muted">día {f.dia} · {f.fase}</span>}
          </div>
        ) })}
      </section>
    </div>
  )
}
