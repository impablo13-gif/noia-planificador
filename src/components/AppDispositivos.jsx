import { useEffect, useState } from 'react'
import { Smartphone, Download, BellRing, CalendarPlus, RefreshCw } from 'lucide-react'
import { getMatches, getOpponents, getPendientes, getOrganizacion, updateOrganizacion } from '../db.js'
import { getEventsInRange } from '../eventsEngine.js'
import { addDays, toISODate } from '../dateUtils.js'
import { calcularAvisos, avisosIcs, TIPOS_AVISO } from '../avisosProgramados.js'
import { puedeInstalar, instalar, esInstalada, esIOS, alCambiarInstalable } from '../appInstalable.js'

function datosAvisos() {
  const hoy = toISODate(new Date())
  const opp = getOpponents()
  const ini = new Date()
  ini.setHours(0, 0, 0, 0)
  const ev = getEventsInRange(ini, addDays(ini, 14))
  return {
    hoy,
    partidos: getMatches().map((m) => ({ id: m.id, date: m.date, rival: opp.find((o) => o.id === m.opponentId)?.name || 'el rival', convocado: (m.convocatoria?.jugadores || []).length > 0 })),
    entrenos: Object.entries(ev).filter(([, d]) => d.trainings.some((t) => !t.cancelled)).map(([f]) => f),
    pendientes: getPendientes().filter((t) => t.estado !== 'hecha'),
  }
}

// Envía los avisos al service worker y, si se puede, activa la revisión
// periódica en segundo plano (Chrome/Android con la app instalada).
export async function programarAvisosApp() {
  const conf = getOrganizacion().avisosMovil || {}
  if (!conf.notificaciones || !('serviceWorker' in navigator)) return false
  const avisos = calcularAvisos(datosAvisos(), conf.tipos || {})
  const reg = await navigator.serviceWorker.ready.catch(() => null)
  if (!reg) return false
  reg.active?.postMessage({ tipo: 'avisos', avisos })
  try { await reg.periodicSync?.register('nexo-avisos', { minInterval: 60 * 60 * 1000 }) } catch { /* no disponible */ }
  return true
}

export default function AppDispositivos() {
  const [instalable, setInstalable] = useState(puedeInstalar())
  const [conf, setConf] = useState(() => getOrganizacion().avisosMovil || { tipos: {}, notificaciones: false })
  const [msg, setMsg] = useState('')
  useEffect(() => alCambiarInstalable(setInstalable), [])
  const guardar = (c) => { setConf(c); updateOrganizacion({ avisosMovil: c }) }
  const tipo = (id) => ({ activo: true, hora: TIPOS_AVISO.find((t) => t.id === id).hora, ...(conf.tipos?.[id] || {}) })
  const setTipo = (id, patch) => guardar({ ...conf, tipos: { ...(conf.tipos || {}), [id]: { ...tipo(id), ...patch } } })
  const avisos = calcularAvisos(datosAvisos(), conf.tipos || {})

  function descargarIcs() {
    const url = URL.createObjectURL(new Blob([avisosIcs(avisos)], { type: 'text/calendar;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'nexo-avisos.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg(`${avisos.length} avisos de los próximos 14 días. Ábrelo en el móvil (o envíatelo) y añádelo a tu calendario: te avisará a su hora aunque Nexo esté cerrado. Vuelve a descargarlo cuando cambie el calendario.`)
  }
  async function activarNotificaciones() {
    if (!('Notification' in window)) { setMsg('Este navegador no permite notificaciones.'); return }
    const p = await Notification.requestPermission()
    if (p !== 'granted') { setMsg('Sin permiso para notificaciones.'); return }
    guardar({ ...conf, notificaciones: true })
    const ok = await programarAvisosApp()
    setMsg(ok ? 'Avisos de la app activados. Con la app instalada en Android/Chrome se revisan en segundo plano (el navegador decide la frecuencia); para la hora exacta, usa también el calendario.' : 'Activado; se programarán al usar la app instalada.')
  }

  return (
    <section className="card">
      <h3 className="card-title"><Smartphone size={16} style={{ verticalAlign: -3 }} /> App y avisos en el móvil</h3>
      <div className="grid cols-2">
        <div>
          <h4 className="group-title" style={{ marginTop: 0 }}>Instalar Nexo como app</h4>
          {esInstalada() ? <p className="pos" style={{ fontSize: 13 }}>Nexo ya está instalada en este dispositivo.</p>
            : instalable ? <button type="button" className="btn btn-primary btn-sm" onClick={async () => setMsg((await instalar()) ? 'Instalada.' : 'Instalación cancelada.')}><Download size={14} /> Instalar Nexo</button>
              : esIOS() ? <p className="muted" style={{ fontSize: 13 }}>En iPhone/iPad: botón Compartir → «Añadir a pantalla de inicio».</p>
                : <p className="muted" style={{ fontSize: 13 }}>En Chrome/Edge: icono de instalar en la barra de direcciones (o menú ⋮ → Instalar Nexo). En Android: menú ⋮ → «Añadir a pantalla de inicio». Funciona sin conexión una vez instalada.</p>}
          <h4 className="group-title">Mismos datos en varios dispositivos</h4>
          <p className="muted" style={{ fontSize: 13 }}>Sin servidor y sin coste: activa la copia diaria en tu carpeta de Google Drive (barra lateral) y, en la tablet o el móvil, usa «Sincronizar con otra copia (fusionar)» eligiendo ese archivo desde Drive. Se juntan los cambios de ambos sin borrar nada. Al revés igual: descarga una copia en la tablet y fusiónala en el ordenador.</p>
        </div>
        <div>
          <h4 className="group-title" style={{ marginTop: 0 }}>Avisos a hora fija</h4>
          {TIPOS_AVISO.map((t) => (
            <label key={t.id} className="ib-check" style={{ justifyContent: 'space-between' }}>
              <span><input type="checkbox" checked={tipo(t.id).activo} onChange={(e) => setTipo(t.id, { activo: e.target.checked })} /> {t.label}</span>
              <input type="time" value={tipo(t.id).hora} onChange={(e) => setTipo(t.id, { hora: e.target.value })} style={{ width: 'auto' }} aria-label={`Hora: ${t.label}`} />
            </label>
          ))}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={descargarIcs}><CalendarPlus size={14} /> Avisos al calendario del móvil (.ics)</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={activarNotificaciones}><BellRing size={14} /> {conf.notificaciones ? 'Avisos de la app activos' : 'Activar avisos de la app'}</button>
            {conf.notificaciones && <button type="button" className="btn btn-ghost btn-sm btn-icon" title="Actualizar avisos programados" onClick={async () => setMsg((await programarAvisosApp()) ? 'Avisos actualizados.' : 'No se pudieron programar.')}><RefreshCw size={13} /></button>}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>Próximos: {avisos.slice(0, 3).map((a) => `${a.fecha.slice(5)} ${a.hora} ${a.titulo}`).join(' · ') || 'ninguno'}</p>
        </div>
      </div>
      {msg && <p className="aviso" style={{ marginTop: 8 }}>{msg}</p>}
    </section>
  )
}
