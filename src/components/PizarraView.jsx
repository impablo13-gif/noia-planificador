import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Presentation, Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight, Plus, Trash2, Copy, Save, Download, Upload,
  MousePointer2, MoveRight, Type, Eraser, Undo2, Box, Square, Wand2, ArrowUp, ArrowDown, FilePlus2, Image as ImageIcon, Search, Film,
  Maximize2, Pencil, Eye, ScanEye, RotateCw,
} from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import {
  PISTA, TIPOS_FLECHA, nuevaAccion, posicionesFase, posicionesEnTiempo, avanzar, faseDesdeFlechas, duracionTotal, clamp, pid, validarAccion, orientacionPieza, siluetaFicha, figuraMuneco, ESTILOS_FICHA, estiloFichas, colorPieza, FONDOS_PISTA, fondoPista, coloresTrazo,
} from '../pizarraEngine.js'
import { grabarVideo, videoSoportado } from '../pizarraVideo.js'
import { PLANTILLAS_PIZARRA, GRUPOS_PLANTILLA, accionDesdePlantilla, lineasDePase, sombras, bloqueDefensivo, accionDesdeTracking } from '../pizarraSistemas.js'
import { getPizarraAcciones, savePizarraAccion, removePizarraAccion, ACCION_CATEGORIAS, getTareas, getMatches, getOpponents } from '../db.js'

const VIEWBOX = `-2 -2.5 ${PISTA.largo + 4} ${PISTA.ancho + 5}`
const R = 0.72
const SILUETAS = { normal: siluetaFicha(R, 'normal'), orientada: siluetaFicha(R), muneco: siluetaFicha(R * 0.85) }
const MUNECO = figuraMuneco(R)
const grados = (ang) => (ang * 180) / Math.PI

// ---------- Pista (compartida por 2D y 3D) ----------

function CourtLines({ stroke = 'rgba(35,50,74,0.85)' }) {
  const L = PISTA.largo
  const W = PISTA.ancho
  return (
    <g fill="none" stroke={stroke} strokeWidth={0.12}>
      <rect x={0} y={0} width={L} height={W} />
      <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
      <circle cx={L / 2} cy={W / 2} r={3} />
      <circle cx={L / 2} cy={W / 2} r={0.12} fill={stroke} />
      <path d={`M 0 2.5 A 6 6 0 0 1 6 8.5 L 6 11.5 A 6 6 0 0 1 0 17.5`} />
      <path d={`M ${L} 2.5 A 6 6 0 0 0 ${L - 6} 8.5 L ${L - 6} 11.5 A 6 6 0 0 0 ${L} 17.5`} />
      <circle cx={6} cy={W / 2} r={0.12} fill={stroke} />
      <circle cx={10} cy={W / 2} r={0.12} fill={stroke} />
      <circle cx={L - 6} cy={W / 2} r={0.12} fill={stroke} />
      <circle cx={L - 10} cy={W / 2} r={0.12} fill={stroke} />
      <rect x={-1} y={8.5} width={1} height={3} strokeWidth={0.16} />
      <rect x={L} y={8.5} width={1} height={3} strokeWidth={0.16} />
    </g>
  )
}

function wavyPath(f) {
  const dx = f.x2 - f.x1
  const dy = f.y2 - f.y1
  const len = Math.hypot(dx, dy)
  if (len < 0.01) return ''
  const ux = dx / len
  const uy = dy / len
  const steps = Math.max(8, Math.round(len * 3))
  const stop = Math.max(0, len - 1.1)
  let d = `M ${f.x1} ${f.y1}`
  for (let s = 1; s <= steps; s++) {
    const along = (stop * s) / steps
    const off = Math.sin((along / 1.1) * Math.PI) * 0.35
    d += ` L ${f.x1 + ux * along - uy * off} ${f.y1 + uy * along + ux * off}`
  }
  d += ` L ${f.x2} ${f.y2}`
  return d
}

function Arrow({ f, color, onClick, opacity = 1 }) {
  const common = { stroke: color, strokeWidth: f.tipo === 'tiro' ? 0.24 : 0.16, fill: 'none', strokeLinecap: 'round', opacity, onClick, style: onClick ? { cursor: 'pointer' } : undefined }
  const head = f.tipo === 'linea' || f.tipo === 'bloqueo' ? undefined : `url(#head-${f.tipo})`
  if (f.tipo === 'conduccion') return <path d={wavyPath(f)} {...common} markerEnd={head} />
  if (f.tipo === 'bloqueo') {
    const len = Math.hypot(f.x2 - f.x1, f.y2 - f.y1) || 1
    const nx = -(f.y2 - f.y1) / len
    const ny = (f.x2 - f.x1) / len
    return (
      <g opacity={opacity} onClick={onClick} style={common.style}>
        <line x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} stroke={color} strokeWidth={0.16} strokeLinecap="round" />
        <line x1={f.x2 + nx * 0.8} y1={f.y2 + ny * 0.8} x2={f.x2 - nx * 0.8} y2={f.y2 - ny * 0.8} stroke={color} strokeWidth={0.24} strokeLinecap="round" />
      </g>
    )
  }
  return (
    <line
      x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} {...common}
      strokeDasharray={f.tipo === 'pase' ? '0.55 0.4' : f.tipo === 'linea' ? '0.3 0.3' : undefined}
      markerEnd={head}
    />
  )
}


function ArrowDefs({ fondo = FONDOS_PISTA[0] }) {
  const trazo = coloresTrazo(fondo)
  return (
    <defs>
      {Object.entries(trazo.flechas).map(([tipo, c]) => (
        <marker key={tipo} id={`head-${tipo}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill={c} />
        </marker>
      ))}
      {/* Parquet claro: tablillas de 6 x 0,6 m con juntas alternas. */}
      {/* Suelo: tablillas de 6 x 0,6 m con juntas alternas (liso si el fondo no tiene juntas). */}
      <pattern id="parquet" width={6} height={1.2} patternUnits="userSpaceOnUse">
        <rect width={6} height={1.2} fill={fondo.suelo} />
        <rect y={0.6} width={6} height={0.6} fill={fondo.alterno} />
        {fondo.junta && <path d="M 0 0.6 H 6 M 0 1.2 H 6 M 0 0 V 0.6 M 3 0.6 V 1.2" stroke={fondo.junta} strokeWidth={0.03} />}
      </pattern>
      <linearGradient id="parquet-brillo" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fff" stopOpacity={0.22} />
        <stop offset="55%" stopColor="#fff" stopOpacity={0} />
        <stop offset="100%" stopColor="#8a6a3a" stopOpacity={0.08} />
      </linearGradient>
      <radialGradient id="ball-grad" cx="35%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#fff" />
        <stop offset="100%" stopColor="#d9dde3" />
      </radialGradient>
    </defs>
  )
}

function Piece2D({ p, pos, ang = 0, estilo = 'orientada', color = '#888', onPointerDown, selected }) {
  if (p.tipo === 'balon') {
    return <circle cx={pos.x} cy={pos.y} r={0.45} fill="url(#ball-grad)" stroke="#1d2230" strokeWidth={0.1} onPointerDown={onPointerDown} style={{ cursor: 'grab' }} />
  }
  if (p.tipo === 'cono') {
    return <path d={`M ${pos.x} ${pos.y - 0.6} L ${pos.x + 0.55} ${pos.y + 0.45} L ${pos.x - 0.55} ${pos.y + 0.45} Z`} fill="#ff9f1c" stroke="#7a4300" strokeWidth={0.07} onPointerDown={onPointerDown} style={{ cursor: 'grab' }} />
  }
  const borde = p.tipo === 'portero' ? '#ffd43b' : 'rgba(255,255,255,0.95)'
  const sil = SILUETAS[estilo] || SILUETAS.orientada
  const giro = `translate(${pos.x} ${pos.y}) rotate(${grados(ang)})`
  const texto = (y, size) => (
    <text x={pos.x} y={y} textAnchor="middle" fontSize={size} fontWeight={700} fill="#fff" fontFamily="Inter, system-ui, sans-serif" style={{ pointerEvents: 'none' }}>{p.etiqueta}</text>
  )
  const anillo = selected && <circle cx={pos.x} cy={pos.y} r={R + 0.35} fill="none" stroke="#23324a" strokeWidth={0.08} strokeDasharray="0.3 0.2" />
  if (estilo === 'muneco') {
    // Huella en el suelo (hacia dónde mira) y el muñequito de pie encima.
    return (
      <g onPointerDown={onPointerDown} style={{ cursor: 'grab' }}>
        <g transform={giro} fill={color} opacity={0.4}>
          {sil.brazos.map((d) => <path key={d} d={d} />)}
          <path d={sil.cuerpo} />
        </g>
        <g transform={`translate(${pos.x} ${pos.y - R * 0.8})`}>
          <path d={MUNECO.cuerpo} transform="translate(0.06 0.08)" fill="rgba(60,40,10,0.25)" />
          <path d={MUNECO.cuerpo} fill={color} stroke={borde} strokeWidth={0.09} />
          <circle cx={MUNECO.cabeza.cx} cy={MUNECO.cabeza.cy} r={MUNECO.cabeza.r} fill="#f3d2b3" stroke={borde} strokeWidth={0.08} />
        </g>
        {texto(pos.y - R * 0.8 + MUNECO.numeroY + 0.2, 0.62)}
        {anillo}
      </g>
    )
  }
  return (
    <g onPointerDown={onPointerDown} style={{ cursor: 'grab' }}>
      {/* Visto desde arriba y girado hacia donde mira: brazos (detrás) y cuerpo. */}
      <g transform={giro}>
        <path d={sil.cuerpo} transform="translate(0.07 0.1)" fill="rgba(60,40,10,0.28)" />
        {sil.brazos.map((d) => <path key={d} d={d} fill={color} stroke="rgba(255,255,255,0.95)" strokeWidth={0.07} />)}
        <path d={sil.cuerpo} fill={color} stroke={borde} strokeWidth={p.tipo === 'portero' ? 0.18 : 0.11} />
      </g>
      {anillo}
      {texto(pos.y + 0.27, 0.76)}
    </g>
  )
}

// ---------- Vista en perspectiva 3D ----------
// Plano de la pista inclinado con transformaciones 3D de CSS y fichas de pie
// ("billboards") que miran siempre a la cámara. Usa las mismas posiciones
// interpoladas que la 2D: no es un motor 3D, pero da la lectura espacial
// (profundidad, altura del balón, distancias entre líneas) sin dependencias.
function Court3D({ accion, posiciones, flechas, tilt, rot }) {
  const fondo = fondoPista(accion)
  const trazo = coloresTrazo(fondo)
  const W = 880
  const H = W / 2
  const sx = W / PISTA.largo
  const counter = `rotateZ(${-rot}deg) rotateX(${-tilt}deg)`
  return (
    <div className="court3d" style={{ perspective: '1400px' }}>
      <div className="court3d__plane" style={{ width: W, height: H, transform: `rotateX(${tilt}deg) rotateZ(${rot}deg)` }}>
        <svg viewBox={`0 0 ${PISTA.largo} ${PISTA.ancho}`} width={W} height={H} className="court3d__floor">
          <ArrowDefs fondo={fondo} />
          <rect x={0} y={0} width={PISTA.largo} height={PISTA.ancho} fill="url(#parquet)" />
          <rect x={0} y={0} width={PISTA.largo} height={PISTA.ancho} fill="url(#parquet-brillo)" />
          <CourtLines stroke={trazo.lineas} />
          {flechas.map((f) => <Arrow key={f.id} f={f} color={trazo.flechas[f.tipo]} />)}
        </svg>
        {accion.piezas.map((p) => {
          const pos = posiciones[p.id]
          if (!pos) return null
          const left = pos.x * sx
          const top = pos.y * sx
          const isBall = p.tipo === 'balon'
          const estilo = estiloFichas(accion)
          const lift = isBall ? 10 + pos.z * sx : 0
          return (
            <div key={p.id} className="court3d__piece" style={{ left, top, transform: 'translate(-50%, -50%)' }}>
              <div className={`court3d__shadow${isBall ? ' court3d__shadow--ball' : ''}`} style={isBall ? { opacity: Math.max(0.25, 0.6 - pos.z * 0.15) } : undefined} />
              {!isBall && p.tipo !== 'cono' && estilo !== 'normal' && (
                // Ficha orientada tumbada en el suelo (o huella del muñequito): gira con la pista.
                <svg className="court3d__ficha" viewBox="-1.3 -1.3 2.6 2.6" width={2.6 * sx} height={2.6 * sx} style={{ left: -1.3 * sx, top: -1.3 * sx, opacity: estilo === 'muneco' ? 0.45 : 1 }}>
                  <g transform={`rotate(${grados(orientacionPieza(accion, p, posiciones))})`}>
                    {SILUETAS[estilo].brazos.map((d) => <path key={d} d={d} fill={colorPieza(accion, p)} stroke="#fff" strokeWidth={0.07} />)}
                    <path d={SILUETAS[estilo].cuerpo} fill={colorPieza(accion, p)} stroke={p.tipo === 'portero' ? '#ffd43b' : '#fff'} strokeWidth={0.11} />
                  </g>
                  {estilo === 'orientada' && <text y={0.27} textAnchor="middle" fontSize={0.76} fontWeight={700} fill="#fff" fontFamily="Inter, system-ui, sans-serif">{p.etiqueta}</text>}
                </svg>
              )}
              <div className="court3d__stand" style={{ transform: `${counter} translateY(${-lift}px)` }}>
                {isBall ? (
                  <div className="court3d__ball" />
                ) : p.tipo === 'cono' ? (
                  <div className="court3d__cone" />
                ) : estilo === 'muneco' ? (
                  <div className={`court3d__muneco${p.tipo === 'portero' ? ' is-gk' : ''}`} style={{ '--team': colorPieza(accion, p) }}>
                    <span>{p.etiqueta}</span>
                  </div>
                ) : estilo === 'normal' ? (
                  <div className={`court3d__player${p.tipo === 'portero' ? ' is-gk' : ''}`} style={{ '--team': colorPieza(accion, p) }}>
                    <span>{p.etiqueta}</span>
                  </div>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ---------- Vista principal ----------

const TOOLS = [
  { id: 'mover', label: 'Mover', icon: MousePointer2 },
  ...TIPOS_FLECHA.map((t) => ({ id: t.id, label: t.label, icon: MoveRight, arrow: true })),
  { id: 'texto', label: 'Texto', icon: Type },
  { id: 'lapiz', label: 'Lápiz', icon: Pencil },
  { id: 'orientar', label: 'Orientar', icon: RotateCw },
  { id: 'borrar', label: 'Borrar', icon: Eraser },
]

function svgPoint(svg, evt) {
  const pt = svg.createSVGPoint()
  pt.x = evt.clientX
  pt.y = evt.clientY
  const p = pt.matrixTransform(svg.getScreenCTM().inverse())
  return { x: clamp(p.x, -1.5, PISTA.largo + 1.5), y: clamp(p.y, -1.5, PISTA.ancho + 1.5) }
}

function download(name, blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const slug = (s) => (s || 'accion').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()

export default function PizarraView() {
  const [accion, setAccion] = useState(() => {
    // «Del problema a la sesión» puede pedir abrir un sistema concreto.
    try {
      const id = JSON.parse(localStorage.getItem('nexo:pizarraAbrir') || 'null')
      localStorage.removeItem('nexo:pizarraAbrir')
      if (id) return accionDesdePlantilla(id) || nuevaAccion()
    } catch { /* nada */ }
    return nuevaAccion()
  })
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [tool, setTool] = useState('mover')
  const [vista, setVista] = useState('2d')
  const [tilt, setTilt] = useState(55)
  const [rot, setRot] = useState(0)
  const [drag, setDrag] = useState(null)
  const [draft, setDraft] = useState(null)
  const [selected, setSelected] = useState(null)
  const [history, setHistory] = useState([])
  const [biblioteca, setBiblioteca] = useState(getPizarraAcciones)
  const [filtro, setFiltro] = useState('')
  const [filtroCat, setFiltroCat] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [grabando, setGrabando] = useState(null)
  const svgRef = useRef(null)
  const stageRef = useRef(null)
  const trackingRef = useRef(null)
  // Ayudas visuales opcionales (se recuerdan en este dispositivo).
  const [ayudas, setAyudasState] = useState(() => { try { return JSON.parse(localStorage.getItem('nexo:pizarraAyudas')) || {} } catch { return {} } })
  const setAyudas = (patch) => setAyudasState((a) => { const n = { ...a, ...patch }; try { localStorage.setItem('nexo:pizarraAyudas', JSON.stringify(n)) } catch { /* nada */ } return n })
  // Dibujo a mano alzada (vestuario): no se guarda en la acción.
  const [dibujos, setDibujos] = useState([])
  const [dibujo, setDibujo] = useState(null)
  const [colorLapiz, setColorLapiz] = useState('#e11d48')
  // Orientar a mano: clic sobre la ficha = gira 45°; arrastrar = apunta hacia donde arrastras.
  const [girando, setGirando] = useState(null)
  const importRef = useRef(null)
  const rafRef = useRef(null)

  // Abrir una jugada concreta pedida desde una sesión o el modo pista.
  useEffect(() => {
    let id = null
    try {
      id = sessionStorage.getItem('nexo:pizarra-abrir')
    } catch {
      id = null
    }
    if (!id) return
    const a = getPizarraAcciones().find((x) => x.id === id)
    if (a) {
      setAccion(structuredClone(a))
      setT(0)
    }
    const t0 = setTimeout(() => {
      try {
        sessionStorage.removeItem('nexo:pizarra-abrir')
      } catch {
        // Nada que limpiar.
      }
    }, 0)
    return () => clearTimeout(t0)
  }, [])

  const faseIdx = Math.round(t)
  const editable = !playing && Math.abs(t - faseIdx) < 1e-6
  const fase = accion.fases[faseIdx]
  const posiciones = useMemo(() => posicionesEnTiempo(accion, t), [accion, t])
  const fondo = fondoPista(accion)
  const trazo = coloresTrazo(fondo)
  const flechasVisibles = editable ? fase.flechas : accion.fases[Math.floor(t)]?.flechas || []
  const tareas = useMemo(() => getTareas(), [])
  const matches = useMemo(() => {
    const opp = getOpponents()
    return getMatches()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({ id: m.id, label: `${m.date} · ${opp.find((o) => o.id === m.opponentId)?.name || 'Rival'}` }))
  }, [])

  // Toda modificación pasa por aquí para poder deshacerla.
  const mutate = useCallback((fn) => {
    setAccion((prev) => {
      setHistory((h) => [...h.slice(-49), prev])
      return fn(structuredClone(prev))
    })
  }, [])

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h
      setAccion(h[h.length - 1])
      return h.slice(0, -1)
    })
  }, [])

  useEffect(() => {
    function onKey(e) {
      if (e.target.closest('input, textarea, select')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (e.key === ' ') {
        e.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Reproducción: avanza el tiempo continuo con requestAnimationFrame.
  useEffect(() => {
    if (!playing) return undefined
    let last = performance.now()
    function frame(now) {
      const dt = (now - last) / 1000
      last = now
      setT((cur) => {
        const next = avanzar(accion, cur, dt, speed)
        if (next >= accion.fases.length - 1) {
          setPlaying(false)
          return accion.fases.length - 1
        }
        return next
      })
      rafRef.current = requestAnimationFrame(frame)
    }
    rafRef.current = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(rafRef.current)
  }, [playing, speed, accion])

  function togglePlay() {
    if (accion.fases.length < 2) return
    if (!playing && t >= accion.fases.length - 1) setT(0)
    setPlaying((p) => !p)
  }

  function goFase(i) {
    setPlaying(false)
    setT(clamp(i, 0, accion.fases.length - 1))
  }

  // ---- edición sobre la pista ----

  function onPiecePointerDown(e, piece) {
    if (!editable) return
    e.stopPropagation()
    if (tool === 'borrar') {
      if (piece.tipo === 'balon') return
      mutate((a) => {
        a.piezas = a.piezas.filter((p) => p.id !== piece.id)
        a.fases.forEach((f) => delete f.posiciones[piece.id])
        return a
      })
      return
    }
    if (tool === 'orientar') {
      if (piece.tipo === 'balon' || piece.tipo === 'cono') return
      svgRef.current.setPointerCapture?.(e.pointerId)
      setHistory((h) => [...h.slice(-49), accion])
      setSelected(piece.id)
      setGirando({ id: piece.id, movido: false })
      return
    }
    if (tool !== 'mover') {
      onSvgPointerDown(e)
      return
    }
    setSelected(piece.id)
    svgRef.current.setPointerCapture?.(e.pointerId)
    setDrag({ id: piece.id, moved: false })
  }

  function onSvgPointerDown(e) {
    if (tool === 'lapiz') {
      const q = svgPoint(svgRef.current, e)
      svgRef.current.setPointerCapture?.(e.pointerId)
      setDibujo({ id: pid('t'), color: colorLapiz, puntos: [[q.x, q.y]] })
      return
    }
    if (!editable) return
    const p = svgPoint(svgRef.current, e)
    if (TIPOS_FLECHA.some((x) => x.id === tool)) {
      svgRef.current.setPointerCapture?.(e.pointerId)
      setDraft({ id: pid('l'), tipo: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y })
    } else if (tool === 'texto') {
      const texto = window.prompt('Texto de la anotación')
      if (texto?.trim()) mutate((a) => { a.fases[faseIdx].notas.push({ id: pid('n'), x: p.x, y: p.y, texto: texto.trim() }); return a })
    } else if (tool === 'mover') {
      setSelected(null)
    }
  }

  function onSvgPointerMove(e) {
    if (girando) {
      const q = svgPoint(svgRef.current, e)
      const c = posiciones[girando.id]
      if (c && Math.hypot(q.x - c.x, q.y - c.y) > 0.5) {
        const grados = Math.round((Math.atan2(q.y - c.y, q.x - c.x) * 180) / Math.PI)
        setAccion((a) => ({ ...a, piezas: a.piezas.map((p) => (p.id === girando.id ? { ...p, orientacion: grados } : p)) }))
        if (!girando.movido) setGirando({ ...girando, movido: true })
      }
      return
    }
    if (dibujo) {
      const q = svgPoint(svgRef.current, e)
      setDibujo((d) => (d ? { ...d, puntos: [...d.puntos, [q.x, q.y]] } : d))
      return
    }
    if (!drag && !draft) return
    const p = svgPoint(svgRef.current, e)
    if (drag) {
      if (!drag.moved) {
        setHistory((h) => [...h.slice(-49), accion])
        setDrag({ ...drag, moved: true })
      }
      setAccion((a) => {
        const next = { ...a, fases: a.fases.map((f, i) => (i === faseIdx ? { ...f, posiciones: { ...f.posiciones, [drag.id]: { x: clamp(p.x, -1, PISTA.largo + 1), y: clamp(p.y, -1, PISTA.ancho + 1) } } } : f)) }
        return next
      })
    } else if (draft) {
      setDraft({ ...draft, x2: p.x, y2: p.y })
    }
  }

  function onSvgPointerUp() {
    if (girando) {
      if (!girando.movido) {
        // Clic sin arrastrar: 45° más en el sentido de las agujas del reloj.
        const pieza = accion.piezas.find((p) => p.id === girando.id)
        const actual = Math.round((orientacionPieza(accion, pieza, posiciones) * 180) / Math.PI)
        const nuevo = ((actual + 45 + 540) % 360) - 180
        setAccion((a) => ({ ...a, piezas: a.piezas.map((p) => (p.id === girando.id ? { ...p, orientacion: nuevo } : p)) }))
      }
      setGirando(null)
      return
    }
    if (dibujo) {
      if (dibujo.puntos.length > 1) setDibujos((ds) => [...ds, dibujo])
      setDibujo(null)
      return
    }
    if (draft && Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 0.6) {
      const f = draft
      mutate((a) => { a.fases[faseIdx].flechas.push(f); return a })
    }
    setDraft(null)
    setDrag(null)
  }

  function removeFlecha(id) {
    if (tool !== 'borrar' || !editable) return
    mutate((a) => { a.fases[faseIdx].flechas = a.fases[faseIdx].flechas.filter((f) => f.id !== id); return a })
  }

  function removeNota(id) {
    if (tool !== 'borrar' || !editable) return
    mutate((a) => { a.fases[faseIdx].notas = a.fases[faseIdx].notas.filter((n) => n.id !== id); return a })
  }

  function addPieza(tipo, equipo) {
    const mismos = accion.piezas.filter((p) => p.equipo === equipo && p.tipo === 'jugador').length
    const piece = { id: pid('x'), tipo, equipo, etiqueta: tipo === 'portero' ? 'P' : tipo === 'jugador' ? String(mismos + 1) : '' }
    mutate((a) => {
      a.piezas.push(piece)
      a.fases[0].posiciones[piece.id] = { x: equipo === 'B' ? 30 : 10, y: tipo === 'cono' ? 2 : 10 }
      return a
    })
    setSelected(piece.id)
  }

  // ---- fases ----

  function addFase(fromArrows) {
    mutate((a) => {
      const nueva = fromArrows ? faseDesdeFlechas(a, faseIdx) : { id: pid('f'), nombre: `Fase ${faseIdx + 2}`, duracion: 1.5, posiciones: {}, flechas: [], notas: [] }
      a.fases.splice(faseIdx + 1, 0, nueva)
      return a
    })
    setT(faseIdx + 1)
  }

  function removeFase() {
    if (accion.fases.length < 2) return
    mutate((a) => {
      const borrada = a.fases[faseIdx]
      // Lo que la fase borrada fijaba pasa a la siguiente, para no teletransportar a nadie.
      if (a.fases[faseIdx + 1]) a.fases[faseIdx + 1].posiciones = { ...borrada.posiciones, ...a.fases[faseIdx + 1].posiciones }
      a.fases.splice(faseIdx, 1)
      return a
    })
    setT(Math.max(0, faseIdx - 1))
  }

  function moveFase(dir) {
    const j = faseIdx + dir
    if (j < 0 || j >= accion.fases.length) return
    mutate((a) => {
      // Reordenar fija las posiciones resueltas de las dos fases, para que
      // cada una conserve exactamente lo que se veía en ella.
      const pi = posicionesFase(a, faseIdx)
      const pj = posicionesFase(a, j)
      a.fases[faseIdx].posiciones = pi
      a.fases[j].posiciones = pj
      ;[a.fases[faseIdx], a.fases[j]] = [a.fases[j], a.fases[faseIdx]]
      return a
    })
    setT(j)
  }

  function patchFase(patch) {
    mutate((a) => { Object.assign(a.fases[faseIdx], patch); return a })
  }

  // ---- biblioteca y exportación ----

  function guardar() {
    let nombre = accion.nombre.trim()
    if (!nombre) {
      nombre = window.prompt('Nombre de la acción')?.trim()
      if (!nombre) return
    }
    const saved = savePizarraAccion({ ...accion, nombre })
    setAccion(saved)
    setBiblioteca(getPizarraAcciones())
    setSavedMsg('Guardada en la biblioteca')
    setTimeout(() => setSavedMsg(''), 2000)
  }

  function cargar(a) {
    setPlaying(false)
    setHistory([])
    setAccion(structuredClone(a))
    setT(0)
    setSelected(null)
  }

  function cargarPlantilla(id) {
    if (!id) return
    if (history.length > 0 && !window.confirm('¿Cargar este sistema? Lo que no hayas guardado de la acción actual se pierde.')) return
    cargar(accionDesdePlantilla(id))
  }

  // Jugada real desde Atalaya V2: el análisis (posiciones) y, si se quiere,
  // las identidades (quién es quién y de qué equipo).
  async function importarTracking(e) {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!files.length) return
    try {
      const datos = await Promise.all(files.map(async (f) => JSON.parse(await f.text())))
      const analysis = datos.find((d) => Array.isArray(d?.frames))
      const identity = datos.find((d) => d && d !== analysis && d.tracks && !Array.isArray(d.frames))
      if (!analysis) throw new Error('No encuentro posiciones («frames») en esos archivos. Elige el análisis de Atalaya V2.')
      const tramo = window.prompt('¿Qué tramo del vídeo? En segundos, desde-hasta (p. ej. 125-140). Vacío = desde el principio.', '')
      if (tramo === null) return
      const [desde, hasta] = tramo.split(/[-–]/).map((x) => Number(x.trim()))
      const a = accionDesdeTracking(analysis, identity, {
        desde: Number.isFinite(desde) ? desde : 0,
        hasta: Number.isFinite(hasta) ? hasta : Infinity,
        nombre: tramo.trim() ? `Jugada real ${tramo.trim()} s` : 'Jugada real',
      })
      if (!a) throw new Error('No hay posiciones en ese tramo.')
      if (a.fases.length > 40) {
        a.fases = a.fases.slice(0, 40)
        window.alert('Tramo largo: se han cargado los primeros 40 segundos.')
      }
      cargar(a)
      setDibujos([])
    } catch (err) {
      window.alert(err.message || String(err))
    }
  }

  function vestuario() {
    const el = stageRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen?.()
    else el.requestFullscreen?.().catch(() => window.alert('Este navegador no permite pantalla completa aquí.'))
  }

  function nueva() {
    if (history.length > 0 && !window.confirm('¿Empezar una acción nueva? Lo que no hayas guardado se pierde.')) return
    cargar(nuevaAccion())
  }

  function duplicar(a) {
    const copia = structuredClone(a)
    delete copia.id
    copia.nombre = `${a.nombre} (copia)`
    savePizarraAccion(copia)
    setBiblioteca(getPizarraAcciones())
  }

  function borrar(a) {
    if (!window.confirm(`¿Borrar «${a.nombre}» de la biblioteca? No se puede deshacer.`)) return
    removePizarraAccion(a.id)
    setBiblioteca(getPizarraAcciones())
    if (accion.id === a.id) setAccion((cur) => ({ ...cur, id: undefined }))
  }

  function exportJSON() {
    const data = { formato: 'pizarra-accion', version: 1, accion }
    download(`${slug(accion.nombre)}.json`, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  }

  async function importJSON(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const a = data.accion || data
      if (!validarAccion(a)) throw new Error('formato')
      delete a.id
      cargar(a)
    } catch {
      window.alert('Ese archivo no es una acción de pizarra exportada desde aquí.')
    }
  }

  async function exportVideo() {
    if (accion.fases.length < 2) {
      window.alert('Necesitas al menos dos fases para grabar un vídeo.')
      return
    }
    setPlaying(false)
    setGrabando(0)
    try {
      const { blob, ext } = await grabarVideo(accion, { velocidad: speed, onProgreso: (p) => setGrabando(p) })
      download(`${slug(accion.nombre)}.${ext}`, blob)
    } catch (e) {
      window.alert(`No se pudo grabar el vídeo: ${e.message || e}`)
    } finally {
      setGrabando(null)
    }
  }

  function exportPNG() {
    const svg = svgRef.current
    const clone = svg.cloneNode(true)
    clone.setAttribute('width', '1760')
    clone.setAttribute('height', String(Math.round((1760 * (PISTA.ancho + 5)) / (PISTA.largo + 4))))
    const xml = new XMLSerializer().serializeToString(clone)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      canvas.toBlob((blob) => blob && download(`${slug(accion.nombre)}-fase-${faseIdx + 1}.png`, blob), 'image/png')
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
  }

  const visibles = biblioteca.filter((a) => {
    if (filtroCat && a.categoria !== filtroCat) return false
    if (!filtro.trim()) return true
    const hay = `${a.nombre} ${a.descripcion || ''} ${(a.etiquetas || []).join(' ')}`.toLowerCase()
    return hay.includes(filtro.trim().toLowerCase())
  })

  const selPiece = accion.piezas.find((p) => p.id === selected)
  const total = duracionTotal(accion)

  return (
    <div className="pizarra">
      <PageHeader icon={Presentation} title="Pizarra táctica" hint="Construye la acción por fases, dibuja los movimientos y reprodúcela en 2D o en perspectiva 3D.">
        <select className="pizarra__sistemas" value="" onChange={(e) => cargarPlantilla(e.target.value)} aria-label="Cargar un sistema o una ABP">
          <option value="">Sistemas y ABP…</option>
          {GRUPOS_PLANTILLA.map((g) => (
            <optgroup key={g} label={g}>
              {Object.entries(PLANTILLAS_PIZARRA).filter(([, pl]) => pl.grupo === g).map(([id, pl]) => <option key={id} value={id}>{pl.nombre}</option>)}
            </optgroup>
          ))}
        </select>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => trackingRef.current?.click()} title="Carga una jugada real del tracking de Atalaya V2 (análisis y, si quieres, identidades)"><ScanEye size={14} /> Jugada real (Atalaya)</button>
        <input ref={trackingRef} type="file" accept="application/json,.json" multiple onChange={importarTracking} style={{ display: 'none' }} />
        <button type="button" className="btn btn-secondary btn-sm" onClick={nueva}><FilePlus2 size={14} /> Nueva</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={guardar}><Save size={14} /> {accion.id ? 'Guardar cambios' : 'Guardar'}</button>
      </PageHeader>
      {savedMsg && <div className="toast-inline" role="status">{savedMsg}</div>}

      <div className="pizarra__layout">
        <div className="pizarra__stage" ref={stageRef}>
          <div className="pizarra__toolbar" role="toolbar" aria-label="Herramientas de dibujo">
            {TOOLS.map(({ id, label, icon: Icon, arrow }) => (
              <button
                key={id}
                type="button"
                className={`tool-btn${tool === id ? ' is-active' : ''}`}
                onClick={() => setTool(id)}
                title={label}
                aria-pressed={tool === id}
                disabled={vista === '3d'}
              >
                {arrow ? <span className={`arrow-swatch arrow-swatch--${id}`} /> : <Icon size={15} />}
                <span>{label}</span>
              </button>
            ))}
            <span className="toolbar-sep" />
            <button type="button" className="tool-btn" onClick={undo} disabled={history.length === 0} title="Deshacer (Ctrl+Z)"><Undo2 size={15} /><span>Deshacer</span></button>
            <span className="toolbar-sep" />
            <div className="segmented" role="group" aria-label="Vista">
              <button type="button" className={vista === '2d' ? 'is-active' : ''} onClick={() => setVista('2d')}><Square size={13} /> 2D</button>
              <button type="button" className={vista === '3d' ? 'is-active' : ''} onClick={() => setVista('3d')}><Box size={13} /> 3D</button>
            </div>
            <span className="toolbar-sep" />
            <div className="segmented" role="group" aria-label="Ayudas visuales (opcionales)">
              <button type="button" className={ayudas.lineas ? 'is-active' : ''} aria-pressed={!!ayudas.lineas} onClick={() => setAyudas({ lineas: !ayudas.lineas })} title="Líneas de pase del que lleva el balón: verdes abiertas, rojas cerradas"><Eye size={13} /> Pases</button>
              <button type="button" className={ayudas.sombras ? 'is-active' : ''} aria-pressed={!!ayudas.sombras} onClick={() => setAyudas({ sombras: !ayudas.sombras })} title="Zona que tapa cada defensor respecto al balón">Sombras</button>
              <button type="button" className={ayudas.bloque ? 'is-active' : ''} aria-pressed={!!ayudas.bloque} onClick={() => setAyudas({ bloque: !ayudas.bloque })} title="Profundidad y anchura del bloque defensivo y huecos de más de 8 m">Bloque</button>
            </div>
            <button type="button" className="tool-btn" onClick={vestuario} title="Pantalla completa para el vestuario (tablet): dibuja encima con el lápiz"><Maximize2 size={15} /><span>Vestuario</span></button>
            {tool === 'lapiz' && (
              <span className="row" style={{ gap: 4, alignItems: 'center' }}>
                {['#e11d48', '#111827', '#f8fafc', '#facc15'].map((c) => <button key={c} type="button" className={`lapiz-color${colorLapiz === c ? ' is-active' : ''}`} style={{ background: c }} onClick={() => setColorLapiz(c)} aria-label={`Color del lápiz ${c}`} />)}
                <button type="button" className="tool-btn" onClick={() => setDibujos([])} disabled={!dibujos.length}><Eraser size={15} /><span>Borrar dibujo</span></button>
              </span>
            )}
          </div>

          {vista === '2d' ? (
            <svg
              ref={svgRef}
              className={`pizarra__court tool-${tool}`}
              viewBox={VIEWBOX}
              xmlns="http://www.w3.org/2000/svg"
              onPointerDown={onSvgPointerDown}
              onPointerMove={onSvgPointerMove}
              onPointerUp={onSvgPointerUp}
              onPointerLeave={onSvgPointerUp}
              role="img"
              aria-label={`Pista con ${accion.piezas.length} piezas, fase ${faseIdx + 1} de ${accion.fases.length}`}
            >
              <ArrowDefs fondo={fondo} />
              <rect x={-2} y={-2.5} width={PISTA.largo + 4} height={PISTA.ancho + 5} fill={fondo.entorno} />
              <rect x={0} y={0} width={PISTA.largo} height={PISTA.ancho} fill="url(#parquet)" />
              <rect x={0} y={0} width={PISTA.largo} height={PISTA.ancho} fill="url(#parquet-brillo)" />
              <CourtLines stroke={trazo.lineas} />
              {flechasVisibles.map((f) => (
                <Arrow key={f.id} f={f} color={trazo.flechas[f.tipo]} opacity={editable ? 1 : 0.35} onClick={() => removeFlecha(f.id)} />
              ))}
              {draft && <Arrow f={draft} color={trazo.flechas[draft.tipo]} opacity={0.8} />}
              {ayudas.sombras && sombras(accion, posiciones).map((sh) => (
                <polygon key={`s-${sh.id}`} points={sh.puntos.map((q) => q.join(',')).join(' ')} fill="rgba(15,23,42,0.13)" style={{ pointerEvents: 'none' }} />
              ))}
              {ayudas.lineas && lineasDePase(accion, posiciones).map((l) => (
                <line key={`p-${l.a}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.abierta ? '#16a34a' : '#dc2626'} strokeWidth={0.16} strokeDasharray={l.abierta ? '0' : '0.5 0.35'} opacity={0.85} style={{ pointerEvents: 'none' }} />
              ))}
              {ayudas.bloque && (() => {
                const bl = bloqueDefensivo(accion, posiciones)
                if (!bl) return null
                return (
                  <g style={{ pointerEvents: 'none' }}>
                    <line x1={bl.xMin} y1={0} x2={bl.xMin} y2={PISTA.ancho} stroke="#7c3aed" strokeWidth={0.1} strokeDasharray="0.4 0.3" />
                    <line x1={bl.xMax} y1={0} x2={bl.xMax} y2={PISTA.ancho} stroke="#7c3aed" strokeWidth={0.1} strokeDasharray="0.4 0.3" />
                    <text x={(bl.xMin + bl.xMax) / 2} y={-0.7} textAnchor="middle" fontSize={0.8} fill={trazo.texto} fontFamily="Inter, system-ui, sans-serif">Bloque: {bl.profundidad} m de profundidad · {bl.anchura} m de anchura</text>
                    {bl.avisos.map((av) => (
                      <g key={`h-${av.id}`}>
                        <circle cx={av.x} cy={av.y} r={1.4} fill="none" stroke="#dc2626" strokeWidth={0.12} />
                        <text x={av.x} y={av.y - 1.7} textAnchor="middle" fontSize={0.7} fill="#dc2626" fontWeight={700} fontFamily="Inter, system-ui, sans-serif">aislado {av.metros} m</text>
                      </g>
                    ))}
                  </g>
                )
              })()}
              {(editable ? fase.notas : []).map((n) => (
                <g key={n.id} onClick={() => removeNota(n.id)} style={tool === 'borrar' ? { cursor: 'pointer' } : undefined}>
                  <rect x={n.x - 0.2} y={n.y - 0.95} width={n.texto.length * 0.52 + 0.4} height={1.3} rx={0.3} fill="rgba(15,18,25,0.78)" />
                  <text x={n.x} y={n.y} fontSize={0.85} fill="#fff" fontFamily="Inter, system-ui, sans-serif">{n.texto}</text>
                </g>
              ))}
              {accion.piezas.map((p) => (
                <Piece2D key={p.id} p={p} pos={posiciones[p.id]} ang={orientacionPieza(accion, p, posiciones)} estilo={estiloFichas(accion)} color={colorPieza(accion, p)} selected={p.id === selected} onPointerDown={(e) => onPiecePointerDown(e, p)} />
              ))}
              {[...dibujos, ...(dibujo ? [dibujo] : [])].map((d) => (
                <polyline key={d.id} points={d.puntos.map((q) => q.join(',')).join(' ')} fill="none" stroke={d.color} strokeWidth={0.2} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />
              ))}
              <text x={PISTA.largo / 2} y={PISTA.ancho + 1.7} textAnchor="middle" fontSize={0.9} fill={trazo.texto} fontFamily="Inter, system-ui, sans-serif">
                {editable ? `${fase.nombre} · fase ${faseIdx + 1}/${accion.fases.length}` : `Reproduciendo · ${Math.floor(t) + 1} → ${Math.min(Math.floor(t) + 2, accion.fases.length)}`}
              </text>
            </svg>
          ) : (
            <>
              <Court3D accion={accion} posiciones={posiciones} flechas={flechasVisibles} tilt={tilt} rot={rot} />
              <div className="row" style={{ gap: 18, flexWrap: 'wrap', marginTop: 8 }}>
                <label className="range-label">Inclinación <input type="range" min={0} max={70} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} /></label>
                <label className="range-label">Giro <input type="range" min={-180} max={180} value={rot} onChange={(e) => setRot(Number(e.target.value))} /></label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTilt(55); setRot(0) }}>Vista lateral</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTilt(0); setRot(0) }}>Cenital</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTilt(62); setRot(-90) }}>Desde portería</button>
              </div>
              <p className="section-hint">La 3D es una vista en perspectiva de la misma secuencia (se edita en 2D).</p>
            </>
          )}

          <div className="player-bar">
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => goFase(0)} aria-label="Primera fase"><SkipBack size={15} /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => goFase(Math.ceil(t) - 1)} aria-label="Fase anterior"><ChevronLeft size={16} /></button>
            <button type="button" className="btn btn-primary btn-icon" onClick={togglePlay} disabled={accion.fases.length < 2} aria-label={playing ? 'Pausa' : 'Reproducir'}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => goFase(Math.floor(t) + 1)} aria-label="Fase siguiente"><ChevronRight size={16} /></button>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => goFase(accion.fases.length - 1)} aria-label="Última fase"><SkipForward size={15} /></button>
            <input
              type="range"
              className="player-bar__scrub"
              min={0}
              max={Math.max(0, accion.fases.length - 1)}
              step={0.01}
              value={t}
              onChange={(e) => { setPlaying(false); setT(Number(e.target.value)) }}
              aria-label="Línea de tiempo"
            />
            <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Velocidad">
              {[0.25, 0.5, 1, 1.5, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
            <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{total.toFixed(1)} s</span>
          </div>

          <div className="phase-strip" role="list" aria-label="Fases">
            {accion.fases.map((f, i) => (
              <button key={f.id} type="button" role="listitem" className={`phase-chip${i === faseIdx && editable ? ' is-active' : ''}`} onClick={() => goFase(i)}>
                <span className="phase-chip__n">{i + 1}</span>
                {f.nombre}
              </button>
            ))}
          </div>
        </div>

        <aside className="pizarra__side">
          <section className="side-card">
            <h4>Fase {faseIdx + 1}</h4>
            <input type="text" value={fase.nombre} disabled={!editable} onChange={(e) => patchFase({ nombre: e.target.value })} aria-label="Nombre de la fase" />
            <label className="range-label">Duración del paso hasta aquí
              <input type="number" min={0.3} max={10} step={0.1} value={fase.duracion} disabled={!editable || faseIdx === 0} onChange={(e) => patchFase({ duracion: Number(e.target.value) })} style={{ width: 70 }} /> s
            </label>
            <div className="btn-stack">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => addFase(true)} disabled={!editable} title="Crea la fase siguiente moviendo cada pieza a la punta de su flecha">
                <Wand2 size={14} /> Siguiente fase desde las flechas
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addFase(false)} disabled={!editable}><Plus size={14} /> Fase vacía</button>
              <div className="row" style={{ gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => moveFase(-1)} disabled={!editable || faseIdx === 0} aria-label="Mover fase antes"><ArrowUp size={14} /></button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => moveFase(1)} disabled={!editable || faseIdx === accion.fases.length - 1} aria-label="Mover fase después"><ArrowDown size={14} /></button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={removeFase} disabled={!editable || accion.fases.length < 2}><Trash2 size={14} /> Quitar fase</button>
              </div>
            </div>
          </section>

          <section className="side-card">
            <h4>Piezas</h4>
            <div className="piece-buttons">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addPieza('jugador', 'A')}><span className="dot" style={{ background: accion.colores.A }} /> Jugador</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addPieza('jugador', 'B')}><span className="dot" style={{ background: accion.colores.B }} /> Rival</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addPieza('portero', 'A')}><span className="dot dot--gk" style={{ background: colorPieza(accion, { tipo: 'portero', equipo: 'A' }) }} /> Portero</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addPieza('cono', null)}>▲ Cono</button>
            </div>
            <div className="row" style={{ gap: 10, marginTop: 8 }}>
              <label className="range-label">Equipo <input type="color" value={accion.colores.A} onChange={(e) => mutate((a) => { a.colores.A = e.target.value; return a })} /></label>
              <label className="range-label">Rival <input type="color" value={accion.colores.B} onChange={(e) => mutate((a) => { a.colores.B = e.target.value; return a })} /></label>
              <label className="range-label">Portero <input type="color" value={colorPieza(accion, { tipo: 'portero', equipo: 'A' })} onChange={(e) => mutate((a) => { a.colores.PA = e.target.value; return a })} /></label>
              <label className="range-label">Portero rival <input type="color" value={colorPieza(accion, { tipo: 'portero', equipo: 'B' })} onChange={(e) => mutate((a) => { a.colores.PB = e.target.value; return a })} /></label>
            </div>
            {selPiece && selPiece.tipo !== 'balon' && selPiece.tipo !== 'cono' && (
              <div className="range-label" style={{ marginTop: 8 }}>
                <span>Color de esta ficha</span>
                <input type="color" value={colorPieza(accion, selPiece)} onChange={(e) => mutate((a) => { a.piezas.find((p) => p.id === selPiece.id).color = e.target.value; return a })} aria-label="Color de la ficha seleccionada" />
                {selPiece.color && <button type="button" className="btn btn-ghost btn-sm" onClick={() => mutate((a) => { delete a.piezas.find((p) => p.id === selPiece.id).color; return a })}>Color del equipo</button>}
              </div>
            )}
            {selPiece && selPiece.tipo !== 'balon' && selPiece.tipo !== 'cono' && (
              <label className="range-label" style={{ marginTop: 8 }}>Etiqueta de la ficha
                <input type="text" maxLength={3} value={selPiece.etiqueta} onChange={(e) => mutate((a) => { a.piezas.find((p) => p.id === selPiece.id).etiqueta = e.target.value; return a })} style={{ width: 56 }} />
              </label>
            )}
            <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 12 }}>Fondo</span>
              {FONDOS_PISTA.map((f) => (
                <button key={f.id} type="button" className={`fondo-pista${fondo.id === f.id ? ' is-active' : ''}`} style={{ background: f.suelo }} title={f.label} aria-label={`Fondo: ${f.label}`} aria-pressed={fondo.id === f.id} onClick={() => setAccion({ ...accion, fondo: f.id })} />
              ))}
            </div>
            <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 12 }}>Fichas</span>
              {ESTILOS_FICHA.map((e) => (
                <button key={e.id} type="button" className={`chip${estiloFichas(accion) === e.id ? ' is-active' : ''}`} aria-pressed={estiloFichas(accion) === e.id} onClick={() => setAccion({ ...accion, estiloFichas: e.id })}>{e.label}</button>
              ))}
            </div>
            {estiloFichas(accion) !== 'normal' && (
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className={`btn btn-sm ${tool === 'orientar' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTool(tool === 'orientar' ? 'mover' : 'orientar')} aria-pressed={tool === 'orientar'}><RotateCw size={13} /> Orientar a mano</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={!accion.piezas.some((p) => Number.isFinite(p.orientacion))} onClick={() => mutate((a) => { a.piezas.forEach((p) => { delete p.orientacion }); return a })}>Todas en auto</button>
                {tool === 'orientar' && <small className="muted" style={{ flexBasis: '100%' }}>Pulsa una ficha para girarla 45° o arrastra desde ella hacia donde debe mirar.</small>}
              </div>
            )}
            {selPiece && selPiece.tipo !== 'balon' && selPiece.tipo !== 'cono' && estiloFichas(accion) !== 'normal' && (
              <div className="range-label" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                <span>Orientación</span>
                <input type="range" min={-180} max={180} step={15} value={Math.round((orientacionPieza(accion, selPiece, posiciones) * 180) / Math.PI)} onChange={(e) => mutate((a) => { a.piezas.find((p) => p.id === selPiece.id).orientacion = Number(e.target.value); return a })} aria-label="Orientación corporal en grados" style={{ flex: 1 }} />
                <button type="button" className={`btn btn-sm ${Number.isFinite(selPiece.orientacion) ? 'btn-ghost' : 'btn-secondary'}`} title="Mira al balón (o a la portería rival si lleva el balón)" onClick={() => mutate((a) => { delete a.piezas.find((p) => p.id === selPiece.id).orientacion; return a })}>Auto</button>
              </div>
            )}
          </section>

          <section className="side-card">
            <h4>Acción</h4>
            <input type="text" value={accion.nombre} onChange={(e) => setAccion({ ...accion, nombre: e.target.value })} placeholder="Nombre (ej. Banda ofensiva «Remo»)" aria-label="Nombre de la acción" />
            <select value={accion.categoria} onChange={(e) => setAccion({ ...accion, categoria: e.target.value })} aria-label="Categoría">
              {ACCION_CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input
              type="text"
              value={(accion.etiquetas || []).join(', ')}
              onChange={(e) => setAccion({ ...accion, etiquetas: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
              placeholder="Etiquetas, separadas por comas"
              aria-label="Etiquetas"
            />
            <textarea rows={3} value={accion.descripcion} onChange={(e) => setAccion({ ...accion, descripcion: e.target.value })} placeholder="Descripción, consignas, cuándo usarla…" aria-label="Descripción" />
            <select value={accion.vinculos?.tareaId || ''} onChange={(e) => setAccion({ ...accion, vinculos: { ...accion.vinculos, tareaId: e.target.value } })} aria-label="Vincular a tarea">
              <option value="">Sin tarea vinculada</option>
              {tareas.map((ta) => <option key={ta.id} value={ta.id}>{ta.nombre}</option>)}
            </select>
            <select value={accion.vinculos?.matchId || ''} onChange={(e) => setAccion({ ...accion, vinculos: { ...accion.vinculos, matchId: e.target.value } })} aria-label="Vincular a partido">
              <option value="">Sin partido vinculado</option>
              {matches.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={exportPNG} disabled={vista !== '2d'} title="Imagen de la fase actual"><ImageIcon size={14} /> PNG</button>
              {videoSoportado() && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={exportVideo} disabled={grabando != null} title="Vídeo WebM de la secuencia a la velocidad elegida">
                  <Film size={14} /> {grabando != null ? `Grabando ${Math.round(grabando * 100)}%` : 'Vídeo'}
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={exportJSON}><Download size={14} /> Exportar</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => importRef.current?.click()}><Upload size={14} /> Importar</button>
              <input ref={importRef} type="file" accept="application/json,.json" onChange={importJSON} style={{ display: 'none' }} />
            </div>
          </section>
        </aside>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="row spread" style={{ flexWrap: 'wrap', gap: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>Biblioteca de acciones ({biblioteca.length})</h3>
          <div className="row" style={{ gap: 8 }}>
            <div className="input-icon"><Search size={14} /><input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar" aria-label="Buscar en la biblioteca" /></div>
            <select value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)} aria-label="Filtrar por categoría">
              <option value="">Todas las categorías</option>
              {ACCION_CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {biblioteca.length === 0 && <p className="section-hint" style={{ marginTop: 10 }}>Guarda tu primera acción para empezar la biblioteca (ABP, salidas de presión, 5x4…).</p>}
        <div className="library-grid">
          {visibles.map((a) => (
            <article key={a.id} className={`library-card${a.id === accion.id ? ' is-current' : ''}`}>
              <button type="button" className="library-card__main" onClick={() => cargar(a)}>
                <svg viewBox={VIEWBOX} className="library-card__thumb" aria-hidden="true">
                  <rect x={-2} y={-2.5} width={PISTA.largo + 4} height={PISTA.ancho + 5} fill={fondoPista(a).suelo} />
                  <CourtLines stroke={coloresTrazo(fondoPista(a)).lineas} />
                  {a.piezas.map((p) => {
                    const pos = posicionesFase(a, 0)[p.id]
                    return <circle key={p.id} cx={pos.x} cy={pos.y} r={p.tipo === 'balon' ? 0.5 : 1} fill={p.tipo === 'balon' ? '#fff' : p.tipo === 'cono' ? '#ff9f1c' : colorPieza(a, p)} />
                  })}
                </svg>
                <strong>{a.nombre}</strong>
                <span className="muted">{a.categoria} · {a.fases.length} fases</span>
              </button>
              <div className="library-card__actions">
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => duplicar(a)} aria-label={`Duplicar ${a.nombre}`}><Copy size={13} /></button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => borrar(a)} aria-label={`Borrar ${a.nombre}`}><Trash2 size={13} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
