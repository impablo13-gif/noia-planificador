import { useEffect, useRef, useState } from 'react'
import { Timer, Play, Pause, RotateCcw, Save, Trash2, Maximize2, Volume2, VolumeX } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { PRESETS_CRONO, estadoEn, duracionTotal, formatoReloj } from '../cronometro.js'

const KEY = 'nexo:crono-presets'
function leerPresets() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || PRESETS_CRONO
  } catch {
    return PRESETS_CRONO
  }
}

// Pitido con WebAudio (sin archivos): agudo al empezar a trabajar, grave al
// parar, cortos en los 3 últimos segundos.
let ctx = null
function pitar(freq, dur = 0.18) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = freq
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + dur + 0.05)
  } catch {
    // Sin audio: el cambio de color avisa igualmente.
  }
}

const ETIQUETA = { preparacion: 'Preparados', trabajo: 'Trabajo', pausa: 'Pausa', fin: 'Fin' }

// Cronómetro de tareas para pista: el entrenador sin ayudante no tiene que
// mirar el reloj ni cantar los tiempos.
export default function CronometroView() {
  const [presets, setPresets] = useState(leerPresets)
  const [cfg, setCfg] = useState(presets[0] || PRESETS_CRONO[0])
  const [t, setT] = useState(0)
  const [corriendo, setCorriendo] = useState(false)
  const [sonido, setSonido] = useState(true)
  const inicio = useRef(null)
  const ultimo = useRef({ fase: null, seg: null })
  const lock = useRef(null)
  const panel = useRef(null)
  const est = estadoEn(cfg, t)
  const total = duracionTotal(cfg)

  useEffect(() => {
    if (!corriendo) return undefined
    inicio.current = performance.now() - t * 1000
    const id = setInterval(() => {
      const nt = (performance.now() - inicio.current) / 1000
      setT(nt)
      if (nt >= total) setCorriendo(false)
    }, 100)
    navigator.wakeLock?.request('screen').then((l) => { lock.current = l }).catch(() => {})
    return () => {
      clearInterval(id)
      lock.current?.release?.().catch(() => {})
    }
  }, [corriendo])

  // Avisos sonoros en los cambios de fase y en la cuenta atrás.
  useEffect(() => {
    if (!corriendo || !sonido) return
    const seg = Math.ceil(est.restante)
    if (ultimo.current.fase !== est.fase) {
      if (est.fase === 'trabajo') pitar(1046, 0.5)
      if (est.fase === 'pausa' || est.fase === 'fin') pitar(523, 0.7)
    } else if (seg !== ultimo.current.seg && seg <= 3 && seg > 0) {
      pitar(880, 0.12)
    }
    ultimo.current = { fase: est.fase, seg }
  }, [est.fase, est.restante, corriendo, sonido])

  function elegir(p) {
    setCorriendo(false)
    setT(0)
    setCfg(p)
  }

  function guardarPreset() {
    const nombre = window.prompt('Nombre del intervalo', `${cfg.series} × ${formatoReloj(cfg.trabajo)}`)
    if (!nombre?.trim()) return
    const next = [...presets, { ...cfg, id: `p${Date.now()}`, nombre: nombre.trim() }]
    setPresets(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* sin almacenamiento */ }
  }

  function borrarPreset(id) {
    const next = presets.filter((p) => p.id !== id)
    setPresets(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* sin almacenamiento */ }
  }

  return (
    <div>
      <PageHeader icon={Timer} title="Cronómetro de tareas" hint="Series, trabajo y pausa con aviso sonoro. La pantalla no se apaga mientras corre." />
      <div className="crono-layout">
        <section ref={panel} className={`crono crono--${est.fase}`}>
          <div className="crono__fase">{ETIQUETA[est.fase]}{est.fase !== 'fin' && est.fase !== 'preparacion' ? ` · serie ${est.serie}/${est.series}` : ''}</div>
          <div className="crono__reloj" aria-live="polite">{formatoReloj(est.restante)}</div>
          <div className="crono__barra"><span style={{ width: `${Math.min(100, (t / total) * 100)}%` }} /></div>
          <div className="crono__controles">
            <button type="button" className="crono-btn" onClick={() => { setCorriendo(false); setT(0) }} aria-label="Reiniciar"><RotateCcw size={22} /></button>
            <button type="button" className="crono-btn crono-btn--main" onClick={() => { if (est.fase === 'fin') setT(0); setCorriendo((c) => !c) }} aria-label={corriendo ? 'Pausar' : 'Empezar'}>
              {corriendo ? <Pause size={30} /> : <Play size={30} />}
            </button>
            <button type="button" className="crono-btn" onClick={() => setSonido((s) => !s)} aria-label={sonido ? 'Silenciar' : 'Activar sonido'}>{sonido ? <Volume2 size={22} /> : <VolumeX size={22} />}</button>
            <button type="button" className="crono-btn" onClick={() => panel.current?.requestFullscreen?.()} aria-label="Pantalla completa"><Maximize2 size={22} /></button>
          </div>
        </section>

        <aside className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Intervalo</h3>
          <div className="grid cols-3">
            <div className="field"><label className="field__label">Series</label><input type="number" min={1} value={cfg.series} onChange={(e) => { setCorriendo(false); setT(0); setCfg({ ...cfg, series: Number(e.target.value) }) }} /></div>
            <div className="field"><label className="field__label">Trabajo (s)</label><input type="number" min={5} value={cfg.trabajo} onChange={(e) => { setCorriendo(false); setT(0); setCfg({ ...cfg, trabajo: Number(e.target.value) }) }} /></div>
            <div className="field"><label className="field__label">Pausa (s)</label><input type="number" min={0} value={cfg.pausa} onChange={(e) => { setCorriendo(false); setT(0); setCfg({ ...cfg, pausa: Number(e.target.value) }) }} /></div>
          </div>
          <p className="section-hint">Total: {formatoReloj(total)} (incluye {5} s de preparación).</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={guardarPreset}><Save size={13} /> Guardar intervalo</button>
          <h4 className="group-title">Guardados</h4>
          <ul className="pf-list">
            {presets.map((p) => (
              <li key={p.id} className="row spread">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => elegir(p)}>{p.nombre}</button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Borrar ${p.nombre}`} onClick={() => window.confirm(`¿Borrar «${p.nombre}»?`) && borrarPreset(p.id)}><Trash2 size={12} /></button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  )
}
