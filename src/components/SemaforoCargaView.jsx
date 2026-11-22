import { useMemo } from 'react'
import { Gauge } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { sugerenciasCarga, UMBRALES_ACWR, cargasDiarias } from '../staffVirtual.js'
import { monotonia } from '../futsalPro.js'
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
  const diariasDe = (p) => cargasDiarias({ playerId: p.id, nombre: p.nombre, bienestar: d.bienestar, sesiones: d.sesiones, partidos: d.partidos, movs: d.movs, hasta: d.hoy })
  const dias28 = Array.from({ length: 28 }, (_, i) => { const t = new Date(`${d.hoy}T12:00`); t.setDate(t.getDate() - 27 + i); return t.toISOString().slice(0, 10) })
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
                <span className="muted" style={{ fontSize: 12 }}>{(() => { const mo = monotonia(diariasDe(f.player), d.hoy); return mo.monotonia != null ? <span className={mo.alta ? 'neg' : ''}>monotonía {mo.monotonia} · strain {mo.strain} · </span> : null })()}{f.aguda ? `${f.aguda} UA semana` : ''}{f.otroEquipo ? ` · ${f.otroEquipo} día(s) con otro equipo` : ''}{f.estimados ? ' · parte estimada' : ''}</span>
              </div>
            )
          })}
        </div>
        {filas.some((f) => f.nivel !== 'sin_datos') && (
          <div className="carga-cal">
            <h4 className="pc-vistazo__h">Carga diaria · 4 semanas (◆ = con otro equipo)</h4>
            {filas.filter((f) => f.nivel !== 'sin_datos').map((f) => {
              const dd = diariasDe(f.player)
              const mx = Math.max(1, ...Object.values(dd).map((x) => x.carga))
              return (
                <div key={f.player.id} className="carga-cal__fila">
                  <span className="sem-nombre">{f.player.nombre}</span>
                  <span className="carga-cal__dias">{dias28.map((dia) => { const x = dd[dia]; return <i key={dia} title={`${dia}: ${x ? Math.round(x.carga) : 0} UA${x?.otroEquipo ? ' (otro equipo)' : ''}`} style={{ background: x ? `color-mix(in srgb, var(--accent-600) ${Math.round(15 + (x.carga / mx) * 85)}%, var(--surface))` : 'var(--gray-100)' }}>{x?.otroEquipo ? '◆' : ''}</i> })}</span>
                </div>
              )
            })}
          </div>
        )}
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Monotonía semanal (media/desviación de la carga diaria, Foster): por encima de 2, semana demasiado uniforme; conviene alternar días duros y suaves.</p>
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Franja verde = zona habitual ({UMBRALES_ACWR.bajo}–{UMBRALES_ACWR.alto}). Los días con otro equipo sin RPE se estiman (RPE 6 × minutos registrados o 75').</p>
      </div>
    </div>
  )
}
