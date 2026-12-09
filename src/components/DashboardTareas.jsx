import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { contarPor } from '../graficos.js'
import { BarChart } from './Graficos.jsx'

// Panel del banco de tareas: qué contenidos y momentos cubre y cuáles no.
export default function DashboardTareas({ tareas }) {
  const porContenido = useMemo(() => contarPor(tareas, 'contenido').map((b) => ({ ...b, label: b.label.slice(0, 9) })), [tareas])
  const porMomento = useMemo(() => contarPor(tareas, 'momento'), [tareas])
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel del banco de tareas" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel · {tareas.length} tareas</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <Card t="Tareas por contenido"><BarChart barras={porContenido} titulo="Tareas por contenido" /></Card>
        <Card t="Tareas por momento de la sesión"><BarChart barras={porMomento} titulo="Tareas por momento" /></Card>
      </div>
    </section>
  )
}
