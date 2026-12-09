import { tieneFuncion } from '../ediciones.js'
import { useEffect, useState } from 'react'
import { Wrench, Telescope, Timer, Presentation, Wand2, Sparkles, AlarmClock, ExternalLink, Pencil, Plus, Trash2, Link2, Check, X } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { updateOrganizacion, uid, getAnalisisAtalaya, addAnalisisAtalaya, removeAnalisisAtalaya, getPlayers } from '../db.js'
import { esAnalisisAtalaya, resumirAnalisis } from '../atalayaImport.js'

// Herramientas externas verificadas en el equipo de trabajo (no inventadas):
//  - Atalaya V2: app local en Documents\atalaya-v2. Su lanzador
//    "Iniciar Atalaya.vbs" la sirve en http://localhost:5186/. No está
//    publicada en internet, así que solo abre en el ordenador que la tiene.
//  - Quinteto: PWA publicada en GitHub Pages (comprobado con la API de Pages).
// Las direcciones se pueden cambiar desde la propia tarjeta y se guardan en
// la ficha de la organización (entran en la copia de seguridad).
const EXTERNAS = [
  {
    id: 'atalaya',
    nombre: 'Atalaya V2.0',
    icon: Telescope,
    color: '#0f766e',
    descripcion: 'Análisis de vídeo post-partido: etiquetado con paneles, telestración, listas de jugadas y exportación de clips.',
    defaultUrl: 'http://localhost:5186/',
    nota: 'App local. Si no abre, arráncala con «Iniciar Atalaya.vbs» en Documentos\\atalaya-v2.',
    integracion: 'Integración real: importa aquí la copia de un análisis («longonoia-proyecto») y sus jugadas por jugador aparecen en la ficha de cada uno. El vídeo sigue en Atalaya.',
    local: true,
  },
  {
    id: 'quinteto',
    nombre: 'Quinteto',
    icon: Timer,
    color: '#b45309',
    descripcion: 'Minutos, goles y estadísticas en directo durante el partido. Funciona sin conexión en tablet.',
    defaultUrl: 'https://impablo13-gif.github.io/quinteto/',
    nota: 'App publicada. Se puede instalar en la tablet desde el navegador.',
    integracion: 'Integración real: sus exportaciones (copia o partido en JSON) se importan en Estadísticas y actualizan plantilla, calendario y asistencia.',
  },
]

const INTERNAS = [
  { id: 'pizarra', nombre: 'Pizarra táctica', icon: Presentation, descripcion: 'Acciones por fases en 2D y en perspectiva 3D, con reproducción, biblioteca y exportación.' },
  { id: 'generador', nombre: 'Generador de tareas', icon: Wand2, descripcion: 'Prepara un prompt para una IA, apoyado en tu biblioteca de tareas del disco duro.' },
  { id: 'cronometro', nombre: 'Cronómetro de tareas', icon: AlarmClock, descripcion: 'Series, trabajo y pausa con aviso sonoro para cantar los tiempos en pista.' },
  { id: 'asistente', nombre: 'Asistente', icon: Sparkles, descripcion: 'Resumen de los datos del equipo listo para pedir recomendaciones a una IA.' },
]

function useLocalStatus(url, enabled) {
  const [status, setStatus] = useState('checking')
  useEffect(() => {
    if (!enabled) return undefined
    let cancelled = false
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 2500)
    // no-cors: la respuesta es opaca, pero si el servidor no está en marcha
    // la petición falla -- suficiente para saber si se puede abrir ya.
    fetch(url, { mode: 'no-cors', signal: ctrl.signal })
      .then(() => !cancelled && setStatus('up'))
      .catch(() => !cancelled && setStatus('down'))
      .finally(() => clearTimeout(timer))
    return () => {
      cancelled = true
      ctrl.abort()
    }
  }, [url, enabled])
  return enabled ? status : null
}

function UrlEditor({ value, onSave, onCancel }) {
  const [v, setV] = useState(value)
  const valid = /^https?:\/\/\S+$/i.test(v.trim())
  return (
    <div className="tool-card__edit">
      <input type="url" value={v} onChange={(e) => setV(e.target.value)} placeholder="https://…" aria-label="Dirección de la herramienta" autoFocus />
      <button type="button" className="btn btn-primary btn-sm btn-icon" disabled={!valid} onClick={() => onSave(v.trim())} aria-label="Guardar dirección"><Check size={14} /></button>
      <button type="button" className="btn btn-secondary btn-sm btn-icon" onClick={onCancel} aria-label="Cancelar"><X size={14} /></button>
    </div>
  )
}

// Importar el resumen de un análisis de Atalaya (copia «longonoia-proyecto»).
function ImportarAtalaya() {
  const [lista, setLista] = useState(getAnalisisAtalaya)
  const [msg, setMsg] = useState('')
  async function importar(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const json = JSON.parse(await file.text())
      if (!esAnalisisAtalaya(json)) throw new Error('No es una copia de un análisis de Atalaya (en Atalaya: «Copias» → «Descargar copia (.json)»).')
      const r = resumirAnalisis(json, getPlayers())
      setLista(addAnalisisAtalaya(r))
      setMsg(`«${r.nombre}»: ${r.jugadas} jugadas, ${Object.keys(r.porJugador).length} jugadores emparejados${r.sinEmparejar.length ? `; sin emparejar: ${r.sinEmparejar.join(', ')}` : ''}.`)
    } catch (err) {
      setMsg(err.message || String(err))
    }
  }
  return (
    <div className="atalaya-import">
      <label className="btn btn-secondary btn-sm">
        Importar análisis (.json)
        <input type="file" accept="application/json,.json" onChange={importar} style={{ display: 'none' }} />
      </label>
      {msg && <p className="section-hint" style={{ margin: 0 }}>{msg}</p>}
      {lista.length > 0 && (
        <ul className="pf-list">
          {lista.slice(0, 4).map((a) => (
            <li key={a.id} className="row spread">
              <span>{a.nombre} <span className="muted">· {a.jugadas} jugadas</span></span>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${a.nombre}`} onClick={() => window.confirm(`¿Quitar el resumen de «${a.nombre}»? El análisis sigue intacto en Atalaya.`) && setLista(removeAnalisisAtalaya(a.id))}><Trash2 size={12} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ExternalCard({ tool, url, onSaveUrl }) {
  const [editing, setEditing] = useState(false)
  const status = useLocalStatus(url, !!tool.local)
  const Icon = tool.icon
  return (
    <article className="tool-card">
      <div className="tool-card__icon" style={{ background: tool.color }}><Icon size={24} color="#fff" /></div>
      <div className="tool-card__body">
        <div className="row spread">
          <h3 className="tool-card__name">{tool.nombre}</h3>
          {status && (
            <span className={`tool-status tool-status--${status}`}>
              {status === 'checking' ? 'Comprobando…' : status === 'up' ? 'En marcha' : 'No responde'}
            </span>
          )}
        </div>
        <p className="tool-card__desc">{tool.descripcion}</p>
        <p className="tool-card__integration"><Link2 size={12} /> {tool.integracion}</p>
        <p className="tool-card__note">{tool.nota}</p>
        {tool.id === 'atalaya' && (tieneFuncion('atalaya') ? <ImportarAtalaya /> : <p className="muted" style={{ fontSize: 12.5 }}>La integración con Atalaya está en las ediciones Completo y Pack completo.</p>)}
        {editing ? (
          <UrlEditor value={url} onCancel={() => setEditing(false)} onSave={(v) => { onSaveUrl(v); setEditing(false) }} />
        ) : (
          <div className="row" style={{ gap: 8 }}>
            <a className="btn btn-primary btn-sm" href={url} target="_blank" rel="noopener noreferrer">
              Abrir <ExternalLink size={13} />
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}><Pencil size={13} /> Dirección</button>
            <span className="tool-card__url" title={url}>{url.replace(/^https?:\/\//, '')}</span>
          </div>
        )}
      </div>
    </article>
  )
}

export default function HerramientasView({ org, onNavigate, onOrgChange }) {
  const [herr, setHerr] = useState(org.herramientas || {})
  const [nuevo, setNuevo] = useState(null)
  const extras = herr.extras || []

  function persist(next) {
    setHerr(next)
    const updated = updateOrganizacion({ herramientas: next })
    onOrgChange?.(updated)
  }

  function saveNuevo() {
    if (!nuevo.nombre.trim() || !/^https?:\/\/\S+$/i.test(nuevo.url.trim())) return
    persist({ ...herr, extras: [...extras, { id: uid(), nombre: nuevo.nombre.trim(), url: nuevo.url.trim(), descripcion: nuevo.descripcion.trim() }] })
    setNuevo(null)
  }

  return (
    <div>
      <PageHeader icon={Wrench} title="Herramientas" hint="Las aplicaciones del ecosistema y las utilidades integradas, en un solo sitio." />

      <h3 className="group-title">Del ecosistema</h3>
      <div className="tool-grid">
        {EXTERNAS.map((t) => (
          <ExternalCard key={t.id} tool={t} url={herr[t.id]?.url || t.defaultUrl} onSaveUrl={(url) => persist({ ...herr, [t.id]: { url } })} />
        ))}
      </div>

      <h3 className="group-title">Integradas en esta app</h3>
      <div className="tool-grid tool-grid--compact">
        {INTERNAS.map(({ id, nombre, icon: Icon, descripcion }) => (
          <button key={id} type="button" className="tool-card tool-card--internal" onClick={() => onNavigate(id)}>
            <div className="tool-card__icon tool-card__icon--soft"><Icon size={22} /></div>
            <div className="tool-card__body">
              <h3 className="tool-card__name">{nombre}</h3>
              <p className="tool-card__desc">{descripcion}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="row spread" style={{ marginTop: 28 }}>
        <h3 className="group-title" style={{ margin: 0 }}>Tus enlaces</h3>
        {!nuevo && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNuevo({ nombre: '', url: '', descripcion: '' })}>
            <Plus size={14} /> Añadir herramienta
          </button>
        )}
      </div>
      {nuevo && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="grid cols-2">
            <div className="field"><label className="field__label">Nombre</label><input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ej. Federación — actas" /></div>
            <div className="field"><label className="field__label">Dirección</label><input type="url" value={nuevo.url} onChange={(e) => setNuevo({ ...nuevo, url: e.target.value })} placeholder="https://…" /></div>
          </div>
          <div className="field"><label className="field__label">Para qué sirve <span className="field__optional">(opcional)</span></label><input value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} /></div>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNuevo(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={saveNuevo} disabled={!nuevo.nombre.trim() || !/^https?:\/\/\S+$/i.test(nuevo.url.trim())}>Guardar</button>
          </div>
        </div>
      )}
      {extras.length === 0 && !nuevo && <p className="section-hint" style={{ marginTop: 8 }}>Añade aquí cualquier web que uses a diario (federación, vídeo, scouting…).</p>}
      <div className="tool-grid tool-grid--compact" style={{ marginTop: 12 }}>
        {extras.map((t) => (
          <article key={t.id} className="tool-card">
            <div className="tool-card__icon tool-card__icon--soft"><Link2 size={20} /></div>
            <div className="tool-card__body">
              <h3 className="tool-card__name">{t.nombre}</h3>
              {t.descripcion && <p className="tool-card__desc">{t.descripcion}</p>}
              <div className="row" style={{ gap: 8 }}>
                <a className="btn btn-primary btn-sm" href={t.url} target="_blank" rel="noopener noreferrer">Abrir <ExternalLink size={13} /></a>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon"
                  aria-label={`Quitar ${t.nombre}`}
                  onClick={() => window.confirm(`¿Quitar «${t.nombre}» de tus herramientas?`) && persist({ ...herr, extras: extras.filter((x) => x.id !== t.id) })}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
