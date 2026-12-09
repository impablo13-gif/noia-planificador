import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { convocatoriasPorJugador, topBarras } from '../graficos.js'
import { BarChart } from './Graficos.jsx'

// Panel de convocatorias de partidos ya jugados: a quién se convoca y quién sale de inicio.
export default function DashboardConvocatorias({ matches, players, hoy }) {
  const r = useMemo(() => convocatoriasPorJugador(matches, players, hoy), [matches, players, hoy])
  if (!r.partidos) return null
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel de convocatorias" className="no-print" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel · {r.partidos} partidos con convocatoria guardada</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <Card t="Veces convocado"><BarChart barras={topBarras(r.convocados, 10)} titulo="Veces convocado por jugador" /></Card>
        {r.titulares.length > 0 && <Card t="Veces de inicio"><BarChart barras={topBarras(r.titulares, 10)} titulo="Veces titular por jugador" /></Card>}
      </div>
    </section>
  )
}
