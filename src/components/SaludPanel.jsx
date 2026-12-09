import { useMemo } from 'react'
import { Route } from 'lucide-react'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { vueltaProgresiva, patronesSalud } from '../staffVirtual.js'
import { datosStaff } from './staffDatos.js'

// Fisio virtual: vuelta progresiva de los recién dados de alta y avisos
// cuando algo se repite (misma zona, sueño o dolor). Solo si hay algo.
export default function SaludPanel() {
  const { vueltas, avisos } = useMemo(() => {
    const d = datosStaff()
    const vueltas = d.injuries.map((i) => ({ i, v: vueltaProgresiva(i, d.hoy), p: d.players.find((x) => x.id === i.playerId) })).filter((x) => x.v && x.p)
    return { vueltas, avisos: patronesSalud({ injuries: d.injuries, bienestar: d.bienestar, players: d.players, hoy: d.hoy }) }
  }, [])
  if (!vueltas.length && !avisos.length) return null
  return (
    <div style={{ marginBottom: 14 }}>
      {vueltas.length > 0 && (
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><Route size={15} style={{ verticalAlign: -2 }} /> Vuelta progresiva (propuesta)</h3>
          {vueltas.map(({ i, v, p }) => (
            <div key={i.id} className="vuelta">
              <strong>{p.nombre}</strong> <span className="muted">· {i.zona} · alta hace {v.pasados} días</span>
              <ol className="vuelta__semanas">
                {v.semanas.map((s) => <li key={s.semana} className={s.semana === v.actual ? 'is-actual' : s.semana < v.actual ? 'is-pasada' : ''}><strong>Semana {s.semana}:</strong> {s.texto}</li>)}
              </ol>
            </div>
          ))}
          <p className="muted" style={{ fontSize: 12, margin: 0 }}>Orientativo: ajústalo con el criterio médico o del fisio.</p>
        </section>
      )}
      <SugerenciasPanel modulo="salud" titulo="Patrones de salud" items={avisos} />
    </div>
  )
}
