import { useMemo, useState } from 'react'
import { PieChart } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { getOrganizacion, updateOrganizacion } from '../db.js'
import { repartoTemporada, sugerenciasReparto } from '../utilidades.js'
import { datosStaff } from './staffDatos.js'

// Reparto de minutos de la temporada: quién juega cuánto, con un mínimo que
// marcas tú (opcional, útil en categorías formativas).
export default function RepartoMinutosView() {
  const d = useMemo(() => datosStaff(), [])
  const [minimo, setMinimo] = useState(() => Number(getOrganizacion().minimoMinutosPct) || 0)
  const r = useMemo(() => repartoTemporada({ players: d.players, partidos: d.partidos, minimoPct: minimo }), [d, minimo])
  const guardarMinimo = (v) => { setMinimo(v); updateOrganizacion({ minimoMinutosPct: v }) }
  return (
    <div>
      <PageHeader icon={PieChart} title="Reparto de minutos" hint={`${d.partidos.length} partidos de Quinteto · ${r.disponibles} minutos posibles por jugador.`}>
        <label className="range-label">Mínimo deseado <input type="number" min={0} max={100} value={minimo} onChange={(e) => guardarMinimo(Number(e.target.value))} style={{ width: 64 }} /> %</label>
      </PageHeader>
      <SugerenciasPanel modulo="reparto" titulo="Reparto de minutos" items={sugerenciasReparto(r, minimo, d.hoy)} />
      <section className="card">
        {r.filas.length === 0 || !d.partidos.length ? <p className="ops-empty">Importa partidos de Quinteto para ver el reparto.</p> : r.filas.map((f) => (
          <div key={f.player.id} className="rep-fila">
            <span className="ib-bar__label"><strong>{f.player.nombre}</strong> <span className="muted">{f.player.posicion}</span></span>
            <span className="rep-barra">
              <span style={{ width: `${f.pct}%` }} className={minimo && f.pct < minimo && f.player.posicion !== 'Portero' ? 'is-bajo' : ''} />
              {minimo > 0 && <i style={{ left: `${minimo}%` }} />}
            </span>
            <span><strong>{f.pct}%</strong> <span className="muted">{f.min}' · {f.jugados} PJ{f.rachaSinJugar >= 2 ? ` · ${f.rachaSinJugar} seguidos sin jugar` : ''}</span></span>
          </div>
        ))}
        {minimo > 0 && <p className="muted" style={{ fontSize: 12 }}>La raya marca tu mínimo ({minimo}%). Los porteros no cuentan para el aviso.</p>}
      </section>
    </div>
  )
}
