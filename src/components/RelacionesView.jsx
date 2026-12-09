import { useMemo } from 'react'
import { Network, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { getSesiones, getPartidosNpa } from '../db.js'
import { CONTENIDOS_BASE } from '../sesionesEngine.js'
import { trabajoVsResultados, sugerenciasRelaciones } from '../analisisEquipo.js'

const r1 = (v) => (v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('es-ES'))

// Trabajo de la semana frente a lo que pasó en el partido: minutos de cada
// contenido en los 7 días previos y goles de la fase de juego relacionada
// (las fases de gol de Quinteto). Solo indicios, con la muestra a la vista.
export default function RelacionesView() {
  const rels = useMemo(() => trabajoVsResultados(getSesiones(), getPartidosNpa()), [])
  const conFase = rels[0]?.n || 0
  const etiqueta = (c) => CONTENIDOS_BASE.find((x) => x.id === c)?.label || c

  return (
    <div>
      <PageHeader icon={Network} title="Trabajo y resultados" hint="Compara los partidos tras semanas con más minutos de un contenido con los de semanas con menos. Son indicios para pensar, no pruebas." />
      {conFase < 6 ? (
        <p className="ops-empty">Hacen falta al menos 6 partidos de Quinteto con la fase de cada gol anotada y sesiones registradas la semana anterior. Ahora hay {conFase}. Se irá llenando solo a medida que importes partidos.</p>
      ) : (
        <>
          <SugerenciasPanel modulo="relaciones" titulo="Trabajo y resultados" items={sugerenciasRelaciones(rels)} />
          <div className="card table-scroll">
            <table className="eval-table ib-tabla">
              <thead>
                <tr><th>Contenido</th><th>Qué se mira</th><th>Semanas con más</th><th>Semanas con menos</th><th>Lectura</th></tr>
              </thead>
              <tbody>
                {rels.map((r) => (
                  <tr key={`${r.contenido}-${r.lado}`}>
                    <td><strong>{etiqueta(r.contenido)}</strong></td>
                    <td style={{ textAlign: 'left' }}>{r.label}</td>
                    <td className="num">{r1(r.alto.goles)} <span className="muted">/partido · ≈{Math.round(r.alto.min || 0)}'</span></td>
                    <td className="num">{r1(r.bajo.goles)} <span className="muted">/partido · ≈{Math.round(r.bajo.min || 0)}'</span></td>
                    <td className="num">
                      {!r.fiable ? <span className="muted">poca muestra</span> : r.mejor == null ? <span className="muted"><Minus size={12} /> sin diferencia</span> : r.mejor ? <span className="pos"><TrendingUp size={12} /> a favor</span> : <span className="neg"><TrendingDown size={12} /> en contra</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>{conFase} partidos con fase de gol. Cada partido se compara con los minutos de ese contenido en sus 7 días previos; se parte en dos mitades (más / menos trabajo). El rival, las bajas y el azar pesan mucho: úsalo como pista.</p>
          </div>
        </>
      )}
    </div>
  )
}
