import { useEffect, useState } from 'react'
import { getFile } from '../db.js'
import { siglasEquipo, mismoNombre } from '../resultados.js'

// Color estable por nombre para el escudo de reserva (solo identifica, no es un dato).
const tono = (n) => [...String(n)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)

function Escudo({ nombre, fileId, src }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let vivo = true
    let u = null
    setUrl(null)
    if (fileId) getFile(fileId).then((r) => { if (vivo && r) { u = URL.createObjectURL(r.blob); setUrl(u) } })
    return () => { vivo = false; if (u) URL.revokeObjectURL(u) }
  }, [fileId])
  if (url || src) return <img src={url || src} alt="" className="clasif__escudo" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
  return <span className="clasif__escudo clasif__escudo--siglas" style={{ background: `hsl(${tono(nombre)} 45% 38%)` }} aria-hidden="true">{siglasEquipo(nombre)}</span>
}

// Últimos 5 partidos de un equipo a partir de forma = { equipo: ['3-1', …] } (G, E o P con el marcador).
const ultimos = (forma, equipo) => {
  const lista = forma[equipo] || forma[Object.keys(forma).find((k) => mismoNombre(k, equipo))] || []
  return lista.slice(-5).map((m) => { const [a, b] = m.split('-').map(Number); return { marcador: m, r: a > b ? 'G' : a === b ? 'E' : 'P' } })
}

// Tabla de clasificación con escudo. Escudo propio y de rivales: los que ya tiene Nexo
// (Rivales → escudo); si no hay, siglas con color. Si no, el de la RFEF (clasificacion.json); si tampoco, siglas con color.
export default function TablaClasificacion({ tabla, esMia, rivales = [], escudoPropio, proximo, forma, escudos = {} }) {
  if (!tabla.length) return null
  const escudoDe = (f) => (esMia(f) ? escudoPropio : rivales.find((o) => mismoNombre(o.name, f.equipo))?.shieldFileId)
  const maxPts = Math.max(...tabla.map((f) => f.puntos), 1)
  return (
    <div className={`clasif${forma ? ' clasif--forma' : ''}`} role="table" aria-label="Clasificación">
      <div className="clasif__fila clasif__fila--cab" role="row">
        <span role="columnheader">#</span><span role="columnheader">Equipo</span>
        <span role="columnheader" className="clasif__sec">PJ</span><span role="columnheader" className="clasif__sec">G</span><span role="columnheader" className="clasif__sec">E</span><span role="columnheader" className="clasif__sec">P</span>
        <span role="columnheader" className="clasif__sec">GF</span><span role="columnheader" className="clasif__sec">GC</span>{forma && <span role="columnheader" className="clasif__sec">Forma</span>}<span role="columnheader">DG</span><span role="columnheader">Pts</span>
      </div>
      {tabla.map((f) => {
        const dg = f.gf != null && f.gc != null ? f.gf - f.gc : null
        const mia = esMia(f)
        const prox = proximo && mismoNombre(f.equipo, proximo)
        return (
          <div key={f.pos + f.equipo} role="row" className={`clasif__fila${mia ? ' is-mia' : ''}${prox ? ' is-prox' : ''}${f.pos === 1 ? ' is-lider' : ''}`}>
            <span role="cell" className="clasif__pos">{f.pos}</span>
            <span role="cell" className="clasif__equipo"><Escudo nombre={f.equipo} fileId={escudoDe(f)} src={escudos[f.equipo] || escudos[Object.keys(escudos).find((k) => mismoNombre(k, f.equipo))]} /><span className="clasif__nombre">{f.equipo}{prox ? <em> · próximo rival</em> : null}</span></span>
            <span role="cell" className="clasif__sec">{f.j ?? ''}</span><span role="cell" className="clasif__sec">{f.g ?? ''}</span><span role="cell" className="clasif__sec">{f.e ?? ''}</span><span role="cell" className="clasif__sec">{f.p ?? ''}</span>
            <span role="cell" className="clasif__sec">{f.gf ?? ''}</span><span role="cell" className="clasif__sec">{f.gc ?? ''}</span>
            {forma && <span role="cell" className="clasif__sec clasif__forma">{ultimos(forma, f.equipo).map((m, i) => <b key={i} className={`clasif__r clasif__r--${m.r}`} title={m.marcador}>{m.r}</b>)}</span>}<span role="cell" className={`clasif__dg${dg > 0 ? ' is-pos' : dg < 0 ? ' is-neg' : ''}`}>{dg == null ? '' : dg > 0 ? `+${dg}` : dg}</span>
            <span role="cell" className="clasif__pts"><span className="clasif__barra" style={{ width: `${(f.puntos / maxPts) * 100}%` }} /><strong>{f.puntos}</strong></span>
          </div>
        )
      })}
    </div>
  )
}
