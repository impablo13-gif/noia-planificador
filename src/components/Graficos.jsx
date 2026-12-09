// Gráficos SVG sin dependencias. Cada uno lleva role="img" + aria-label con el
// resumen en texto, y un estado vacío cuando no hay datos reales.
const W = 320
const H = 120
const PAD = { l: 28, r: 8, t: 8, b: 20 }

export function Vacio({ children }) {
  return <div className="muted" style={{ fontSize: 13, padding: '18px 0', textAlign: 'center' }}>{children}</div>
}

function escala(puntos, max) {
  const vals = puntos.map((p) => p.y).filter((v) => v != null)
  const top = max ?? Math.max(1, ...vals)
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const px = (i) => PAD.l + (puntos.length === 1 ? iw / 2 : (i * iw) / (puntos.length - 1))
  const py = (v) => PAD.t + ih - (v / top) * ih
  return { top, px, py, ih }
}

function Ejes({ puntos, top, py }) {
  const paso = Math.max(1, Math.ceil(puntos.length / 6))
  return (
    <g fontSize="9" fill="currentColor" opacity="0.6">
      {[0, top / 2, top].map((v) => (
        <g key={v}><line x1={PAD.l} x2={W - PAD.r} y1={py(v)} y2={py(v)} stroke="currentColor" opacity="0.15" /><text x={PAD.l - 4} y={py(v) + 3} textAnchor="end">{Math.round(v * 10) / 10}</text></g>
      ))}
      {puntos.map((p, i) => i % paso === 0 && <text key={i} x={PAD.l + ((W - PAD.l - PAD.r) * (puntos.length === 1 ? 0.5 : i / (puntos.length - 1)))} y={H - 6} textAnchor="middle">{p.x}</text>)}
    </g>
  )
}

// Línea: los huecos (y == null) cortan la línea en vez de inventar un valor.
export function LineChart({ puntos, max, unidad = '', color = 'var(--accent-600)', titulo }) {
  if (!puntos.some((p) => p.y != null)) return <Vacio>Sin datos todavía.</Vacio>
  const { top, px, py } = escala(puntos, max)
  const tramos = []
  puntos.forEach((p, i) => { if (p.y == null) { tramos.push(null) } else { const t = tramos[tramos.length - 1]; if (t) t.push([px(i), py(p.y)]); else tramos.push([[px(i), py(p.y)]]) } })
  const resumen = puntos.filter((p) => p.y != null).map((p) => `${p.x}: ${p.y}${unidad}`).join(', ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titulo}. ${resumen}`} style={{ width: '100%', height: 'auto' }}>
      <Ejes puntos={puntos} top={top} py={py} />
      {tramos.filter(Boolean).map((t, i) => <polyline key={i} points={t.map((q) => q.join(',')).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />)}
      {puntos.map((p, i) => p.y != null && <circle key={i} cx={px(i)} cy={py(p.y)} r="3" fill={color}><title>{`${p.x}: ${p.y}${unidad} (${p.n})`}</title></circle>)}
    </svg>
  )
}

export function BarChart({ barras, titulo }) {
  if (!barras.some((b) => b.v > 0)) return <Vacio>Sin datos todavía.</Vacio>
  const max = Math.max(...barras.map((b) => b.v))
  const iw = W - PAD.l - PAD.r
  const bw = iw / barras.length
  const resumen = barras.map((b) => `${b.label}: ${b.v}`).join(', ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titulo}. ${resumen}`} style={{ width: '100%', height: 'auto' }}>
      {barras.map((b, i) => {
        const h = (b.v / max) * (H - PAD.t - PAD.b - 12)
        return (
          <g key={b.label}>
            <rect x={PAD.l + i * bw + bw / 2 - Math.min(bw * 0.7, 44) / 2} y={H - PAD.b - h} width={Math.min(bw * 0.7, 44)} height={h} rx="3" fill={b.color || 'var(--accent-600)'}><title>{`${b.label}: ${b.v}`}</title></rect>
            <text x={PAD.l + i * bw + bw / 2} y={H - PAD.b - h - 3} textAnchor="middle" fontSize="10" fill="currentColor">{b.v}</text>
            <text x={PAD.l + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.7">{b.label}</text>
          </g>
        )
      })}
    </svg>
  )
}
