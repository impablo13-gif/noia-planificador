import { useMemo, useState } from 'react'
import { MessagesSquare, Copy, Check } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getMatches, getOpponents } from '../db.js'
import { PLANTILLAS_MENSAJE } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'
import { fechaLarga } from '../matchday.js'

const ETQ = { fecha: 'Fecha', hora: 'Hora', lugar: 'Lugar', rival: 'Rival', resultado: 'Resultado', destacado: 'Algo a destacar', material: 'Qué traer', enlace: 'Enlace', motivo: 'Motivo' }

// Mensajes al grupo listos para pegar en WhatsApp, rellenos con los datos
// del calendario. La convocatoria vive en Jornada de partido.
export default function MensajesView() {
  const hoy = toISODate(new Date())
  const base = useMemo(() => {
    const ms = getMatches().slice().sort((a, b) => a.date.localeCompare(b.date))
    const opp = getOpponents()
    const ult = ms.filter((m) => m.date <= hoy).pop()
    const prox = ms.find((m) => m.date >= hoy)
    return {
      rival: (ult && opp.find((o) => o.id === ult.opponentId)?.name) || '',
      resultado: ult?.resultText || '',
      proxRival: (prox && opp.find((o) => o.id === prox.opponentId)?.name) || '',
      proxFecha: prox ? fechaLarga(prox.date) : '',
    }
  }, [hoy])
  const [tipo, setTipo] = useState(PLANTILLAS_MENSAJE[0].id)
  const [datos, setDatos] = useState({})
  const [copiado, setCopiado] = useState(false)
  const pl = PLANTILLAS_MENSAJE.find((m) => m.id === tipo)
  const valores = { ...(tipo === 'felicitacion' ? { rival: base.rival, resultado: base.resultado } : {}), ...(tipo === 'citacion' ? { rival: base.proxRival, fecha: base.proxFecha } : {}), ...datos }
  const texto = pl.texto(valores)
  return (
    <div>
      <PageHeader icon={MessagesSquare} title="Mensajes al grupo" hint="Plantillas para WhatsApp rellenas con tus datos. Cambia lo que quieras y copia." />
      <section className="card">
        <div className="chip-group" style={{ marginBottom: 10 }}>
          {PLANTILLAS_MENSAJE.map((m) => <button key={m.id} type="button" className={`chip${tipo === m.id ? ' is-active' : ''}`} onClick={() => { setTipo(m.id); setDatos({}) }}>{m.label}</button>)}
        </div>
        <div className="grid cols-3">
          {pl.campos.map((c) => <div key={c} className="field"><label className="field__label">{ETQ[c]}</label><input value={valores[c] || ''} onChange={(e) => setDatos({ ...datos, [c]: e.target.value })} /></div>)}
        </div>
        <textarea className="prompt-editor prompt-editor--sm" readOnly value={texto} aria-label="Mensaje" />
        <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await navigator.clipboard.writeText(texto).catch(() => {}); setCopiado(true); setTimeout(() => setCopiado(false), 1500) }}>{copiado ? <Check size={14} /> : <Copy size={14} />} Copiar</button>
      </section>
    </div>
  )
}
