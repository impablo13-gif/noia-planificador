// Conexión con el sistema RPE/Wellness en Supabase (rpe-noia). Los jugadores
// responden desde su móvil; Nexo lee esas respuestas y las escribe en el
// MISMO registro de bienestar que ya usa (`${playerId}__${fecha}`), así que
// ficha de jugador, semáforo de carga y paneles funcionan sin cambios.
//
// Solo fetch: la clave "publishable" es pública por diseño (la seguridad la
// da RLS en el servidor), y el entrenador entra con su usuario del RPE.
// El token vive en su propia clave (no en `noia-plan:*`) para que no entre en
// copias de seguridad ni en la sincronización de la nube.

import { getPlayers, getBienestar, upsertBienestar, getBienestarAliases, setBienestarAlias, getAsistenciaForDate, setAsistenciaForDate } from './db.js'
import { matchPlayer, foldName } from './bienestarSync.js'
import { nearestSessionDate } from './bienestarStats.js'

const K_CFG = 'nexo-rpe:config'
const K_SES = 'nexo-rpe:sesion'
const K_ULT = 'nexo-rpe:ultimaSync'

// Valores del proyecto del club (públicos). La edición comercial los deja
// vacíos y cada club pone los suyos en la tarjeta.
const DEFECTO = import.meta.env.NEXO_PUBLICO
  ? { url: '', key: '' }
  : { url: 'https://ybiwocrhsnddjyquvksl.supabase.co', key: import.meta.env.VITE_RPE_KEY || '' }

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v))

export const getRpeConfig = () => ({ ...DEFECTO, ...read(K_CFG, {}) })
export const setRpeConfig = (c) => write(K_CFG, { url: c.url.trim().replace(/\/$/, ''), key: c.key.trim() })
export const rpeConectado = () => !!read(K_SES, null)?.refresh_token
export const rpeUltimaSync = () => read(K_ULT, null)
export const rpeUsuario = () => read(K_SES, null)?.email || ''
export const rpeDesconectar = () => { localStorage.removeItem(K_SES); localStorage.removeItem(K_ULT) }

async function auth(grant, body) {
  const { url, key } = getRpeConfig()
  if (!url || !key) throw new Error('Falta la URL o la clave del proyecto RPE.')
  const r = await fetch(`${url}/auth/v1/token?grant_type=${grant}`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error_description || j.msg || 'No se pudo iniciar sesión.')
  const ses = { access_token: j.access_token, refresh_token: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000, email: j.user?.email || rpeUsuario() }
  write(K_SES, ses)
  return ses
}

export const rpeEntrar = (email, password) => auth('password', { email, password })

async function token() {
  const s = read(K_SES, null)
  if (!s) throw new Error('No conectado.')
  if (Date.now() < s.exp) return s.access_token
  return (await auth('refresh_token', { refresh_token: s.refresh_token })).access_token
}

async function get(path) {
  const { url, key } = getRpeConfig()
  const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${await token()}` } })
  if (!r.ok) throw new Error(`Error ${r.status} leyendo ${path.split('?')[0]}`)
  return r.json()
}

// PostgREST corta en 1000 filas: pagina hasta agotar.
async function getAll(path) {
  const out = []
  for (let from = 0; ; from += 1000) {
    const page = await get(`${path}&limit=1000&offset=${from}`)
    out.push(...page)
    if (page.length < 1000) return out
  }
}

const madrid = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })
const zonas = (d) => (Array.isArray(d) ? d : []).map((z) => `${z.zone.replace(/_/g, ' ')} ${z.intensity}/10`).join(', ')
const unir = (...t) => t.filter(Boolean).join(' · ')

// Asigna jugador de Nexo por nombre (alias → exacto → parecido) y recuerda el alias.
function resolver(players, aliases, nombre, sinEmparejar) {
  const p = matchPlayer(players, nombre, aliases)
  if (!p) { sinEmparejar.add(nombre); return null }
  const k = foldName(nombre)
  if (aliases[k] !== p.id) { aliases[k] = p.id; setBienestarAlias(k, p.id) }
  return p
}

let enCurso = null
// Descarga lo nuevo (o actualizado) y lo fusiona con el registro de Nexo.
// Idempotente: repetirla no duplica nada (clave jugador+fecha, campos propios).
export function sincronizarRpe({ completa = false } = {}) {
  if (enCurso) return enCurso
  enCurso = (async () => {
    const desde = completa || !rpeUltimaSync()
      ? new Date(Date.now() - 120 * 864e5).toISOString()
      : new Date(new Date(rpeUltimaSync()).getTime() - 2 * 864e5).toISOString()
    const [jug, rpes, wells] = await Promise.all([
      get('players?select=id,full_name&limit=1000'),
      getAll(`v_load?select=player_id,player_name,starts_at,rpe,duration_min,mental_load,discomfort,observations&updated_at=gte.${desde}&order=updated_at`),
      getAll(`wellness_responses?select=player_id,day,sleep_quality,energy,soreness,stress,mood,general_condition,sleep_hours,mental_freshness,motivation,feeling_ill,observations,discomfort&updated_at=gte.${desde}&order=updated_at`),
    ])
    const nombre = new Map(jug.map((j) => [j.id, j.full_name]))
    const players = getPlayers()
    const aliases = getBienestarAliases()
    const porId = new Map(getBienestar().map((e) => [e.id, e]))
    const cambios = new Map()
    const sinEmparejar = new Set()

    const aplicar = (idRemoto, fecha, patch) => {
      const p = resolver(players, aliases, nombre.get(idRemoto) || '', sinEmparejar)
      if (!p || !fecha) return null
      const id = `${p.id}__${fecha}`
      const m = { ...(cambios.get(id) || porId.get(id) || { id, playerId: p.id, fecha }), ...patch }
      m.observacion = unir(m.obsWellness, m.obsRpe)
      m.dolorZona = unir(m.zonasWellness, m.zonasRpe)
      cambios.set(id, m)
      return { pid: p.id, fecha }
    }
    const presentes = new Map()

    for (const r of rpes) {
      // La fecha de la sesión es exacta (no hay que adivinar como con Forms);
      // el calendario solo la reubica si ese día no tuviera nada.
      const f = madrid(r.starts_at)
      const a = aplicar(r.player_id, nearestSessionDate(f) || f, {
        rpe: r.rpe, minutos: r.duration_min, cargaUA: r.rpe * r.duration_min, cargaMental: r.mental_load,
        obsRpe: r.observations || '', zonasRpe: zonas(r.discomfort), molestiasRpe: r.discomfort, origen: 'rpe-nube',
      })
      if (a) presentes.set(a.fecha, (presentes.get(a.fecha) || new Set()).add(a.pid))
    }
    for (const w of wells) {
      aplicar(w.player_id, w.day, {
        sueno: w.sleep_quality, energia: w.energy, dolorMuscular: w.soreness, estres: w.stress, animo: w.mood,
        ...(w.general_condition != null && { condicionGeneral: w.general_condition }),
        horasSueno: w.sleep_hours, frescuraMental: w.mental_freshness, motivacion: w.motivation, enfermo: w.feeling_ill,
        obsWellness: w.observations || '', zonasWellness: zonas(w.discomfort), molestiasWellness: w.discomfort, origen: 'rpe-nube',
      })
    }

    // Asistencia: quien responde el RPE de una sesión estuvo en ella. Solo se
    // añade a quien no tiene ya estado ese día (lo marcado a mano manda).
    for (const [fecha, ids] of presentes) {
      const estados = { ...(getAsistenciaForDate(fecha)?.estados || {}) }
      let nuevo = false
      for (const id of ids) if (!estados[id]) { estados[id] = 'presente'; nuevo = true }
      if (nuevo) setAsistenciaForDate(fecha, estados)
    }

    const { added, updated } = upsertBienestar([...cambios.values()])
    write(K_ULT, new Date().toISOString())
    window.dispatchEvent(new Event('nexo-bienestar-actualizado'))
    return { added, updated, rpe: rpes.length, wellness: wells.length, sinEmparejar: [...sinEmparejar].filter(Boolean) }
  })().finally(() => { enCurso = null })
  return enCurso
}

// Automático: al abrir Nexo, cada 5 min y al volver a la pestaña. Silencioso
// si no hay conexión o no se ha iniciado sesión.
export function iniciarAutoSyncRpe() {
  const t = () => { if (rpeConectado() && navigator.onLine) sincronizarRpe().catch(() => {}) }
  t()
  setInterval(t, 5 * 60 * 1000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) t() })
}
