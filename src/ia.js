// Capa de IA integrada (opcional). Un único `preguntar()` para varios
// motores; la app funciona igual sin ninguno (queda "copiar consulta").
//
//  - navegador: WebLLM. El modelo se descarga una vez en el dispositivo y se
//    ejecuta con su gráfica (WebGPU). Privado y sin coste. La librería se
//    carga bajo demanda desde jsDelivr, versión fijada.
//  - chrome: IA integrada de Chrome (Gemini Nano, API `LanguageModel`) si el
//    navegador la ofrece.
//  - local: servidor compatible con OpenAI en el propio PC (Ollama, LM Studio).
//  - api: clave propia de un servicio compatible con OpenAI (Groq, Gemini,
//    OpenRouter…) o de Anthropic. Los datos SALEN del dispositivo.
//
// La configuración (y la clave, si la hay) se guarda solo en este navegador
// y NO entra en la copia de seguridad, para no compartir claves sin querer.

const KEY = 'nexo:ia'
const WEBLLM_URL = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.86/lib/index.js'

export const MODELOS_NAVEGADOR = [
  { id: 'Qwen2.5-1.5B-Instruct', label: 'Qwen 2.5 1.5B · rápido (~1 GB)', },
  { id: 'Qwen2.5-3B-Instruct', label: 'Qwen 2.5 3B · mejor español (~2 GB)' },
  { id: 'Llama-3.2-1B-Instruct', label: 'Llama 3.2 1B · el más ligero (~0,9 GB)' },
  { id: 'Llama-3.2-3B-Instruct', label: 'Llama 3.2 3B (~2 GB)' },
  { id: 'Phi-3.5-mini-instruct', label: 'Phi 3.5 mini (~2,2 GB)' },
]

export const PRESETS_LOCAL = [
  { id: 'ollama', label: 'Ollama', url: 'http://localhost:11434/v1', modelo: 'qwen2.5:3b' },
  { id: 'lmstudio', label: 'LM Studio', url: 'http://localhost:1234/v1', modelo: '' },
]

export const PRESETS_API = [
  { id: 'groq', label: 'Groq (plan gratuito)', url: 'https://api.groq.com/openai/v1', modelo: 'llama-3.3-70b-versatile', tipo: 'openai' },
  { id: 'gemini', label: 'Google Gemini (plan gratuito)', url: 'https://generativelanguage.googleapis.com/v1beta/openai', modelo: 'gemini-2.5-flash', tipo: 'openai' },
  { id: 'openrouter', label: 'OpenRouter (modelos gratuitos)', url: 'https://openrouter.ai/api/v1', modelo: 'meta-llama/llama-3.3-70b-instruct:free', tipo: 'openai' },
  { id: 'cerebras', label: 'Cerebras (plan gratuito)', url: 'https://api.cerebras.ai/v1', modelo: 'llama3.1-8b', tipo: 'openai' },
  { id: 'mistral', label: 'Mistral (plan gratuito)', url: 'https://api.mistral.ai/v1', modelo: 'mistral-small-latest', tipo: 'openai' },
  { id: 'huggingface', label: 'Hugging Face (créditos gratuitos)', url: 'https://router.huggingface.co/v1', modelo: 'meta-llama/Llama-3.3-70B-Instruct', tipo: 'openai' },
  { id: 'anthropic', label: 'Anthropic · Claude (de pago)', url: 'https://api.anthropic.com/v1', modelo: 'claude-sonnet-5-5', tipo: 'anthropic' },
]

const DEFAULT = { motor: 'ninguno', modeloNavegador: 'Qwen2.5-1.5B-Instruct', local: { ...PRESETS_LOCAL[0] }, api: { ...PRESETS_API[0], clave: '' } }

export function getIaConfig() {
  try {
    const raw = localStorage.getItem(KEY)
    const c = raw ? JSON.parse(raw) : {}
    return { ...DEFAULT, ...c, local: { ...DEFAULT.local, ...c.local }, api: { ...DEFAULT.api, ...c.api } }
  } catch {
    return DEFAULT
  }
}

export function setIaConfig(patch) {
  const next = { ...getIaConfig(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Sin almacenamiento la configuración dura lo que la sesión.
  }
  return next
}

export function iaActiva(cfg = getIaConfig()) {
  return cfg.motor !== 'ninguno'
}

// APIs gratuitas adicionales (cfg.extras): cada una con su propia clave y límite diario. Se prueban tras el motor
// elegido y su reserva, así la cuota total es la suma de todas. Sin clave no se usan.
const extrasActivos = (cfg) => (cfg.extras || []).map((e, i) => (e?.clave ? `extra:${i}` : null)).filter(Boolean)
const extraDe = (cfg, m) => (String(m).startsWith('extra:') ? (cfg.extras || [])[Number(String(m).slice(6))] : null)

export function saleDelDispositivo(cfg = getIaConfig()) {
  return cfg.motor === 'api' || (cfg.motor !== 'ninguno' && extrasActivos(cfg).length > 0) || (cfg.motor !== 'ninguno' && (cfg.reserva || []).includes('api'))
}

export async function diagnostico() {
  const out = { webgpu: false, f16: false, chrome: false }
  try {
    if (navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter()
      out.webgpu = !!adapter
      out.f16 = !!adapter?.features?.has('shader-f16')
    }
  } catch {
    // Sin WebGPU.
  }
  try {
    if (typeof self !== 'undefined' && 'LanguageModel' in self) {
      const a = await self.LanguageModel.availability()
      out.chrome = a !== 'unavailable'
      out.chromeEstado = a
    }
  } catch {
    // Sin IA integrada de Chrome.
  }
  return out
}

// ---------- motores ----------

let webllm = null
let engine = null
let engineModel = null

async function motorNavegador(cfg, mensajes, { onToken, onProgreso, signal }) {
  if (!navigator.gpu) throw new Error('Este navegador no tiene WebGPU. Usa Chrome o Edge actualizados en un ordenador, u otro motor.')
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) throw new Error('El navegador no encuentra una gráfica compatible con WebGPU.')
  const sufijo = adapter.features.has('shader-f16') ? 'q4f16_1-MLC' : 'q4f32_1-MLC'
  const modelId = `${cfg.modeloNavegador}-${sufijo}`
  if (!webllm) webllm = await import(/* @vite-ignore */ WEBLLM_URL)
  if (!engine || engineModel !== modelId) {
    engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (p) => onProgreso?.({ texto: p.text, progreso: p.progress }),
    })
    engineModel = modelId
  }
  const stream = await engine.chat.completions.create({ messages: mensajes, stream: true, temperature: 0.4 })
  let full = ''
  for await (const chunk of stream) {
    if (signal?.aborted) {
      engine.interruptGenerate()
      break
    }
    const d = chunk.choices?.[0]?.delta?.content || ''
    full += d
    if (d) onToken?.(full)
  }
  return full
}

async function motorChrome(cfg, mensajes, { onToken, signal }) {
  if (!('LanguageModel' in self)) throw new Error('Este Chrome no ofrece su IA integrada. Necesita una versión reciente y un equipo compatible.')
  const system = mensajes.find((m) => m.role === 'system')?.content
  const session = await self.LanguageModel.create(system ? { initialPrompts: [{ role: 'system', content: system }] } : {})
  const user = mensajes.filter((m) => m.role !== 'system').map((m) => m.content).join('\n\n')
  let full = ''
  const stream = session.promptStreaming(user, { signal })
  for await (const chunk of stream) {
    // Según la versión, cada trozo es incremental o el texto acumulado.
    full = chunk.startsWith(full) ? chunk : full + chunk
    onToken?.(full)
  }
  session.destroy?.()
  return full
}

async function leerSSE(res, extraer, onToken) {
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  let full = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lineas = buf.split('\n')
    buf = lineas.pop()
    for (const l of lineas) {
      const t = l.trim()
      if (!t.startsWith('data:')) continue
      const data = t.slice(5).trim()
      if (data === '[DONE]') continue
      try {
        const d = extraer(JSON.parse(data))
        if (d) {
          full += d
          onToken?.(full)
        }
      } catch {
        // Línea incompleta o de control: se ignora.
      }
    }
  }
  return full
}

async function motorOpenAI(base, modelo, clave, mensajes, { onToken, signal }) {
  const res = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(clave ? { Authorization: `Bearer ${clave}` } : {}) },
    body: JSON.stringify({ model: modelo, messages: mensajes, stream: true, temperature: 0.4 }),
    signal,
  })
  if (!res.ok) throw new Error(`El servicio respondió ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return leerSSE(res, (j) => j.choices?.[0]?.delta?.content, onToken)
}

async function motorAnthropic(cfg, mensajes, { onToken, signal }) {
  const system = mensajes.find((m) => m.role === 'system')?.content
  const res = await fetch(`${cfg.api.url.replace(/\/$/, '')}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.api.clave,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: cfg.api.modelo, max_tokens: 2048, system, messages: mensajes.filter((m) => m.role !== 'system'), stream: true }),
    signal,
  })
  if (!res.ok) throw new Error(`Anthropic respondió ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return leerSSE(res, (j) => (j.type === 'content_block_delta' ? j.delta?.text : ''), onToken)
}

const SISTEMA = 'Eres un asistente de un cuerpo técnico de fútbol sala. Respondes en español, concreto y práctico, en listas cortas. Usa solo los datos que te dan; si falta algo importante, dilo en vez de inventarlo.'

// Pregunta a la IA configurada. `onToken(textoAcumulado)` recibe la
// respuesta a medida que llega.
export async function preguntar(texto, opciones = {}) {
  const cfg = getIaConfig()
  const modeloDe = (m) => (m === 'navegador' ? cfg.modeloNavegador : m === 'local' ? cfg.local.modelo : m === 'api' ? cfg.api.modelo : extraDe(cfg, m)?.modelo || '')
  const cadena = cadenaParaTarea(cadenaConLimite(cadenaMotores(cfg), cfg, getUso()), cfg, opciones.tarea)
  if (!cadena.length && cadenaMotores(cfg).length) throw new Error(`Límite diario alcanzado en todas las IA externas configuradas. Sube el límite en Ajustes > Inteligencia artificial, o usa «Copiar».`)
  return conReserva(cadena, (motor) => ejecutarMotor({ ...cfg, motor }, texto, opciones), {
    signal: opciones.signal,
    registrar: (e) => guardarUso({ ...e, modelo: modeloDe(e.motor) }),
  })
}

// ---------- reserva y registro de uso ----------
// El motor elegido va primero; `cfg.reserva` (ids de motor, p. ej. ['local']) solo se usa si
// el usuario la ha marcado: así nada sale del dispositivo sin que lo haya decidido.
export const cadenaMotores = (cfg) => (!cfg.motor || cfg.motor === 'ninguno' ? [] : [...new Set([cfg.motor, ...(cfg.reserva || []), ...extrasActivos(cfg)])])

// Modelo por tarea: si el usuario asignó un motor a esa tarea (cfg.porTarea) y está en la cadena, va primero.
export function cadenaParaTarea(cadena, cfg, tarea) {
  const m = cfg.porTarea?.[tarea]
  return m && cadena.includes(m) ? [m, ...cadena.filter((x) => x !== m)] : cadena
}

// Límite diario (consultas desde las 00:00) solo para la API propia, que es la que tiene cuota externa. 0 = sin límite.
export function cadenaConLimite(cadena, cfg, reg, ahora = Date.now()) {
  const d = new Date(ahora); d.setHours(0, 0, 0, 0)
  const tope = (m) => Number(m === 'api' ? cfg.limiteApiDia : extraDe(cfg, m)?.limiteDia) || 0
  return cadena.filter((m) => !tope(m) || reg.filter((r) => r.motor === m && r.t >= d.getTime()).length < tope(m))
}

export async function conReserva(cadena, ejecutar, { signal, registrar = () => {} } = {}) {
  if (!cadena.length) throw new Error('No hay ninguna IA configurada. Actívala en Ajustes > Inteligencia artificial, o usa «Copiar».')
  let ultimo
  for (const motor of cadena) {
    const t0 = Date.now()
    try {
      const r = await ejecutar(motor)
      registrar({ motor, ok: true, ms: Date.now() - t0, chars: String(r ?? '').length })
      return r
    } catch (e) {
      registrar({ motor, ok: false, ms: Date.now() - t0, error: String(e?.message || e).slice(0, 160) })
      if (signal?.aborted) throw e
      ultimo = e
    }
  }
  throw ultimo
}

const KEY_USO = 'nexo:ia-uso'
export function getUso() {
  try { return JSON.parse(localStorage.getItem(KEY_USO)) || [] } catch { return [] }
}
function guardarUso(e) {
  try { localStorage.setItem(KEY_USO, JSON.stringify([...getUso(), { t: Date.now(), ...e }].slice(-100))) } catch { /* sin almacenamiento: no se registra */ }
}
export const borrarUso = () => { try { localStorage.removeItem(KEY_USO) } catch { /* nada */ } }

// Resumen por motor. `chars` son caracteres de respuesta, NO tokens: los tokens reales solo los da el proveedor.
export function resumenUso(reg, desde = 0) {
  const out = {}
  for (const r of reg.filter((x) => x.t >= desde)) {
    const o = (out[r.motor] ||= { n: 0, errores: 0, ms: 0, chars: 0, ultimoError: '' })
    o.n += 1; o.ms += r.ms || 0; o.chars += r.chars || 0
    if (!r.ok) { o.errores += 1; o.ultimoError = r.error || '' }
  }
  return Object.fromEntries(Object.entries(out).map(([m, o]) => [m, { ...o, msMedio: Math.round(o.ms / o.n) }]))
}

async function ejecutarMotor(cfg, texto, opciones) {
  // `memoria`: notas del entrenador (equipo, preferencias) que se añaden a cada consulta; solo existen si él las escribe.
  const memoria = String(cfg.memoria || '').trim().slice(0, 1500)
  const sistema = `${opciones.sistema || SISTEMA}${memoria ? `

Notas del entrenador (tenlas en cuenta):
${memoria}` : ''}`
  const mensajes = [{ role: 'system', content: sistema }, { role: 'user', content: texto }]
  if (cfg.motor === 'navegador') {
    try {
      return await motorNavegador(cfg, mensajes, opciones)
    } catch (e) {
      // Si la gráfica se "pierde" (pestaña en segundo plano, memoria
      // insuficiente, controlador), el motor queda inservible: se descarta
      // para que el siguiente intento lo vuelva a crear desde la caché.
      engine = null
      engineModel = null
      if (/disposed|Instance reference|device was lost|lost/i.test(String(e))) {
        throw new Error('La gráfica se ha desconectado mientras la IA trabajaba (suele pasar si la pestaña queda en segundo plano o falta memoria). Vuelve a intentarlo con la pestaña visible, o elige un modelo más pequeño.')
      }
      throw e
    }
  }
  const extra = extraDe(cfg, cfg.motor)
  if (extra) return extra.tipo === 'anthropic' ? motorAnthropic({ ...cfg, api: extra }, mensajes, opciones) : motorOpenAI(extra.url, extra.modelo, extra.clave, mensajes, opciones)
  if (cfg.motor === 'chrome') return motorChrome(cfg, mensajes, opciones)
  if (cfg.motor === 'local') return motorOpenAI(cfg.local.url, cfg.local.modelo, '', mensajes, opciones)
  if (cfg.motor === 'api') {
    if (!cfg.api.clave) throw new Error('Falta la clave de la API en Ajustes > Inteligencia artificial.')
    return cfg.api.tipo === 'anthropic' ? motorAnthropic(cfg, mensajes, opciones) : motorOpenAI(cfg.api.url, cfg.api.modelo, cfg.api.clave, mensajes, opciones)
  }
  throw new Error('No hay ninguna IA configurada. Actívala en Ajustes > Inteligencia artificial, o usa «Copiar».')
}

export function describirMotor(cfg = getIaConfig()) {
  if (cfg.motor === 'navegador') return `En este navegador · ${MODELOS_NAVEGADOR.find((m) => m.id === cfg.modeloNavegador)?.label || cfg.modeloNavegador}`
  if (cfg.motor === 'chrome') return 'IA integrada de Chrome'
  if (cfg.motor === 'local') return `En tu PC · ${cfg.local.label || cfg.local.url} ${cfg.local.modelo || ''}`
  if (cfg.motor === 'api') return `${PRESETS_API.find((p) => p.id === cfg.api.id)?.label || cfg.api.url} · ${cfg.api.modelo}`
  return 'Sin IA integrada'
}

// ---------- Ollama ----------
// Detecta Ollama en este ordenador y lista los modelos instalados, para
// elegirlos sin escribir nada. Base sin «/v1».
export async function detectarOllama(base = 'http://localhost:11434', { timeout = 2500 } = {}) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const [v, tags] = await Promise.all([
      fetch(`${base}/api/version`, { signal: ctrl.signal }).then((r) => r.json()).catch(() => ({})),
      fetch(`${base}/api/tags`, { signal: ctrl.signal }).then((r) => r.json()),
    ])
    const modelos = (tags.models || []).map((m) => ({ id: m.name, tam: m.details?.parameter_size || '', bytes: m.size || 0 }))
    return { ok: true, version: v.version || '', modelos }
  } catch (e) {
    return { ok: false, error: e.name === 'AbortError' ? 'No responde' : e.message }
  } finally {
    clearTimeout(t)
  }
}

export const baseOllama = (url = '') => url.replace(/\/v1\/?$/, '') || 'http://localhost:11434'
