import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { getPendientes } from '../db.js'
import { progresoProyecto, ESTADOS_PROYECTO } from '../proyectos.js'
import { contarPor } from '../graficos.js'
import { toISODate } from '../dateUtils.js'
import { BarChart } from './Graficos.jsx'

// Panel de proyectos: avance de cada proyecto activo, estado de sus tareas y reparto por estado.
export default function DashboardProyectos({ proyectos }) {
  const d = useMemo(() => {
    const hoy = toISODate(new Date())
    const pend = getPendientes()
    const activos = proyectos.filter((p) => p.estado === 'activo').map((p) => ({ p, prog: progresoProyecto(p.id, pend, hoy) }))
    const suma = (k) => activos.reduce((a, x) => a + x.prog[k], 0)
    const total = suma('total'); const hechas = suma('hechas'); const vencidas = suma('vencidas')
    return {
      avance: activos.map(({ p, prog }) => ({ label: (p.nombre || 'Sin nombre').slice(0, 9), v: prog.pct, color: prog.vencidas ? 'var(--warn-600)' : 'var(--success-600)' })),
      tareas: [{ label: 'Hechas', v: hechas, color: 'var(--success-600)' }, { label: 'Pendientes', v: total - hechas - vencidas, color: 'var(--accent-600)' }, { label: 'Vencidas', v: vencidas, color: 'var(--danger-600)' }],
      estado: contarPor(proyectos, (p) => ESTADOS_PROYECTO.find((e) => e.id === p.estado)?.label),
    }
  }, [proyectos])
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel de proyectos" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <Card t="Avance de proyectos activos (%)"><BarChart barras={d.avance} titulo="Avance por proyecto" /></Card>
        <Card t="Tareas de proyectos activos"><BarChart barras={d.tareas} titulo="Tareas de proyectos activos" /></Card>
        <Card t="Proyectos por estado"><BarChart barras={d.estado} titulo="Proyectos por estado" /></Card>
      </div>
    </section>
  )
}
