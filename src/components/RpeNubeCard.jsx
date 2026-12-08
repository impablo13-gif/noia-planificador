import { useEffect, useState } from 'react'
import { RefreshCw, Link2, LogOut } from 'lucide-react'
import { getRpeConfig, setRpeConfig, rpeConectado, rpeEntrar, rpeDesconectar, rpeUsuario, rpeUltimaSync, sincronizarRpe } from '../rpeNube.js'
import { resolveUnmatchedName } from '../bienestarSync.js'
import { getPlayers } from '../db.js'

// Tarjeta de conexión con el RPE/Wellness en línea (jugadores responden en su
// móvil → llega solo a este registro). Conectar una vez; después es automático.
export default function RpeNubeCard() {
  const [, tick] = useState(0)
  const [cfg, setCfg] = useState(getRpeConfig)
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [sinEmp, setSinEmp] = useState([])
  const conectado = rpeConectado()
  const refresh = () => tick((n) => n + 1)

  useEffect(() => {
    window.addEventListener('nexo-bienestar-actualizado', refresh)
    return () => window.removeEventListener('nexo-bienestar-actualizado', refresh)
  }, [])

  const run = async (fn) => {
    setBusy(true); setMsg(null)
    try { await fn() } catch (e) { setMsg({ error: true, text: e.message }) } finally { setBusy(false); refresh() }
  }
  const sync = (completa) => run(async () => {
    const r = await sincronizarRpe({ completa })
    setSinEmp(r.sinEmparejar)
    setMsg({ text: `${r.rpe} RPE y ${r.wellness} wellness leídos · ${r.added} nuevos, ${r.updated} actualizados.` })
  })
  const entrar = () => run(async () => {
    setRpeConfig(cfg)
    await rpeEntrar(email.trim(), pass); setPass('')
    await sync(true)
  })

  const ult = rpeUltimaSync()
  const players = getPlayers()

  return (
    <div className="card" style={{ padding: 14 }}>
      <div className="row spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <Link2 size={16} />
          <strong>RPE y wellness en línea</strong>
          <span className="muted" style={{ fontSize: 12 }}>
            {conectado ? `Conectado (${rpeUsuario()}) · se actualiza solo cada 5 min${ult ? ` · última: ${new Date(ult).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}` : ''}` : 'Sin conectar'}
          </span>
        </div>
        {conectado && (
          <div className="row" style={{ gap: 6 }}>
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => sync(false)}><RefreshCw size={14} /> Sincronizar</button>
            <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={() => sync(true)}>Releer 120 días</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => { rpeDesconectar(); refresh() }}><LogOut size={14} /> Salir</button>
          </div>
        )}
      </div>

      {!conectado && (
        <form className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); entrar() }}>
          {!cfg.key && <input className="input" placeholder="URL del proyecto" value={cfg.url} onChange={(e) => setCfg({ ...cfg, url: e.target.value })} />}
          {!cfg.key && <input className="input" placeholder="Clave publishable" value={cfg.key} onChange={(e) => setCfg({ ...cfg, key: e.target.value })} />}
          <input className="input" type="email" autoComplete="username" placeholder="Email del RPE" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="input" type="password" autoComplete="current-password" placeholder="Contraseña" value={pass} onChange={(e) => setPass(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !email || !pass}>Conectar</button>
        </form>
      )}

      {msg && <div style={{ marginTop: 8, fontSize: 13, color: msg.error ? 'var(--danger-600)' : 'var(--success-600)' }}>{msg.text}</div>}

      {sinEmp.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 13 }}>
          <div>Sin emparejar con la plantilla de Nexo (se resuelve una vez y se recuerda):</div>
          {sinEmp.map((n) => (
            <div key={n} className="row" style={{ gap: 8, marginTop: 4 }}>
              <span>{n} →</span>
              <select className="input" defaultValue="" onChange={(e) => { if (e.target.value) { resolveUnmatchedName(n, e.target.value); sync(true) } }}>
                <option value="">elegir jugador…</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
