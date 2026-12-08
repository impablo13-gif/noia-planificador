import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { contarPor, lesionesPorMes, mediaDiasBaja } from '../graficos.js'
import { toISODate } from '../dateUtils.js'
import { BarChart } from './Graficos.jsx'

// Panel de lesiones. Solo se monta dentro de la vista de Lesiones, que ya
// está restringida a los perfiles sanitarios (datos de salud).
export default function DashboardLesiones({ injuries }) {
  const d = useMemo(() => ({
    zona: contarPor(injuries, 'zona'),
    estado: contarPor(injuries, 'estado'),
    mes: lesionesPorMes(injuries, toISODate(new Date())),
    baja: mediaDiasBaja(injuries),
  }), [injuries])
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel de lesiones" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel · {injuries.length} lesiones{d.baja ? ` · baja media ${d.baja.media} d (${d.baja.n} con alta registrada)` : ''}</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <Card t="Por zona"><BarChart barras={d.zona.map((b) => ({ ...b, label: b.label.slice(0, 9) }))} titulo="Lesiones por zona" /></Card>
        <Card t="Por estado"><BarChart barras={d.estado} titulo="Lesiones por estado" /></Card>
        <Card t="Lesiones por mes (últimos 6)"><BarChart barras={d.mes} titulo="Lesiones por mes" /></Card>
      </div>
    </section>
  )
}
