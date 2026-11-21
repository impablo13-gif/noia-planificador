import { useMemo } from 'react'
import { Gauge } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { sugerenciasCarga, UMBRALES_ACWR } from '../staffVirtual.js'
import { datosStaff, semaforo } from './staffDatos.js'

const NIVEL = {
  muy_alto: { label: 'Muy alta', color: 'var(--danger-600)', bg: 'var(--danger-100)' },
  alto: { label: 'Alta', color: 'var(--warn-600)', bg: 'var(--warn-100)' },
  ok: { label: 'Normal', color: 'var(--success-600)', bg: 'var(--success-100)' },
  bajo: { label: 'Baja', color: 'var(--blue-600, #2563eb)', bg: 'var(--blue-100, #dbeafe)' },
  sin_datos: { label: 'Sin datos', color: 'var(--ink-500)', bg: 'var(--gray-100)' },
}

// Semáforo de carga: carga de la última semana frente a la media semanal del
// último mes (RPE × minutos), sumando lo hecho con otros equipos del club.
export default function SemaforoCargaView() {
  const d = useMemo(() => datosStaff(), [])
  const filas = useMemo(() => semaforo(d).sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1)), [d])
  const max = Math.max(2, ...filas.map((f) => f.ratio || 0))
  return (
    <div>
      <PageHeader icon={Gauge} title="Semáforo de carga" hint={`Carga de los últimos 7 días frente a la media semanal de las 4 últimas (RPE × minutos). Por encima de ${UMBRALES_ACWR.alto} conviene vigilar; por encima de ${UMBRALES_ACWR.muyAlto}, ajustar. Incluye los días con otro equipo.`} />
      <SugerenciasPanel modulo="carga" titulo="Carga" items={sugerenciasCarga(filas, d.hoy)} />
      <div className="card">
        {filas.every((f) => f.nivel === 'sin_datos') && <p className="ops-empty">Con el RPE de los jugadores (Bienestar o Modo pista) el semáforo se calcula solo.</p>}
        <div className="sem-lista">
          {filas.map((f) => {
            const n = NIVEL[f.nivel]
            return (
              <div key={f.player.id} className="sem-fila">
                <span className="sem-nombre">{f.player.nombre}</span>
                <span className="sem-barra">
                  <span className="sem-zona" style={{ left: `${(UMBRALES_ACWR.bajo / max) * 100}%`, width: `${((UMBRALES_ACWR.alto - UMBRALES_ACWR.bajo) / max) * 100}%` }} />
                  {f.ratio != null && <span className="sem-punto" style={{ left: `${Math.min(100, (f.ratio / max) * 100)}%`, background: n.color }} />}
                </span>
                <span className="pc-estado" style={{ color: n.color, background: n.bg }}>{f.ratio != null ? `${f.ratio}× · ` : ''}{n.label}</span>
                <span className="muted" style={{ fontSize: 12 }}>{f.aguda ? `${f.aguda} UA semana` : ''}{f.otroEquipo ? ` · ${f.otroEquipo} día(s) con otro equipo` : ''}{f.estimados ? ' · parte estimada' : ''}</span>
              </div>
            )
          })}
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Franja verde = zona habitual ({UMBRALES_ACWR.bajo}–{UMBRALES_ACWR.alto}). Los días con otro equipo sin RPE se estiman (RPE 6 × minutos registrados o 75').</p>
      </div>
    </div>
  )
}
