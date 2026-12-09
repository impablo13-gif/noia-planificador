import { useMemo } from 'react'
import { Swords, TrendingUp, TrendingDown, Minus, ShieldHalf } from 'lucide-react'
import PlayerAvatar from './PlayerAvatar.jsx'
import { resumenPrevio } from '../ideasRoles.js'

const COLOR = { G: 'var(--success-600)', E: 'var(--gold-600)', P: 'var(--danger-600)' }

function Delta({ v, invertir = false, etiqueta }) {
  const bueno = invertir ? v < 0 : v > 0
  const Icono = v === 0 ? Minus : v > 0 ? TrendingUp : TrendingDown
  return (
    <span className="rp-delta" style={{ color: v === 0 ? 'var(--ink-500)' : bueno ? 'var(--success-600)' : 'var(--danger-600)' }}>
      <Icono size={13} /> {v > 0 ? `+${v}` : v} {etiqueta}
    </span>
  )
}

// Resumen previo al partido en una tarjeta: rival, forma de los últimos 5
// partidos, cambio frente a la jornada anterior y bajas / sancionables. Solo
// lee lo que ya hay; no pide rellenar nada.
export default function ResumenPrevioCard({ match, rival, resultados, bajas, enCiclo }) {
  const r = useMemo(() => resumenPrevio({ resultados, fecha: match.date }), [resultados, match.date])
  return (
    <section className="card rp" aria-label="Resumen previo al partido">
      <div className="rp__rival">
        {rival?.shieldFileId
          ? <PlayerAvatar fileId={rival.shieldFileId} size="shield" />
          : <div className="vp-escudo" aria-hidden="true"><ShieldHalf size={26} /></div>}
        <div>
          <span className="rp__label"><Swords size={13} /> Antes del partido</span>
          <strong>{rival?.name || 'Rival por confirmar'}</strong>
        </div>
      </div>

      <div className="rp__bloque">
        <span className="rp__label">Forma · últimos {r.forma.length || 5}</span>
        {r.forma.length ? (
          <>
            <div className="rp__forma">
              {r.forma.map((f) => <span key={f.fecha} className="rp__chip" style={{ background: COLOR[f.res] }} title={`${f.rival} ${f.gf}-${f.gc}`}>{f.res}</span>)}
            </div>
            <span className="muted" style={{ fontSize: 12 }}>{r.puntos} pts · {r.gfMedia} a favor y {r.gcMedia} en contra de media</span>
          </>
        ) : <span className="muted" style={{ fontSize: 13 }}>Aún sin resultados anotados.</span>}
      </div>

      <div className="rp__bloque">
        <span className="rp__label">Frente a la jornada anterior</span>
        {r.vsAnterior ? (
          <div className="rp__deltas">
            <Delta v={r.vsAnterior.dGf} etiqueta="goles a favor" />
            <Delta v={r.vsAnterior.dGc} invertir etiqueta="en contra" />
            <Delta v={r.vsAnterior.dPts} etiqueta="puntos" />
          </div>
        ) : <span className="muted" style={{ fontSize: 13 }}>Hacen falta dos partidos con resultado.</span>}
      </div>

      <div className="rp__bloque">
        <span className="rp__label">Plantilla</span>
        <span style={{ fontSize: 13 }}>{bajas.length ? <><strong>Bajas:</strong> {bajas.map((p) => p.nombre).join(', ')}</> : 'Sin bajas.'}</span>
        {enCiclo.length > 0 && <span style={{ fontSize: 13, color: 'var(--warn-600)' }}>A una amarilla de sanción: {enCiclo.map((p) => p.nombre).join(', ')}</span>}
      </div>
    </section>
  )
}
