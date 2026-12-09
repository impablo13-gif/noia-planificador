import { useMemo } from 'react'
import { TrendingUp } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getOpponents, getPartidosNpa } from '../db.js'
import { tendenciasRivales } from '../futsalPro.js'

// Tendencias de la liga: lo que sabes de cada rival (sistema, salida de
// presión, ABP) y cómo os han marcado, en una sola tabla para anticipar.
export default function TendenciasView() {
  const filas = useMemo(() => tendenciasRivales(getOpponents(), getPartidosNpa()), [])
  const sistemas = {}
  filas.forEach((f) => { if (f.sistema) sistemas[f.sistema] = (sistemas[f.sistema] || 0) + 1 })
  return (
    <div>
      <PageHeader icon={TrendingUp} title="Tendencias de la liga" hint="Se llena con el scouting de cada rival y vuestros partidos contra ellos." />
      {Object.keys(sistemas).length > 0 && <p style={{ fontSize: 13 }}>Sistemas más vistos: {Object.entries(sistemas).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v})`).join(' · ')}</p>}
      <section className="card table-scroll">
        {filas.length === 0 ? <p className="ops-empty">Anota el scouting de los rivales (Rivales → Ficha automática) o importa partidos para ver tendencias.</p> : (
          <table className="eval-table ib-tabla zonas-tabla">
            <thead><tr><th>Rival</th><th>Sistema</th><th>Salida de presión</th><th>ABP</th><th>Cómo nos marcaron</th><th>Partidos</th></tr></thead>
            <tbody>{filas.map((f) => <tr key={f.rival.id}><td><strong>{f.rival.name}</strong></td><td>{f.sistema || '—'}</td><td>{f.salida || '—'}</td><td>{f.abp || '—'}</td><td>{f.golesNos || '—'}</td><td className="num">{f.partidos}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </div>
  )
}
