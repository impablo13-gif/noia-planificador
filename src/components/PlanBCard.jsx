import { useMemo } from 'react'
import { LifeBuoy, UserMinus, Dumbbell } from 'lucide-react'
import { planB } from '../ayudasUsuario.js'

// Plan B con bajas: si faltan jugadores o puestos, avisa de qué falta, quién
// puede cubrirlo y cómo adaptar la sesión. Si todo está bien, no ocupa sitio.
export default function PlanBCard({ filas }) {
  const r = useMemo(() => planB({
    filas,
    sancionados: filas.filter((f) => f.tarjetas?.cicloCumplido || f.tarjetas?.rojas > 0).map((f) => f.player.id),
  }), [filas])
  if (r.nivel === 'ok' && r.bajas.length < 2) return null
  return (
    <section className={`card planb planb--${r.nivel}`} aria-label="Plan B con bajas">
      <h3 className="card-title"><LifeBuoy size={15} style={{ verticalAlign: -2 }} /> Plan B · {r.disponibles} disponibles</h3>
      {r.bajas.length > 0 && <p className="planb__linea"><UserMinus size={14} /> <strong>Fuera:</strong> {r.bajas.join(', ')}</p>}
      {r.huecos.length > 0 && (
        <ul className="planb__huecos">
          {r.huecos.map((h) => (
            <li key={h.puesto}>
              <strong>{h.puesto}:</strong> {h.hay} de {h.min} mínimos.{' '}
              {h.cubren.length ? <span className="pos">Puede cubrirlo: {h.cubren.join(', ')}.</span> : <span className="muted">Mira al filial o a un jugador polivalente.</span>}
            </li>
          ))}
        </ul>
      )}
      {r.sesion.length > 0 && (
        <div className="planb__sesion">
          <span className="rp__label"><Dumbbell size={13} /> Para la sesión</span>
          <ul>{r.sesion.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      )}
      <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>Sugerencia: decide tú con lo que ves en el vestuario.</p>
    </section>
  )
}
