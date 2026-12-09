import { useMemo, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import { getPendientes, getMatches, getOpponents, getPartidosNpa } from '../db.js'
import { agruparPorVencimiento } from '../pendientes.js'
import { resultadosPropios } from '../resultados.js'
import { serieAsistencia, serieRpe, resumenResultados } from '../graficos.js'
import { datosStaff } from './staffDatos.js'
import { LineChart, BarChart, Vacio } from './Graficos.jsx'

// Panel de control de Mi Nexo: solo datos reales ya guardados; cada tarjeta
// lleva a la pantalla de origen para ver o corregir el registro.
export default function DashboardNexo({ onNavigate }) {
  const [semanas, setSemanas] = useState(8)
  const [abierto, setAbierto] = useState(true)
  const d = useMemo(() => datosStaff(), [])
  const tareas = useMemo(() => {
    const g = agruparPorVencimiento(getPendientes(), d.hoy)
    return [
      { label: 'Vencidas', v: g.vencidas.length, color: 'var(--danger-600)' },
      { label: 'Hoy', v: g.hoy.length, color: 'var(--warn-600)' },
      { label: '7 días', v: g.semana.length, color: 'var(--accent-600)' },
      { label: 'Después', v: g.despues.length, color: 'var(--blue-600)' },
      { label: 'Sin fecha', v: g.sinFecha.length, color: 'var(--ink-500)' },
    ]
  }, [d.hoy])
  const asistencia = useMemo(() => serieAsistencia(d.asistencia, d.hoy, semanas), [d, semanas])
  const rpe = useMemo(() => serieRpe(d.bienestar, d.hoy, semanas), [d, semanas])
  const liga = useMemo(() => resumenResultados(resultadosPropios({ matches: getMatches(), partidosNpa: getPartidosNpa(), opponents: getOpponents() })), [])
  const Tarjeta = ({ titulo, ir, children }) => (
    <section className="hoy-card" style={{ margin: 0 }}>
      <h3 style={{ display: 'flex', justifyContent: 'space-between' }}>{titulo}{ir && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate?.(ir)}>Ver registros</button>}</h3>
      {children}
    </section>
  )
  return (
    <section aria-label="Panel de control" style={{ margin: '12px 0' }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h3 style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel</h3>
        <div className="row" style={{ gap: 6 }}>
          <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))} aria-label="Periodo del panel" style={{ width: 'auto' }}>
            {[4, 8, 12].map((n) => <option key={n} value={n}>Últimas {n} semanas</option>)}
          </select>
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>{abierto ? 'Ocultar' : 'Mostrar'}</button>
        </div>
      </div>
      {abierto && (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          <Tarjeta titulo="Pendientes por vencimiento" ir="minexo"><BarChart barras={tareas} titulo="Pendientes por vencimiento" /></Tarjeta>
          <Tarjeta titulo="Asistencia semanal (%)" ir="asistencia"><LineChart puntos={asistencia} max={100} unidad="%" titulo="Asistencia semanal" /></Tarjeta>
          <Tarjeta titulo="RPE medio del grupo" ir="bienestar"><LineChart puntos={rpe} max={10} color="var(--warn-600)" titulo="RPE medio semanal" /></Tarjeta>
          <Tarjeta titulo="Puntos de liga acumulados" ir="clasificacion">
            {liga.puntos.length ? (
              <>
                <LineChart puntos={liga.puntos} color="var(--success-600)" titulo="Puntos acumulados" />
                <div className="muted" style={{ fontSize: 12 }}>{liga.g}G · {liga.e}E · {liga.p}P · goles {liga.gf}-{liga.gc}</div>
              </>
            ) : <Vacio>Anota el marcador de algún partido de liga para ver la evolución.</Vacio>}
          </Tarjeta>
        </div>
      )}
    </section>
  )
}
