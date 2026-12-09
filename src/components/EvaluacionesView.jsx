import { useMemo, useState } from 'react'
import { Timer, Plus, Trash2, TrendingUp, TrendingDown, Minus, Save, X, Settings2 } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getPlayers, getEvaluacionTests, saveEvaluacionTests, getEvaluacionSesiones, saveEvaluacionSesion, removeEvaluacionSesion, uid } from '../db.js'
import { tablaEquipo, mediaEquipo, NATURALEZAS, TESTS_POR_DEFECTO } from '../evaluaciones.js'
import { toISODate, parseISODate } from '../dateUtils.js'

function fmt(v, unidad) {
  if (v == null) return '—'
  const n = Math.abs(v) < 10 && unidad === 's' ? v.toFixed(2) : Number.isInteger(v) ? String(v) : v.toFixed(1)
  return n
}

function fecha(iso) {
  return parseISODate(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })
}

// Línea de evolución mínima (sin librería): un punto por medición.
function Evolucion({ historial, test }) {
  if (historial.length < 2) return <span className="muted" style={{ fontSize: 12 }}>1 registro</span>
  const vals = historial.map((h) => h.valor)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const W = 110
  const H = 28
  const pts = historial.map((h, i) => {
    const x = (i / (historial.length - 1)) * (W - 6) + 3
    const norm = max === min ? 0.5 : (h.valor - min) / (max - min)
    // En tests de "menor es mejor" se invierte para que subir siempre sea mejorar.
    const y = H - 3 - (test.mejor === 'menor' ? 1 - norm : norm) * (H - 6)
    return [x, y]
  })
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-label={`Evolución: ${historial.map((h) => h.valor).join(', ')}`}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent-600)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 3 : 2} fill="var(--accent-600)" />)}
    </svg>
  )
}

export default function EvaluacionesView() {
  const players = useMemo(() => getPlayers(), [])
  const [tests, setTests] = useState(getEvaluacionTests)
  const [sesiones, setSesiones] = useState(getEvaluacionSesiones)
  const [testId, setTestId] = useState(() => tests[0]?.id)
  const [registro, setRegistro] = useState(null)
  const [editTests, setEditTests] = useState(false)
  const test = tests.find((t) => t.id === testId) || tests[0]
  const filas = useMemo(() => (test ? tablaEquipo(sesiones, test, players) : []), [sesiones, test, players])
  const media = mediaEquipo(filas)
  const sesionesTest = sesiones.filter((s) => s.testId === test?.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1))

  function nuevoRegistro() {
    setRegistro({ fecha: toISODate(new Date()), testId: test.id, resultados: {}, notas: '' })
  }

  function guardarRegistro() {
    const limpios = Object.fromEntries(Object.entries(registro.resultados).filter(([, v]) => v !== '' && Number.isFinite(Number(String(v).replace(',', '.')))).map(([k, v]) => [k, Number(String(v).replace(',', '.'))]))
    if (Object.keys(limpios).length === 0) return
    setSesiones(saveEvaluacionSesion({ ...registro, resultados: limpios }))
    setRegistro(null)
  }

  function addTest() {
    const nombre = window.prompt('Nombre del test (ej. Salto horizontal)')
    if (!nombre?.trim()) return
    const unidad = window.prompt('Unidad (ej. cm, s, m, kg)', 'cm') || ''
    const mejor = window.confirm('¿Un valor MÁS ALTO es mejor? (Aceptar = sí, Cancelar = más bajo es mejor)') ? 'mayor' : 'menor'
    const next = [...tests, { id: uid(), nombre: nombre.trim(), unidad, mejor, naturaleza: 'medido', capacidad: 'Otra' }]
    saveEvaluacionTests(next)
    setTests(next)
  }

  function removeTest(t) {
    if (sesiones.some((s) => s.testId === t.id)) {
      window.alert('Este test tiene mediciones guardadas; borra antes sus registros.')
      return
    }
    if (!window.confirm(`¿Quitar el test «${t.nombre}»?`)) return
    const next = tests.filter((x) => x.id !== t.id)
    saveEvaluacionTests(next)
    setTests(next)
    if (testId === t.id) setTestId(next[0]?.id)
  }

  if (!test) {
    return (
      <div>
        <PageHeader icon={Timer} title="Evaluaciones físicas" />
        <button type="button" className="btn btn-primary" onClick={() => { saveEvaluacionTests(TESTS_POR_DEFECTO); setTests(TESTS_POR_DEFECTO); setTestId(TESTS_POR_DEFECTO[0].id) }}>Restaurar tests por defecto</button>
      </div>
    )
  }

  return (
    <div>
      <PageHeader icon={Timer} title="Evaluaciones físicas" hint="Tests de la preparación física con su evolución por jugador. Cada test indica si el dato es medido, estimado o una valoración subjetiva.">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditTests((v) => !v)}><Settings2 size={14} /> Tests</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={nuevoRegistro} disabled={players.length === 0}><Plus size={14} /> Registrar medición</button>
      </PageHeader>

      <div className="eval-tests" role="tablist" aria-label="Tests">
        {tests.map((t) => {
          const n = sesiones.filter((s) => s.testId === t.id).length
          return (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === test.id} className={`eval-test${t.id === test.id ? ' is-active' : ''}`} onClick={() => setTestId(t.id)}>
              <span className="eval-test__name">{t.nombre}</span>
              <span className="eval-test__meta">{t.unidad} · {n} registro{n === 1 ? '' : 's'}</span>
              {editTests && (
                <span role="button" tabIndex={0} className="eval-test__remove" aria-label={`Quitar ${t.nombre}`} onClick={(e) => { e.stopPropagation(); removeTest(t) }}><X size={12} /></span>
              )}
            </button>
          )
        })}
        {editTests && <button type="button" className="eval-test eval-test--add" onClick={addTest}><Plus size={14} /> Nuevo test</button>}
      </div>

      {registro && (
        <section className="card" style={{ marginTop: 16 }}>
          <div className="row spread" style={{ flexWrap: 'wrap', gap: 10 }}>
            <h3 className="card-title" style={{ margin: 0 }}>Nueva medición · {test.nombre} ({test.unidad})</h3>
            <input type="date" value={registro.fecha} onChange={(e) => setRegistro({ ...registro, fecha: e.target.value })} style={{ width: 'auto' }} aria-label="Fecha" />
          </div>
          <p className="section-hint">Deja vacío a quien no hizo el test. Admite decimales con coma o punto.</p>
          <div className="eval-entry">
            {players.map((p) => (
              <label key={p.id} className="eval-entry__row">
                <span>{p.dorsal !== '' && p.dorsal != null ? `${p.dorsal} · ` : ''}{p.nombre}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={registro.resultados[p.id] ?? ''}
                  onChange={(e) => setRegistro({ ...registro, resultados: { ...registro.resultados, [p.id]: e.target.value } })}
                  placeholder={test.unidad}
                  aria-label={`${p.nombre}, ${test.nombre}`}
                />
              </label>
            ))}
          </div>
          <div className="field" style={{ marginTop: 10 }}>
            <input type="text" value={registro.notas} onChange={(e) => setRegistro({ ...registro, notas: e.target.value })} placeholder="Condiciones (superficie, hora, protocolo, instrumento…)" aria-label="Notas" />
          </div>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRegistro(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={guardarRegistro}><Save size={14} /> Guardar medición</button>
          </div>
        </section>
      )}

      <section className="card" style={{ marginTop: 16 }}>
        <div className="row spread" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 className="card-title" style={{ margin: 0 }}>{test.nombre}</h3>
            <span className="muted" style={{ fontSize: 12.5 }}>
              {test.capacidad} · <span className={`nat nat--${test.naturaleza}`}>{NATURALEZAS[test.naturaleza]}</span> · {test.mejor === 'menor' ? 'menos es mejor' : test.mejor === 'mayor' ? 'más es mejor' : 'sin sentido de mejora'}
            </span>
          </div>
          {media != null && <div className="pf-stat"><span className="pf-stat__value">{fmt(media, test.unidad)} <small>{test.unidad}</small></span><span className="pf-stat__label">Media del equipo (último registro)</span></div>}
        </div>
        {filas.length === 0 ? (
          <p className="ops-empty" style={{ marginTop: 12 }}>Aún no hay mediciones de este test.</p>
        ) : (
          <div className="table-scroll">
            <table className="eval-table">
              <thead>
                <tr><th>#</th><th>Jugador</th><th>Último</th><th>Anterior</th><th>Cambio</th><th>Mejor marca</th><th title="Posición dentro del grupo (100 = el mejor)">Percentil</th><th title="Orientativo: cuartil superior del grupo o +2%">Objetivo</th><th>Evolución</th></tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.player.id}>
                    <td className="muted">{f.posicion ?? '—'}</td>
                    <td><strong>{f.player.nombre}</strong></td>
                    <td>{fmt(f.ultimo.valor, test.unidad)} <span className="muted">{fecha(f.ultimo.fecha)}</span></td>
                    <td>{f.anterior ? fmt(f.anterior.valor, test.unidad) : '—'}</td>
                    <td>
                      {f.delta == null ? '—' : (
                        <span className={`delta delta--${f.sentido}`}>
                          {f.sentido === 'mejora' ? <TrendingUp size={13} /> : f.sentido === 'empeora' ? <TrendingDown size={13} /> : <Minus size={13} />}
                          {f.delta > 0 ? '+' : ''}{fmt(f.delta, test.unidad)}
                        </span>
                      )}
                    </td>
                    <td>{fmt(f.mejorMarca, test.unidad)}</td>
                    <td>{f.percentil != null ? `P${f.percentil}` : '—'}</td>
                    <td className="muted">{f.objetivo != null ? fmt(f.objetivo, test.unidad) : '—'}</td>
                    <td><Evolucion historial={f.historial} test={test} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {sesionesTest.length > 0 && (
        <section className="card" style={{ marginTop: 16 }}>
          <h3 className="card-title">Registros de este test</h3>
          <ul className="pf-list">
            {sesionesTest.map((s) => (
              <li key={s.id} className="row spread">
                <span><strong>{fecha(s.fecha)}</strong> · {Object.keys(s.resultados).length} jugadores{s.notas ? ` · ${s.notas}` : ''}</span>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar registro" onClick={() => window.confirm(`¿Borrar la medición del ${fecha(s.fecha)}? No se puede deshacer.`) && setSesiones(removeEvaluacionSesion(s.id))}>
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
