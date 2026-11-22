import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, ArrowLeftRight } from 'lucide-react'
import { getMatches, updateMatch, getPlayers, getPartidosNpa } from '../db.js'
import { turnos } from '../futsalPro.js'

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const IDEAL_SEG = { corto: 120, medio: 240, largo: 330 }

// En pista (opcional, tablet en el banquillo): reloj de partido, tiempo de
// cada jugador en su turno y en total, aviso suave cuando llega a su
// duración de turno habitual y cambios tocando banquillo → pista.
export default function BanquilloPista({ matchId }) {
  const match = getMatches().find((m) => m.id === matchId)
  const players = useMemo(() => getPlayers(), [])
  const convocados = (match?.convocatoria?.jugadores || []).map((id) => players.find((p) => p.id === id)).filter(Boolean)
  const ideal = useMemo(() => Object.fromEntries(turnos(getPartidosNpa(), convocados).map((t) => [t.player.id, t.ideal ? IDEAL_SEG[t.ideal.id] : Math.max(150, Math.min(300, t.mediaSeg || 240))])), [convocados.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const inicial = match?.banquillo?.pista || { enPista: (match?.convocatoria?.inicial || []).slice(0, 5), total: {}, turno: {}, reloj: 0 }
  const [st, setSt] = useState(inicial)
  const [corre, setCorre] = useState(false)
  const [sel, setSel] = useState(null)
  const ref = useRef(st)
  ref.current = st
  useEffect(() => {
    if (!corre) return undefined
    const id = setInterval(() => setSt((s) => {
      const total = { ...s.total }
      const turno = { ...s.turno }
      s.enPista.forEach((p) => { total[p] = (total[p] || 0) + 1; turno[p] = (turno[p] || 0) + 1 })
      return { ...s, total, turno, reloj: s.reloj + 1 }
    }), 1000)
    return () => clearInterval(id)
  }, [corre])
  useEffect(() => {
    const id = setInterval(() => { const m = getMatches().find((x) => x.id === matchId); if (m) updateMatch(matchId, { banquillo: { ...(m.banquillo || {}), pista: ref.current } }) }, 10000)
    return () => clearInterval(id)
  }, [matchId])
  if (!match) return null
  if (convocados.length === 0) return <p className="muted" style={{ fontSize: 12.5 }}>Haz la convocatoria (Jornada) para usar el control de pista.</p>

  function tocar(id) {
    if (!sel) { setSel(id); return }
    if (sel === id) { setSel(null); return }
    const aPista = st.enPista.includes(sel) ? id : sel
    const aBanco = st.enPista.includes(sel) ? sel : id
    if (st.enPista.includes(aPista) || !st.enPista.includes(aBanco)) {
      // dos de pista o dos de banquillo: cambia la selección
      setSel(id)
      return
    }
    setSt((s) => ({ ...s, enPista: s.enPista.map((x) => (x === aBanco ? aPista : x)), turno: { ...s.turno, [aPista]: 0, [aBanco]: 0 } }))
    setSel(null)
  }
  function alternarPista(id) {
    setSt((s) => (s.enPista.includes(id) ? { ...s, enPista: s.enPista.filter((x) => x !== id) } : s.enPista.length < 5 ? { ...s, enPista: [...s.enPista, id], turno: { ...s.turno, [id]: 0 } } : s))
  }
  const banco = convocados.filter((p) => !st.enPista.includes(p.id)).sort((a, b) => (st.total[a.id] || 0) - (st.total[b.id] || 0))
  return (
    <div className="pista-live">
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className={`btn ${corre ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setCorre((c) => !c)}>{corre ? <><Pause size={15} /> Parar reloj</> : <><Play size={15} /> Reloj</>}</button>
        <strong className="pista-live__reloj">{fmt(st.reloj)}</strong>
        <span className="muted" style={{ fontSize: 12 }}><ArrowLeftRight size={12} /> Cambio: toca uno del banquillo y uno de pista</span>
      </div>
      <div className="pista-live__cols">
        <div>
          <small className="muted">En pista ({st.enPista.length}/5)</small>
          {st.enPista.map((id) => {
            const p = players.find((x) => x.id === id)
            const t = st.turno[id] || 0
            const lim = ideal[id] || 240
            return p && (
              <button key={id} type="button" className={`pista-live__j${sel === id ? ' is-sel' : ''}${t >= lim ? ' is-aviso' : t >= lim * 0.8 ? ' is-casi' : ''}`} onClick={() => tocar(id)} onDoubleClick={() => alternarPista(id)}>
                <strong>{p.dorsal != null && p.dorsal !== '' ? `${p.dorsal} ` : ''}{p.nombre}</strong>
                <span>turno {fmt(t)} <small className="muted">/ {fmt(lim)}</small></span>
                <span className="muted">total {fmt(st.total[id] || 0)}</span>
              </button>
            )
          })}
        </div>
        <div>
          <small className="muted">Banquillo (menos minutos primero)</small>
          {banco.map((p) => (
            <button key={p.id} type="button" className={`pista-live__j pista-live__j--banco${sel === p.id ? ' is-sel' : ''}`} onClick={() => (st.enPista.length < 5 && !sel ? alternarPista(p.id) : tocar(p.id))}>
              <strong>{p.dorsal != null && p.dorsal !== '' ? `${p.dorsal} ` : ''}{p.nombre}</strong>
              <span className="muted">total {fmt(st.total[p.id] || 0)}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>El aviso (naranja/rojo) usa la duración de turno que mejor os funciona según Quinteto, o 4' si aún no hay datos. Es una ayuda: las estadísticas oficiales siguen en Quinteto.</p>
    </div>
  )
}
