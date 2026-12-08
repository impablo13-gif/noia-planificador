import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { disponibilidadDe, DISPONIBILIDAD_ESTADOS, getPartidosNpa, getInjuries } from '../db.js'
import { esNuestroEquipo } from '../marca.js'
import { computePlayerStats } from '../statsEngine.js'
import { topBarras } from '../graficos.js'
import { datosStaff } from './staffDatos.js'
import { BarChart } from './Graficos.jsx'

const CORTO = { disponible: 'Disponib.', restricciones: 'Restricc.', seguimiento: 'Seguim.', readaptacion: 'Readapt.', no_disponible: 'No disp.' }
const corto = (p) => (p.dorsal != null && p.dorsal !== '' ? `#${p.dorsal}` : String(p.nombre).split(' ')[0].slice(0, 7))

// Panel de la plantilla: disponibilidad, minutos y tarjetas. Solo registros
// existentes; las tarjetas se registran siempre, haya o no ciclo de amarillas.
export default function DashboardPlantilla() {
  const { disp, minutos, amarillas, rojas } = useMemo(() => {
    const { players } = datosStaff()
    const injuries = getInjuries()
    const npa = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || ''))
    const cuenta = Object.fromEntries(DISPONIBILIDAD_ESTADOS.map((e) => [e.id, 0]))
    const min = []; const am = []; const ro = []
    for (const p of players) {
      cuenta[disponibilidadDe(p.id, injuries).estado]++
      const agg = computePlayerStats(npa, p.nombre).agg
      const y = agg.partidos > 0 ? agg.yellow : p.stats?.amarillas || 0
      const r = agg.partidos > 0 ? agg.red : p.stats?.rojas || 0
      min.push({ label: corto(p), v: Math.round(agg.seconds / 60) })
      am.push({ label: corto(p), v: y, color: 'var(--gold-600)' })
      ro.push({ label: corto(p), v: r, color: 'var(--danger-600)' })
    }
    return {
      disp: DISPONIBILIDAD_ESTADOS.map((e) => ({ label: CORTO[e.id], v: cuenta[e.id], color: e.color })),
      minutos: topBarras(min), amarillas: topBarras(am), rojas: topBarras(ro),
    }
  }, [])
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel de la plantilla" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <Card t="Disponibilidad"><BarChart barras={disp} titulo="Jugadores por disponibilidad" /></Card>
        <Card t="Minutos jugados (informes NPA)"><BarChart barras={minutos} titulo="Minutos por jugador" /></Card>
        <Card t="Amarillas"><BarChart barras={amarillas} titulo="Amarillas por jugador" /></Card>
        <Card t="Rojas"><BarChart barras={rojas} titulo="Rojas por jugador" /></Card>
      </div>
    </section>
  )
}
