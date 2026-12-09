import { useState } from 'react'
import { CheckSquare, MessageSquareText, CalendarArrowDown, Copy, Check, Plus, X, RotateCcw } from 'lucide-react'
import { updateOrganizacion, getOpponents } from '../db.js'
import { CHECKLIST_POR_DEFECTO, PLANTILLAS_MENSAJE, ETIQUETAS_CAMPO, eventosParaIcs } from '../logistica.js'
import { generarIcs } from '../calendarioIcs.js'
import { getEventsInRange } from '../eventsEngine.js'
import { addDays } from '../dateUtils.js'

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

// Logística de la jornada: lo que hace el delegado o el utillero cuando
// existen; aquí lo lleva el propio entrenador.
export default function LogisticaPanel({ match, org, onOrgChange, onMatchPatch }) {
  const items = org.checklistPartido?.length ? org.checklistPartido : CHECKLIST_POR_DEFECTO
  const marcados = match.checklist || []
  const [nuevo, setNuevo] = useState('')
  const [plantillaId, setPlantillaId] = useState(PLANTILLAS_MENSAJE[0].id)
  const [valores, setValores] = useState({})
  const [copied, setCopied] = useState(false)
  const [diasIcs, setDiasIcs] = useState(90)
  const plantilla = PLANTILLAS_MENSAJE.find((p) => p.id === plantillaId)
  const texto = plantilla.texto(valores)

  function toggle(item) {
    onMatchPatch({ checklist: marcados.includes(item) ? marcados.filter((x) => x !== item) : [...marcados, item] })
  }

  function setItems(next) {
    onOrgChange(updateOrganizacion({ checklistPartido: next }))
  }

  function descargarIcs() {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const ev = eventosParaIcs(getEventsInRange(hoy, addDays(hoy, diasIcs)), getOpponents(), { equipo: org.equipoCorto || org.equipo, pabellonLocal: org.pabellonLocal })
    const blob = new Blob([generarIcs(ev, `${org.clubCorto ? `${org.clubCorto} ` : ''}${org.equipoCorto || org.equipo || 'Equipo'}`)], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `calendario-${(org.equipoCorto || 'equipo').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const hechos = items.filter((i) => marcados.includes(i)).length

  return (
    <div className="jornada-grid">
      <section className="card" style={{ marginTop: 0 }}>
        <div className="row spread">
          <h3 className="card-title" style={{ margin: 0 }}><CheckSquare size={15} style={{ verticalAlign: -2 }} /> Lista del partido</h3>
          <span className={hechos === items.length ? 'asis-ok' : 'muted'} style={{ fontSize: 13 }}>{hechos}/{items.length}</span>
        </div>
        <div className="check-progress"><span style={{ width: `${(hechos / Math.max(1, items.length)) * 100}%` }} /></div>
        <ul className="checklist">
          {items.map((item) => (
            <li key={item}>
              <label className={marcados.includes(item) ? 'is-done' : ''}>
                <input type="checkbox" checked={marcados.includes(item)} onChange={() => toggle(item)} />
                {item}
              </label>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${item} de la lista`} onClick={() => setItems(items.filter((x) => x !== item))}><X size={12} /></button>
            </li>
          ))}
        </ul>
        <form className="row" style={{ gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (nuevo.trim()) { setItems([...items, nuevo.trim()]); setNuevo('') } }}>
          <input type="text" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Añadir a la lista (se guarda para todos los partidos)" style={{ flex: 1 }} />
          <button type="submit" className="btn btn-secondary btn-sm btn-icon" aria-label="Añadir"><Plus size={14} /></button>
        </form>
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => onMatchPatch({ checklist: [] })}><RotateCcw size={12} /> Desmarcar todo</button>
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><MessageSquareText size={15} style={{ verticalAlign: -2 }} /> Mensajes rápidos</h3>
          <select value={plantillaId} onChange={(e) => { setPlantillaId(e.target.value); setValores({}) }} aria-label="Plantilla de mensaje">
            {PLANTILLAS_MENSAJE.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
          <div className="grid cols-2" style={{ marginTop: 8 }}>
            {plantilla.campos.map((c) => (
              <div key={c} className="field" style={c === 'mensaje' ? { gridColumn: '1 / -1' } : undefined}>
                <label className="field__label">{ETIQUETAS_CAMPO[c]}</label>
                {c === 'mensaje' ? (
                  <textarea rows={2} value={valores[c] || ''} onChange={(e) => setValores({ ...valores, [c]: e.target.value })} />
                ) : (
                  <input type={c === 'fecha' ? 'date' : c === 'hora' ? 'time' : 'text'} value={valores[c] || ''} onChange={(e) => setValores({ ...valores, [c]: e.target.value })} />
                )}
              </div>
            ))}
          </div>
          <textarea className="prompt-editor prompt-editor--sm" style={{ minHeight: 110 }} readOnly value={texto} aria-label="Mensaje" />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await copiar(texto); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copiado' : 'Copiar para WhatsApp'}
            </button>
          </div>
        </section>

        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><CalendarArrowDown size={15} style={{ verticalAlign: -2 }} /> Calendario para jugadores y familias</h3>
          <p className="section-hint">Archivo .ics con entrenos y partidos (sede, hora y citación) para añadir al calendario del móvil. Compártelo en el grupo; si cambia algo, vuelve a enviarlo.</p>
          <div className="row" style={{ gap: 8 }}>
            <select value={diasIcs} onChange={(e) => setDiasIcs(Number(e.target.value))} style={{ width: 'auto' }} aria-label="Periodo">
              <option value={30}>Próximo mes</option>
              <option value={90}>Próximos 3 meses</option>
              <option value={240}>Resto de temporada</option>
            </select>
            <button type="button" className="btn btn-primary btn-sm" onClick={descargarIcs}><CalendarArrowDown size={14} /> Descargar .ics</button>
          </div>
        </section>
      </div>
    </div>
  )
}
