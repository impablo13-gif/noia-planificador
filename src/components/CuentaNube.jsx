import { useEffect, useState } from 'react'
import { Cloud, CloudOff, RefreshCw, LogOut, Check, AlertTriangle } from 'lucide-react'
import { BRAND } from '../brand.js'
import { entrar, crearCuenta, recuperarContrasena, salir, alCambiarEstado, sincronizarAhora } from '../nube.js'

// Pantalla de acceso con cuenta (opcional). Con cuenta, los datos se
// sincronizan entre todos tus dispositivos y la sesión queda iniciada en
// cada uno hasta que la cierres.
export function AccesoNube({ onSinCuenta }) {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [cargando, setCargando] = useState(false)
  async function enviar(e) {
    e.preventDefault()
    setError('')
    setCargando(true)
    try {
      if (modo === 'entrar') await entrar(email, pass)
      else await crearCuenta(email, pass)
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }
  return (
    <div className="acceso">
      <form className="acceso__caja" onSubmit={enviar}>
        <div className="acceso__marca"><span className="acceso__logo">N</span><div><strong>{BRAND.name}</strong><span className="muted">Centro de operaciones del cuerpo técnico</span></div></div>
        <h2>{modo === 'entrar' ? 'Entra en tu cuenta' : 'Crea tu cuenta'}</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Con cuenta tienes los mismos datos en el ordenador, la tablet y el móvil. La sesión se queda iniciada en cada dispositivo.</p>
        <div className="field"><label className="field__label">Correo</label><input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="field"><label className="field__label">Contraseña</label><input type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={pass} onChange={(e) => setPass(e.target.value)} required minLength={6} /></div>
        {error && <p className="low-text" style={{ fontSize: 13 }}>{error}</p>}
        {info && <p className="pos" style={{ fontSize: 13 }}>{info}</p>}
        <button type="submit" className="btn btn-primary" disabled={cargando}>{cargando ? 'Un momento…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
        <div className="row spread" style={{ marginTop: 10, flexWrap: 'wrap', gap: 6 }}>
          {!import.meta.env.NEXO_CON_NUBE && <button type="button" className="link-btn" onClick={() => { setModo(modo === 'entrar' ? 'crear' : 'entrar'); setError('') }}>{modo === 'entrar' ? 'No tengo cuenta: crearla' : 'Ya tengo cuenta: entrar'}</button>}
          {modo === 'entrar' && <button type="button" className="link-btn" onClick={async () => { if (!email) { setError('Escribe tu correo y pulsa de nuevo.'); return } try { await recuperarContrasena(email); setInfo('Te hemos enviado un correo para cambiar la contraseña.') } catch (err) { setError(err.message) } }}>He olvidado la contraseña</button>}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={onSinCuenta}>Seguir sin cuenta (solo este dispositivo)</button>
      </form>
    </div>
  )
}

const FASES = {
  sincronizando: { icon: RefreshCw, texto: 'Sincronizando…', cls: '' },
  al_dia: { icon: Check, texto: 'Al día', cls: 'pos' },
  error: { icon: AlertTriangle, texto: 'Error al sincronizar', cls: 'neg' },
  sin_conexion: { icon: CloudOff, texto: 'Sin conexión: se sincroniza al volver', cls: '' },
  apagada: { icon: Cloud, texto: 'Conectando…', cls: '' },
}

// Indicador de la cuenta en la barra lateral.
export function ChipCuenta({ usuario }) {
  const [est, setEst] = useState({ fase: 'apagada' })
  useEffect(() => alCambiarEstado(setEst), [])
  const f = FASES[est.fase] || FASES.apagada
  const Icono = f.icon
  return (
    <div className="chip-cuenta" title={est.error || (est.ultima ? `Última sincronización: ${new Date(est.ultima).toLocaleTimeString('es-ES')}` : '')}>
      <Cloud size={13} />
      <span className="chip-cuenta__mail">{usuario.email}</span>
      <button type="button" onClick={() => sincronizarAhora()} aria-label="Sincronizar ahora" title={f.texto}><Icono size={12} className={est.fase === 'sincronizando' ? 'spin' : ''} /></button>
      <button type="button" onClick={() => window.confirm('¿Cerrar la sesión en este dispositivo? Los datos se quedan guardados en tu cuenta.') && salir()} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={12} /></button>
    </div>
  )
}
