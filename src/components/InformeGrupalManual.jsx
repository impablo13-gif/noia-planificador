import { useEffect, useState } from 'react'
import { descartar, filtrarDescartadas } from '../sugerencias.js'
import * as M from '../informeGrupal/manual.js'
import { NIVELES } from '../informeGrupal/evaluacion.js'

const nivelLabel = (id) => NIVELES.find((n) => n.id === id)?.label || '— sin valorar —'
const confirmarBorrado = (txt) => window.confirm(`${txt}\n\nSe borra del informe. ¿Continuar?`)

// Campo de texto estable: edita en local y confirma al salir (así no pierde el foco y «antes» guarda el valor confirmado, no cada tecla).
function Campo({ valor, onCommit, area, ...rest }) {
  const [v, setV] = useState(valor)
  useEffect(() => setV(valor), [valor])
  const Tag = area ? 'textarea' : 'input'
  return <Tag {...(area ? {} : { type: 'text' })} {...rest} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== valor && onCommit(v)} />
}

// Marca de procedencia: de dónde viene el dato, cuándo, si está validado y qué había antes.
function Procedencia({ item, onValidar }) {
  if (!item) return null
  return (
    <span className="hint" style={{ fontSize: 12 }}>
      {item.fuente} · {item.fecha} · {item.validado ? 'validado' : 'sin validar'}
      {item.previo ? ` · antes: «${String(Object.values(item.previo)[0] ?? '').slice(0, 40)}» (${item.previo.fecha})` : ''}
      {onValidar && <button className="btn btn--sm" style={{ marginLeft: 6 }} onClick={onValidar}>{item.validado ? 'Quitar validación' : 'Validar'}</button>}
    </span>
  )
}

function Avisos({ lista }) {
  if (!lista.length) return null
  return <ul className="hint" style={{ margin: '6px 0' }}>{lista.map((a, k) => <li key={k}>⚠ {a.aviso}</li>)}</ul>
}

export default function InformeGrupalManual({ est, cambiar, dimensiones, idsIndicadores }) {
  const [, refrescar] = useState(0)
  const sug = filtrarDescartadas(M.sugerencias(dimensiones))
  const quitarSug = (clave) => { descartar(clave); refrescar((x) => x + 1) }

  const texto = ({ clave, titulo, ayuda }) => (
    <div>
      <label><strong>{titulo}</strong></label>
      {ayuda && <p className="hint">{ayuda}</p>}
      <Campo area rows={3} style={{ width: '100%' }} valor={est.textos[clave]?.valor || ''} onCommit={(v) => cambiar((s) => M.setTexto(s, clave, v))} />
      <Procedencia item={est.textos[clave]} onValidar={est.textos[clave] ? () => cambiar((s) => ({ ...s, textos: { ...s.textos, [clave]: M.validar(s.textos[clave], !s.textos[clave].validado) } })) : null} />
    </div>
  )

  const agg = M.agregarCuestionario(est.humano.cuestionario)
  const [resp, setResp] = useState({})
  const [nuevo, setNuevo] = useState({ cuadrante: 'F', descripcion: '', evidencia: '' })
  const [dec, setDec] = useState({})

  return (
    <div className="stack">
      <section className="card"><h3>Resumen del staff</h3>
        <p className="hint">Tu lectura del periodo. Lo que escribes aquí es valoración, no dato: se marca como tal. <strong>Este texto, los retos y el mensaje final salen tal cual en la versión de jugadores</strong>: escríbelos pensando en que los leerán ellos.</p>
        {texto({ clave: 'resumen', titulo: 'Diagnóstico general', ayuda: 'Qué equipo tenemos, qué va bien y qué prioridad tiene el equipo ahora.' })}
      </section>

      <section className="card"><h3>Identidad y modelo de juego</h3>
        <p className="hint">Por principio: qué se observa, con qué evidencia, en qué nivel y con qué consecuencia. Sin comportamiento observado, no cuenta como valorado.</p>
        {['Ofensiva', 'Defensiva', 'Transiciones'].map((fase) => (
          <details key={fase} open={fase === 'Ofensiva'}><summary><strong>{fase}</strong> ({M.PRINCIPIOS.filter((p) => p.fase === fase && M.principioValorado(est.rubrica[p.id])).length}/{M.PRINCIPIOS.filter((p) => p.fase === fase).length} valorados)</summary>
            {M.PRINCIPIOS.filter((p) => p.fase === fase).map((p) => {
              const r = est.rubrica[p.id] || {}
              const set = (patch) => cambiar((s) => M.setRubrica(s, p.id, patch))
              return (
                <div key={p.id} className="card" style={{ margin: '8px 0' }}>
                  <strong>{p.label}</strong>
                  <select value={r.nivel || ''} onChange={(e) => set({ nivel: e.target.value })} style={{ marginLeft: 8 }}>
                    <option value="">— sin valorar —</option>
                    {NIVELES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
                  </select>
                  <Campo placeholder="Comportamiento observado" valor={r.observado || ''} onCommit={(v) => set({ observado: v })} style={{ width: '100%', marginTop: 4 }} />
                  <Campo placeholder="Evidencia (partido, minuto, clip, dato)" valor={r.evidencia || ''} onCommit={(v) => set({ evidencia: v })} style={{ width: '100%', marginTop: 4 }} />
                  <Campo placeholder="Consecuencia en el juego / resultado" valor={r.consecuencia || ''} onCommit={(v) => set({ consecuencia: v })} style={{ width: '100%', marginTop: 4 }} />
                  <Procedencia item={r.fecha ? r : null} />
                </div>)
            })}
          </details>))}
      </section>

      <section className="card"><h3>Dimensión humana y cohesión</h3>
        <p className="hint">Dos fuentes separadas: lo que observa el staff y lo que perciben los jugadores (anónimo; la media solo aparece con {M.N_MIN_CUESTIONARIO}+ respuestas).</p>
        <table className="table"><thead><tr><th>Aspecto</th><th>Observación del staff</th><th>Percepción de jugadores</th></tr></thead>
          <tbody>{M.ITEMS_HUMANOS.map((i) => {
            const o = est.humano.staff[i.id] || {}
            const a = agg.find((x) => x.id === i.id)
            const set = (patch) => cambiar((s) => M.setObservacionStaff(s, i.id, patch))
            return (<tr key={i.id}><td>{i.label}</td>
              <td><select value={o.nivel || ''} onChange={(e) => set({ nivel: e.target.value })}><option value="">—</option>{NIVELES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}</select>
                <Campo placeholder="Nota" valor={o.nota || ''} onCommit={(v) => set({ nota: v })} /></td>
              <td>{a.media != null ? `${a.media} / 5 (n=${a.n})` : `n=${a.n}: faltan respuestas`}</td></tr>)
          })}</tbody></table>
        <details><summary>Añadir una respuesta del cuestionario (1-5, anónima) · {est.humano.cuestionario.length} guardadas</summary>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {M.ITEMS_HUMANOS.map((i) => <label key={i.id}>{i.label} <select value={resp[i.id] || ''} onChange={(e) => setResp({ ...resp, [i.id]: e.target.value })}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>)}
            <button className="btn" onClick={() => { cambiar((s) => M.addRespuesta(s, resp)); setResp({}) }}>Guardar respuesta</button>
            {est.humano.cuestionario.length > 0 && <button className="btn btn--sm" onClick={() => confirmarBorrado('Eliminar la última respuesta guardada') && cambiar((s) => M.removeRespuesta(s, s.humano.cuestionario.at(-1).id))}>Quitar la última</button>}
          </div>
          <p className="hint">1 = muy en desacuerdo · 5 = muy de acuerdo. No se guarda quién responde.</p>
        </details>
      </section>

      <section className="card"><h3>DAFO colectivo</h3>
        <p className="hint">Fortalezas y debilidades son internas; oportunidades y amenazas, externas. Cada punto con evidencia.</p>
        {sug.filter((x) => x.tipo === 'dafo').length > 0 && (
          <div className="card" style={{ background: 'var(--gray-100)' }}><strong>Candidatas derivadas de los datos</strong> <span className="hint">(opcionales; tú decides)</span>
            <ul>{sug.filter((x) => x.tipo === 'dafo').map((x) => (
              <li key={x.clave}>[{x.cuadrante}] {x.descripcion} <span className="hint">— {x.evidencia}</span>
                <button className="btn btn--sm" onClick={() => { cambiar((s) => M.addDafo(s, { cuadrante: x.cuadrante, descripcion: x.descripcion, evidencia: x.evidencia })); quitarSug(x.clave) }}>Añadir</button>
                <button className="btn btn--sm" onClick={() => quitarSug(x.clave)}>Descartar</button></li>))}</ul></div>)}
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <select value={nuevo.cuadrante} onChange={(e) => setNuevo({ ...nuevo, cuadrante: e.target.value })}>{M.CUADRANTES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          <input type="text" placeholder="Descripción" value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} />
          <input type="text" placeholder="Evidencia" value={nuevo.evidencia} onChange={(e) => setNuevo({ ...nuevo, evidencia: e.target.value })} />
          <button className="btn" disabled={!nuevo.descripcion.trim()} onClick={() => { cambiar((s) => M.addDafo(s, nuevo)); setNuevo({ ...nuevo, descripcion: '', evidencia: '' }) }}>Añadir</button>
        </div>
        <div className="grid2" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 10, marginTop: 10 }}>
          {M.CUADRANTES.map((c) => (
            <div key={c.id} className="card"><strong>{c.label}</strong><p className="hint">{c.ayuda}</p>
              {est.dafo.filter((d) => d.cuadrante === c.id).map((d) => (
                <div key={d.id} style={{ marginBottom: 8 }}>
                  <Campo valor={d.descripcion} onCommit={(v) => cambiar((s) => M.editDafo(s, d.id, { descripcion: v }))} style={{ width: '100%' }} />
                  <Campo placeholder="Evidencia" valor={d.evidencia} onCommit={(v) => cambiar((s) => M.editDafo(s, d.id, { evidencia: v }))} style={{ width: '100%' }} />
                  <Campo placeholder="Repercusión" valor={d.repercusion} onCommit={(v) => cambiar((s) => M.editDafo(s, d.id, { repercusion: v }))} style={{ width: '100%' }} />
                  <Campo placeholder="Posible actuación" valor={d.actuacion} onCommit={(v) => cambiar((s) => M.editDafo(s, d.id, { actuacion: v }))} style={{ width: '100%' }} />
                  <select value={d.prioridad} onChange={(e) => cambiar((s) => M.editDafo(s, d.id, { prioridad: e.target.value }))}>{M.PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select>
                  <button className="btn btn--sm" onClick={() => confirmarBorrado(`Eliminar «${d.descripcion}»`) && cambiar((s) => M.removeDafo(s, d.id))}>Eliminar</button>
                  <Procedencia item={d} />
                </div>))}
            </div>))}
        </div>
        <Avisos lista={M.revisarDafo(est.dafo)} />
        <h4>Matriz estratégica: decisiones</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 10 }}>
          {M.MATRIZ.map((m) => (
            <div key={m.id} className="card"><strong>{m.label}</strong>
              <ul>{est.matriz[m.id].map((d) => <li key={d.id}>{d.texto} <button className="btn btn--sm" onClick={() => confirmarBorrado(`Eliminar «${d.texto}»`) && cambiar((s) => M.removeDecision(s, m.id, d.id))}>×</button></li>)}</ul>
              <input type="text" placeholder="Decisión concreta" value={dec[m.id] || ''} onChange={(e) => setDec({ ...dec, [m.id]: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { cambiar((s) => M.addDecision(s, m.id, dec[m.id])); setDec({ ...dec, [m.id]: '' }) } }} style={{ width: '100%' }} />
            </div>))}
        </div>
        <Avisos lista={M.revisarMatriz(est.matriz)} />
      </section>

      <section className="card"><h3>Plan de mejora</h3>
        <p className="hint">3 a 5 prioridades, cada una con indicador de seguimiento, responsable, revisión y criterio de éxito.</p>
        {sug.filter((x) => x.tipo === 'plan').map((x) => (
          <p key={x.clave} className="hint">Candidata: {x.plan.objetivo} <button className="btn btn--sm" onClick={() => { cambiar((s) => M.addPlan(s, x.plan)); quitarSug(x.clave) }}>Añadir</button> <button className="btn btn--sm" onClick={() => quitarSug(x.clave)}>Descartar</button></p>))}
        {est.plan.map((p) => (
          <div key={p.id} className="card ig-grid" style={{ margin: '8px 0' }}>
            <select value={p.tipo} onChange={(e) => cambiar((s) => M.editPlan(s, p.id, { tipo: e.target.value }))}>{M.TIPOS_OBJETIVO.map((t) => <option key={t}>{t}</option>)}</select>
            <select value={p.prioridad} onChange={(e) => cambiar((s) => M.editPlan(s, p.id, { prioridad: e.target.value }))}>{M.PRIORIDADES.map((t) => <option key={t}>{t}</option>)}</select>
            <Campo placeholder="Objetivo de mejora" valor={p.objetivo} onCommit={(v) => cambiar((s) => M.editPlan(s, p.id, { objetivo: v }))} style={{ gridColumn: '1 / -1' }} />
            <select value={p.indicadorId} onChange={(e) => cambiar((s) => M.editPlan(s, p.id, { indicadorId: e.target.value }))}><option value="">Indicador de seguimiento…</option>{idsIndicadores.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}</select>
            <Campo placeholder="Responsable" valor={p.responsable} onCommit={(v) => cambiar((s) => M.editPlan(s, p.id, { responsable: v }))} />
            <input type="date" value={p.revision} onChange={(e) => cambiar((s) => M.editPlan(s, p.id, { revision: e.target.value }))} aria-label="Fecha de revisión" />
            <Campo placeholder="Criterio de éxito" valor={p.criterio} onCommit={(v) => cambiar((s) => M.editPlan(s, p.id, { criterio: v }))} style={{ gridColumn: '1 / -1' }} />
            <button className="btn btn--sm" onClick={() => confirmarBorrado(`Eliminar «${p.objetivo || 'prioridad'}»`) && cambiar((s) => M.removePlan(s, p.id))}>Eliminar</button>
            <Procedencia item={p} />
          </div>))}
        <button className="btn" onClick={() => cambiar((s) => M.addPlan(s, {}))}>Añadir prioridad</button>
        <Avisos lista={M.revisarPlan(est.plan, idsIndicadores.map((i) => i.id))} />
      </section>

      <section className="card"><h3>Conclusiones y segunda mitad</h3>
        <p className="hint">⚠ Estos dos textos aparecen tal cual en la lectura de jugadores.</p>
        {texto({ clave: 'retos', titulo: 'Principales retos y objetivos colectivos' })}
        {texto({ clave: 'mensaje', titulo: 'Mensaje final del cuerpo técnico' })}
      </section>
    </div>
  )
}
