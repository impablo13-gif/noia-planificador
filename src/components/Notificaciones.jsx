import { useEffect, useMemo, useState } from 'react'
import { Bell, BellRing } from 'lucide-react'
import { getPendientes, getAutomatizaciones, getOrganizacion, getAvisosOcultos } from '../db.js'
import { claveAviso } from '../pendientes.js'
import { calcularAvisos } from '../asistentesEngine.js'
import { buildSnapshot } from '../asistentesData.js'
import { construirNotificaciones, pendientesDeAvisar, enSilencio, NOTIF_DEFECTO } from '../notificaciones.js'
import { getUiPrefs, setUiPrefs } from '../uiPrefs.js'
import { toISODate } from '../dateUtils.js'

const AVISADAS = 'nexo:notif-avisadas'

export function prefsNotif() {
  return { ...NOTIF_DEFECTO, ...(getUiPrefs().notif || {}) }
}

export function calcularNotificaciones() {
  const hoy = toISODate(new Date())
  const ocultos = getAvisosOcultos()
  const pendientes = getPendientes()
  // Fuera los avisos ya descartados, aplazados o convertidos en tarea.
  const yaTareas = new Set(pendientes.map((t) => t.origenRef).filter(Boolean))
  const avisos = calcularAvisos(buildSnapshot(), getOrganizacion()).filter((a) => {
    const k = claveAviso(a)
    return !yaTareas.has(k) && !(ocultos[k] && ocultos[k] >= hoy)
  })
  return construirNotificaciones({
    pendientes,
    avisos,
    historialAuto: getAutomatizaciones().historial,
    prefs: prefsNotif(),
    hoy,
  })
}

// Lanza avisos del navegador (una vez por elemento) si el usuario los activó,
// hay permiso y no es horario de silencio.
export function avisarNavegador() {
  const prefs = prefsNotif()
  if (!prefs.navegador || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const hora = new Date().toTimeString().slice(0, 5)
  if (enSilencio(prefs, hora)) return
  let avisadas = []
  try {
    avisadas = JSON.parse(localStorage.getItem(AVISADAS) || '[]')
  } catch {
    avisadas = []
  }
  const nuevas = pendientesDeAvisar(calcularNotificaciones(), avisadas).slice(0, 3)
  nuevas.forEach((n) => {
    try {
      new Notification(n.titulo, { body: n.detalle || '', tag: n.clave })
    } catch {
      // Algunos navegadores solo permiten avisos desde un service worker.
    }
  })
  if (nuevas.length) {
    try {
      localStorage.setItem(AVISADAS, JSON.stringify([...avisadas, ...nuevas.map((n) => n.clave)].slice(-500)))
    } catch {
      // Sin almacenamiento: podría repetirse algún aviso.
    }
  }
}

export function CampanaNotificaciones({ onNavigate, version }) {
  const [abierta, setAbierta] = useState(false)
  // Se recalcula al abrir el panel y cuando la app avisa de cambios (version).
  const notifs = useMemo(() => calcularNotificaciones(), [version, abierta])
  const urgentes = notifs.filter((n) => n.nivel === 'alta').length

  useEffect(() => {
    if (!abierta) return undefined
    const cerrar = (e) => !e.target.closest('.notif') && setAbierta(false)
    document.addEventListener('mousedown', cerrar)
    return () => document.removeEventListener('mousedown', cerrar)
  }, [abierta])

  return (
    <div className="notif">
      <button type="button" className={`btn btn-secondary btn-sm btn-icon notif__btn${abierta ? ' is-active' : ''}`} onClick={() => setAbierta((a) => !a)} aria-label={`Notificaciones (${notifs.length})`} title="Notificaciones">
        {urgentes ? <BellRing size={15} /> : <Bell size={15} />}
        {notifs.length > 0 && <span className={`notif__badge${urgentes ? ' is-urgent' : ''}`}>{notifs.length > 9 ? '9+' : notifs.length}</span>}
      </button>
      {abierta && (
        <div className="notif__panel" role="dialog" aria-label="Notificaciones">
          <div className="row spread"><strong>Notificaciones</strong><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setAbierta(false); onNavigate('ajustes') }}>Configurar</button></div>
          {notifs.length === 0 && <p className="ops-empty">Todo al día.</p>}
          <ul>
            {notifs.slice(0, 12).map((n) => (
              <li key={n.clave}>
                <button type="button" className={`notif__item notif__item--${n.nivel}`} onClick={() => { setAbierta(false); onNavigate(n.seccion) }}>
                  <strong>{n.titulo}</strong>
                  {n.detalle && <span>{n.detalle}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function NotificacionesAjustes() {
  const [p, setP] = useState(prefsNotif)
  const [permiso, setPermiso] = useState(typeof Notification === 'undefined' ? 'no-soportado' : Notification.permission)
  const set = (patch) => {
    const next = { ...p, ...patch }
    setP(next)
    setUiPrefs({ notif: next })
  }
  async function activarNavegador(on) {
    if (on && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const r = await Notification.requestPermission()
      setPermiso(r)
      if (r !== 'granted') return
    }
    set({ navegador: on })
  }
  return (
    <section className="card">
      <h3 className="card-title"><Bell size={16} style={{ verticalAlign: -3 }} /> Notificaciones <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>· solo en este dispositivo</span></h3>
      <div className="apariencia-grid">
        <label className="range-label"><input type="checkbox" checked={p.tareas} onChange={(e) => set({ tareas: e.target.checked })} /> Tareas vencidas y de hoy</label>
        <label className="range-label"><input type="checkbox" checked={p.automatizaciones} onChange={(e) => set({ automatizaciones: e.target.checked })} /> Tareas creadas por automatizaciones</label>
        <div className="field">
          <label className="field__label">Avisos del cuerpo técnico virtual</label>
          <div className="segmented">
            {[['todos', 'Todos'], ['alta', 'Solo urgentes'], ['ninguno', 'Ninguno']].map(([v, l]) => <button key={v} type="button" className={p.asistentes === v ? 'is-active' : ''} onClick={() => set({ asistentes: v })}>{l}</button>)}
          </div>
        </div>
        <div className="field">
          <label className="field__label">Silencio</label>
          <span className="row" style={{ gap: 6 }}>de <input type="time" value={p.silencioDesde} onChange={(e) => set({ silencioDesde: e.target.value })} style={{ width: 'auto' }} /> a <input type="time" value={p.silencioHasta} onChange={(e) => set({ silencioHasta: e.target.value })} style={{ width: 'auto' }} /></span>
        </div>
      </div>
      <label className="range-label" style={{ marginTop: 10 }}>
        <input type="checkbox" checked={p.navegador} disabled={permiso === 'no-soportado' || permiso === 'denied'} onChange={(e) => activarNavegador(e.target.checked)} />
        Avisos del sistema (con la app abierta, fuera del horario de silencio)
      </label>
      {permiso === 'denied' && <p className="section-hint">El navegador tiene bloqueados los avisos para esta web; se desbloquean en el candado de la barra de direcciones.</p>}
      {permiso === 'no-soportado' && <p className="section-hint">Este navegador no admite avisos del sistema.</p>}
    </section>
  )
}
