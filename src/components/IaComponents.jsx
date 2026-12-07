import { useEffect, useRef, useState } from 'react'
import { Sparkles, Square, Mic, MicOff, Cpu, Globe2, Laptop, KeyRound, Ban, ShieldAlert, Check, Copy } from 'lucide-react'
import {
  getIaConfig, setIaConfig, cadenaMotores, iaActiva, saleDelDispositivo, preguntar, describirMotor, diagnostico, MODELOS_NAVEGADOR, PRESETS_LOCAL, PRESETS_API, detectarOllama, baseOllama, getUso, resumenUso, borrarUso,
} from '../ia.js'

// Respuesta de la IA integrada dentro de cualquier pantalla: botón
// «Preguntar aquí», texto que va llegando, parar y copiar. Si no hay IA
// configurada no se muestra (queda el «Copiar» de siempre).
export function PreguntarAqui({ prompt, etiqueta = 'Preguntar aquí', disabled, onGuardarRespuesta, etiquetaGuardar = 'Guardar' }) {
  const [cfg] = useState(getIaConfig)
  const [respuesta, setRespuesta] = useState('')
  const [estado, setEstado] = useState('idle')
  const [progreso, setProgreso] = useState(null)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const ctrl = useRef(null)

  if (!iaActiva(cfg)) return null

  async function lanzar() {
    if (saleDelDispositivo(cfg) && !window.confirm('Con este motor la consulta (con los datos del equipo que incluye) se envía al servicio externo configurado. ¿Continuar?')) return
    ctrl.current = new AbortController()
    setEstado('pensando')
    setRespuesta('')
    setError('')
    try {
      await preguntar(prompt, {
        tarea: 'generador',
        signal: ctrl.current.signal,
        onToken: (t) => { setRespuesta(t); setEstado('escribiendo') },
        onProgreso: (p) => setProgreso(p),
      })
      setEstado('hecho')
    } catch (e) {
      if (e.name === 'AbortError') setEstado('hecho')
      else {
        setError(e.message || String(e))
        setEstado('error')
      }
    } finally {
      setProgreso(null)
    }
  }

  return (
    <div className="ia-box">
      <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="ia-box__motor"><Sparkles size={13} /> {describirMotor(cfg)}</span>
        {estado === 'pensando' || estado === 'escribiendo' ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ctrl.current?.abort()}><Square size={12} /> Parar</button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={lanzar} disabled={disabled}><Sparkles size={14} /> {etiqueta}</button>
        )}
      </div>
      {progreso && (
        <div className="ia-progress">
          <div className="ia-progress__bar"><span style={{ width: `${Math.round((progreso.progreso || 0) * 100)}%` }} /></div>
          <span className="muted">{progreso.texto}</span>
        </div>
      )}
      {estado === 'pensando' && !progreso && <p className="muted" style={{ fontSize: 13 }}>Pensando…</p>}
      {error && <p className="aviso aviso--alta" style={{ margin: 0 }}>{error}</p>}
      {respuesta && (
        <>
          <div className="ia-answer">{respuesta}</div>
          {estado === 'hecho' && (
            <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="muted" style={{ fontSize: 12 }}>Generado por IA: revísalo antes de aplicarlo.</span>
              <span className="row" style={{ gap: 4 }}>
                {onGuardarRespuesta && <button type="button" className="btn btn-secondary btn-sm" onClick={() => onGuardarRespuesta(respuesta)}>{etiquetaGuardar}</button>}
                <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(respuesta).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>
                  {copied ? <Check size={13} /> : <Copy size={13} />} Copiar respuesta
                </button>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// Dictado por voz para campos de texto (reconocimiento de voz de Chrome /
// Edge). Útil en pista, con el móvil en la mano. El audio lo procesa el
// servicio de voz del navegador, así que se avisa la primera vez.
const Reconocimiento = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

export function DictadoBoton({ onTexto }) {
  const [activo, setActivo] = useState(false)
  const rec = useRef(null)
  useEffect(() => () => rec.current?.stop(), [])
  if (!Reconocimiento) return null

  function toggle() {
    if (activo) {
      rec.current?.stop()
      return
    }
    try {
      if (!localStorage.getItem('nexo:dictado-ok')) {
        if (!window.confirm('El dictado usa el reconocimiento de voz del navegador: el audio lo procesa el servicio de voz de Google/Microsoft. ¿Activarlo?')) return
        localStorage.setItem('nexo:dictado-ok', '1')
      }
    } catch {
      // Sin almacenamiento: se pregunta cada vez.
    }
    const r = new Reconocimiento()
    r.lang = 'es-ES'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      const texto = Array.from(e.results).slice(e.resultIndex).filter((x) => x.isFinal).map((x) => x[0].transcript).join(' ').trim()
      if (texto) onTexto(texto)
    }
    r.onend = () => setActivo(false)
    r.onerror = () => setActivo(false)
    rec.current = r
    r.start()
    setActivo(true)
  }

  return (
    <button type="button" className={`btn btn-ghost btn-sm btn-icon dictado${activo ? ' is-on' : ''}`} onClick={toggle} title={activo ? 'Parar dictado' : 'Dictar por voz'} aria-label={activo ? 'Parar dictado' : 'Dictar por voz'} aria-pressed={activo}>
      {activo ? <MicOff size={14} /> : <Mic size={14} />}
    </button>
  )
}

// Ajustes de la IA integrada (en Ajustes).
export function IaAjustes() {
  const [cfg, setCfg] = useState(getIaConfig)
  const [diag, setDiag] = useState(null)
  useEffect(() => {
    diagnostico().then(setDiag)
  }, [])
  const set = (patch) => setCfg(setIaConfig(patch))
  // Ollama: se detecta solo y se eligen los modelos instalados.
  const [ollama, setOllama] = useState(null)
  const [prueba, setPrueba] = useState(null)
  const buscarOllama = () => detectarOllama(baseOllama(cfg.local?.id === 'ollama' ? cfg.local.url : '')).then(setOllama)
  useEffect(() => { buscarOllama() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  async function probar() {
    setPrueba({ estado: 'probando' })
    const t0 = Date.now()
    try {
      let txt = ''
      await preguntar('Responde en una frase: ¿qué es una transición defensiva en fútbol sala?', { onToken: (t) => { txt = t } })
      setPrueba({ estado: 'ok', ms: Date.now() - t0, txt })
    } catch (e) {
      setPrueba({ estado: 'error', txt: e.message || String(e) })
    }
  }
  const usarOllama = (modelo) => set({ motor: 'local', local: { ...PRESETS_LOCAL[0], modelo: modelo || cfg.local.modelo || PRESETS_LOCAL[0].modelo } })

  const MOTORES = [
    { id: 'ninguno', icon: Ban, titulo: 'Sin IA integrada', texto: 'Solo «copiar consulta» para pegarla en tu IA. Funciona siempre.' },
    { id: 'navegador', icon: Cpu, titulo: 'En este navegador', texto: diag ? (diag.webgpu ? 'Compatible. El modelo se descarga una vez y funciona sin conexión.' : 'Este navegador no tiene WebGPU.') : 'Comprobando…', ok: diag?.webgpu },
    { id: 'chrome', icon: Globe2, titulo: 'IA de Chrome', texto: diag ? (diag.chrome ? `Disponible (${diag.chromeEstado}).` : 'No disponible en este navegador.') : 'Comprobando…', ok: diag?.chrome },
    { id: 'local', icon: Laptop, titulo: 'En tu PC', texto: 'Ollama o LM Studio instalados en este ordenador. Gratis y privado.' },
    { id: 'api', icon: KeyRound, titulo: 'Clave de API propia', texto: 'Groq, Gemini, OpenRouter (planes gratuitos) o Claude. Los datos salen del equipo.' },
  ]

  return (
    <section className="card">
      <h3 className="card-title"><Sparkles size={16} style={{ verticalAlign: -3 }} /> Inteligencia artificial integrada</h3>
      <p className="section-hint">Opcional. Activa el botón «Preguntar aquí» en el cuerpo técnico virtual, el generador de tareas y el post-partido. Se guarda solo en este dispositivo y no va en la copia de seguridad.</p>
      {ollama?.ok && cfg.motor !== 'local' && (
        <div className="aviso" style={{ marginBottom: 10 }}>
          <Laptop size={15} className="aviso__icon" />
          <div className="aviso__body">
            <strong>Ollama detectado en este ordenador{ollama.version ? ` (v${ollama.version})` : ''}</strong>
            <p className="aviso__consejo">{ollama.modelos.length ? `Modelos instalados: ${ollama.modelos.map((m) => m.id).join(', ')}.` : 'Aún no hay modelos: ejecuta «ollama pull qwen2.5:7b» (o qwen2.5:3b si el PC es modesto).'} Gratis, privado y sin conexión.</p>
            {ollama.modelos.length > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => usarOllama(ollama.modelos[0].id)}>Usar Ollama</button>}
          </div>
        </div>
      )}
      <div className="ia-motores">
        {MOTORES.map(({ id, icon: Icon, titulo, texto, ok }) => (
          <button key={id} type="button" className={`mode-option${cfg.motor === id ? ' is-active' : ''}`} onClick={() => set({ motor: id })}>
            <Icon size={20} />
            <strong>{titulo}</strong>
            <span>{texto}</span>
            {ok === false && <span className="low-text" style={{ fontSize: 12 }}>No disponible aquí</span>}
          </button>
        ))}
      </div>

      {cfg.motor === 'navegador' && (
        <div className="field" style={{ marginTop: 12 }}>
          <label className="field__label">Modelo</label>
          <select value={cfg.modeloNavegador} onChange={(e) => set({ modeloNavegador: e.target.value })}>
            {MODELOS_NAVEGADOR.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <p className="section-hint">La primera vez descarga el modelo desde Hugging Face (se queda guardado). En portátiles sin gráfica dedicada empieza por el de 1.5B. {diag && !diag.f16 ? 'Tu gráfica no tiene precisión media: se usará la versión de 32 bits, algo más pesada.' : ''}</p>
        </div>
      )}
      {cfg.motor === 'local' && (
        <div className="grid cols-3" style={{ marginTop: 12 }}>
          <div className="field">
            <label className="field__label">Programa</label>
            <select value={cfg.local.id} onChange={(e) => set({ local: { ...PRESETS_LOCAL.find((p) => p.id === e.target.value) } })}>
              {PRESETS_LOCAL.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="field"><label className="field__label">Dirección</label><input value={cfg.local.url} onChange={(e) => set({ local: { ...cfg.local, url: e.target.value } })} /></div>
          <div className="field">
            <label className="field__label">Modelo</label>
            {cfg.local.id === 'ollama' && ollama?.ok && ollama.modelos.length > 0 ? (
              <select value={cfg.local.modelo} onChange={(e) => set({ local: { ...cfg.local, modelo: e.target.value } })}>
                {!ollama.modelos.some((m) => m.id === cfg.local.modelo) && <option value={cfg.local.modelo}>{cfg.local.modelo || 'Elige'}</option>}
                {ollama.modelos.map((m) => <option key={m.id} value={m.id}>{m.id}{m.tam ? ` · ${m.tam}` : ''}</option>)}
              </select>
            ) : <input value={cfg.local.modelo} onChange={(e) => set({ local: { ...cfg.local, modelo: e.target.value } })} placeholder="Ej. qwen2.5:3b" />}
          </div>
          {cfg.local.id === 'ollama' && (
            <div style={{ gridColumn: '1 / -1' }} className="row">
              <span className={ollama?.ok ? 'pos' : 'low-text'} style={{ fontSize: 13 }}>{ollama == null ? 'Buscando Ollama…' : ollama.ok ? `Ollama conectado${ollama.version ? ` · v${ollama.version}` : ''} · ${ollama.modelos.length} modelo${ollama.modelos.length === 1 ? '' : 's'}` : `Ollama no responde (${ollama.error}). ¿Está abierto?`}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={buscarOllama}>Volver a buscar</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={probar} disabled={prueba?.estado === 'probando'}>{prueba?.estado === 'probando' ? 'Probando…' : 'Probar'}</button>
              {prueba?.estado === 'ok' && <span className="muted" style={{ fontSize: 12.5 }}>Responde en {Math.round(prueba.ms / 100) / 10} s: «{prueba.txt.slice(0, 120)}»</span>}
              {prueba?.estado === 'error' && <span className="low-text" style={{ fontSize: 12.5 }}>{prueba.txt}</span>}
            </div>
          )}
          <p className="section-hint" style={{ gridColumn: '1 / -1' }}>
            Ollama: para respuestas mejores en castellano prueba <code>ollama pull qwen2.5:7b</code> (necesita ~5 GB de RAM libre); <code>qwen2.5:3b</code> es más rápido en PCs modestos. Si usas la app publicada (no en localhost), arranca Ollama con la variable <code>OLLAMA_ORIGINS</code> con la dirección de la app. LM Studio: carga un modelo y activa «Start Server» con CORS.
          </p>
        </div>
      )}
      {cfg.motor === 'api' && (
        <div style={{ marginTop: 12 }}>
          <div className="aviso aviso--media" style={{ marginBottom: 10 }}>
            <ShieldAlert size={15} className="aviso__icon" />
            <div className="aviso__body"><strong>Los datos salen del dispositivo</strong><p className="aviso__consejo">Cada consulta (con nombres, bienestar o lesiones si los incluye) se envía al servicio elegido. Con datos de menores, valora si es aceptable para tu club. La app pide confirmación antes de cada envío.</p></div>
          </div>
          <div className="grid cols-2">
            <div className="field">
              <label className="field__label">Servicio</label>
              <select value={cfg.api.id} onChange={(e) => set({ api: { ...PRESETS_API.find((p) => p.id === e.target.value), clave: cfg.api.clave } })}>
                {PRESETS_API.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <div className="field"><label className="field__label">Modelo</label><input value={cfg.api.modelo} onChange={(e) => set({ api: { ...cfg.api, modelo: e.target.value } })} /></div>
            <div className="field"><label className="field__label">Dirección</label><input value={cfg.api.url} onChange={(e) => set({ api: { ...cfg.api, url: e.target.value } })} /></div>
            <div className="field"><label className="field__label">Clave</label><input type="password" autoComplete="off" value={cfg.api.clave} onChange={(e) => set({ api: { ...cfg.api, clave: e.target.value } })} placeholder="Se guarda solo en este navegador" /></div>
          </div>
        </div>
      )}
      {cfg.motor !== 'ninguno' && <ReservaYUso cfg={cfg} set={set} />}
    </section>
  )
}

const nombreMotor = (cfg, m) => (String(m).startsWith('extra:') ? `${PRESETS_API.find((p) => p.id === cfg.extras?.[Number(m.slice(6))]?.id)?.label || 'IA extra'} (${Number(m.slice(6)) + 1})` : NOMBRE_MOTOR[m] || m)
const NOMBRE_MOTOR = { navegador: 'En este navegador', chrome: 'IA de Chrome', local: 'En tu PC', api: 'API propia' }

// Reserva (si el motor elegido falla, prueba estos, solo los que marques) y registro de uso real.
function ReservaYUso({ cfg, set }) {
  const [uso, setUso] = useState(getUso)
  const reserva = cfg.reserva || []
  const alternativas = Object.keys(NOMBRE_MOTOR).filter((m) => m !== cfg.motor)
  const resumen = resumenUso(uso, Date.now() - 864e5)
  const setExtra = (i, patch) => set({ extras: (cfg.extras || []).map((e, k) => (k === i ? { ...e, ...patch } : e)) })
  const marcar = (m) => set({ reserva: reserva.includes(m) ? reserva.filter((x) => x !== m) : [...reserva, m] })
  return (
    <div style={{ marginTop: 14 }}>
      <label className="field__label">Si falla, probar también (en este orden)</label>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        {alternativas.map((m) => (
          <label key={m} className="row" style={{ gap: 5, fontSize: 13 }}>
            <input type="checkbox" checked={reserva.includes(m)} onChange={() => marcar(m)} /> {NOMBRE_MOTOR[m]}{m === 'api' ? ' (los datos salen del equipo)' : ''}
          </label>
        ))}
      </div>
      <p className="section-hint">Ninguna se usa si no la marcas. Sin reserva, un fallo (límite diario, sin conexión) te lo dice y puedes seguir con «Copiar».</p>
      <label className="field__label" style={{ marginTop: 10 }}>Más IA gratuitas <span className="muted">(cada una con su clave: la cuota total es la suma; se prueban en orden si la anterior falla o llega a su límite)</span></label>
      {(cfg.extras || []).map((e, i) => (
        <div key={i} className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
          <select value={e.id} style={{ width: 'auto' }} onChange={(ev) => { const p = PRESETS_API.find((x) => x.id === ev.target.value); setExtra(i, { id: p.id, url: p.url, modelo: p.modelo, tipo: p.tipo }) }}>
            {PRESETS_API.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <input type="password" placeholder="Clave" value={e.clave || ''} onChange={(ev) => setExtra(i, { clave: ev.target.value })} style={{ width: 150 }} />
          <input placeholder="Modelo" value={e.modelo || ''} onChange={(ev) => setExtra(i, { modelo: ev.target.value })} style={{ width: 190 }} />
          <input type="number" min="0" title="Consultas al día (0 = sin límite)" value={e.limiteDia || 0} onChange={(ev) => setExtra(i, { limiteDia: Math.max(0, Number(ev.target.value) || 0) })} style={{ width: 70 }} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ extras: (cfg.extras || []).filter((_, k) => k !== i) })}>Quitar</button>
        </div>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { const p = PRESETS_API[(cfg.extras || []).length % 6]; set({ extras: [...(cfg.extras || []), { id: p.id, url: p.url, modelo: p.modelo, tipo: p.tipo, clave: '', limiteDia: 0 }] }) }}>+ Añadir IA gratuita</button>
      <p className="section-hint">Las claves gratuitas las creas tú en cada servicio; se guardan solo en este navegador. Con ellas los datos de la consulta salen del equipo. Los límites de cada plan cambian: mira la web del proveedor.</p>
      <label className="field__label" style={{ marginTop: 10 }}>Motor preferido por tarea <span className="muted">(si no eliges, manda el principal)</span></label>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        {[['asistente', 'Asistente'], ['generador', 'Generador de tareas']].map(([t, nombre]) => (
          <label key={t} className="row" style={{ gap: 5, fontSize: 13 }}>{nombre}
            <select value={cfg.porTarea?.[t] || ''} style={{ width: 'auto' }} onChange={(ev) => set({ porTarea: { ...(cfg.porTarea || {}), [t]: ev.target.value } })}>
              <option value="">Automático</option>
              {cadenaMotores(cfg).map((m) => <option key={m} value={m}>{nombreMotor(cfg, m)}</option>)}
            </select>
          </label>
        ))}
      </div>
      <label className="field__label" style={{ marginTop: 10 }}>Límite diario de la API propia <span className="muted">(consultas al día; 0 = sin límite)</span></label>
      <input type="number" min="0" value={cfg.limiteApiDia || 0} onChange={(e) => set({ limiteApiDia: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 100 }} />
      <label className="field__label" style={{ marginTop: 10 }}>Memoria de la IA <span className="muted">(notas tuyas que se añaden a cada consulta; se guardan solo en este dispositivo)</span></label>
      <textarea rows={3} maxLength={1500} value={cfg.memoria || ''} onChange={(e) => set({ memoria: e.target.value })} placeholder="Ej.: Juvenil DH, 5 en pista con portero-jugador, prefiero tareas de 10-15 min." />
      <label className="field__label" style={{ marginTop: 10 }}>Uso en las últimas 24 h <span className="muted">(solo este dispositivo; caracteres de respuesta, no tokens)</span></label>
      {Object.keys(resumen).length === 0 ? <p className="muted" style={{ fontSize: 13 }}>Aún sin consultas.</p> : (
        <table className="table" style={{ fontSize: 13 }}>
          <thead><tr><th>Motor</th><th>Consultas</th><th>Errores</th><th>Tiempo medio</th><th>Último error</th></tr></thead>
          <tbody>{Object.entries(resumen).map(([m, r]) => <tr key={m}><td>{nombreMotor(cfg, m)}</td><td>{r.n}</td><td>{r.errores}</td><td>{Math.round(r.msMedio / 100) / 10} s</td><td className="muted">{r.ultimoError}</td></tr>)}</tbody>
        </table>
      )}
      <div className="row" style={{ gap: 6 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUso(getUso())}>Actualizar</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { borrarUso(); setUso([]) }}>Vaciar registro</button>
      </div>
    </div>
  )
}
