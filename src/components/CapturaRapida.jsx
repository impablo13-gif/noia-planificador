import { useMemo, useState } from 'react'
import { Zap, Camera, X, Check } from 'lucide-react'
import { DictadoBoton } from './IaComponents.jsx'
import { getPlayers, saveFile, addPendiente, saveEntradaDiario, getSesiones, saveSesion, getMatches, updateMatch, addPlayerObservacion, getOrganizacion, saveTrainingOverride } from '../db.js'
import { interpretarDictado } from '../ayudasEntrenador.js'
import { repartirDictado } from '../ayudasUsuario.js'
import { clasificarCaptura, DESTINOS_CAPTURA } from '../utilidades.js'
import { temasDiario } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'

// Captura rápida a pie de pista: dictas o escribes (y si quieres haces una
// foto) y Nexo propone dónde guardarlo. Cambias el destino si no acierta.
export function CapturaRapidaModal({ onCerrar }) {
  const hoy = toISODate(new Date())
  const players = useMemo(() => { const org = getOrganizacion(); return getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo) }, [])
  const [texto, setTexto] = useState('')
  const [foto, setFoto] = useState(null)
  const [manual, setManual] = useState(null)
  const [hecho, setHecho] = useState('')
  const auto = interpretarDictado(texto, (t) => clasificarCaptura(t, players), hoy)
  const destino = manual?.destino || auto.destino
  const fechaCal = manual?.fecha ?? auto.fecha ?? ''
  const horaCal = manual?.hora ?? auto.hora ?? ''
  const cancelarCal = manual?.cancelar ?? auto.cancelar ?? false
  const playerId = manual?.playerId !== undefined ? manual.playerId : auto.playerId
  // Un dictado largo con varios jugadores se reparte en una nota por frase (se puede deshacer).
  const partes = useMemo(() => repartirDictado(texto, players), [texto, players])
  const [unaSola, setUnaSola] = useState(false)
  const varias = partes.length > 1 && !unaSola

  function guardarVarias() {
    partes.forEach((p) => {
      const jugador = players.find((x) => x.id === p.playerId)
      if ((p.destino === 'salud' || p.destino === 'jugador') && jugador) addPlayerObservacion(jugador.id, { texto: p.texto, area: p.destino === 'salud' ? 'Salud' : 'General', visibilidad: p.destino === 'salud' ? 'sanitaria' : 'cuerpo_tecnico' })
      else if (p.destino === 'tarea' || p.destino === 'salud' || p.destino === 'jugador') addPendiente({ titulo: p.texto, fecha: hoy, etiquetas: p.destino === 'tarea' ? [] : [p.destino] })
      else saveEntradaDiario({ fecha: hoy, tipo: p.destino === 'partido' ? 'Partido' : p.destino === 'sesion' ? 'Sesión' : 'Otro', dictado: p.texto, pagina: '', temas: temasDiario(p.texto) })
    })
    setHecho(`Repartido en ${partes.length} notas.`)
    setTexto('')
    setManual(null)
    setUnaSola(false)
  }

  async function guardar() {
    const fotoId = foto ? await saveFile(foto) : null
    const nota = `${texto.trim()}${fotoId ? ' [foto adjunta]' : ''}`
    const jugador = players.find((p) => p.id === playerId)
    if (destino === 'calendario') {
      if (!fechaCal) return
      saveTrainingOverride(fechaCal, cancelarCal ? { cancelled: true } : { cancelled: false, ...(horaCal ? { time: horaCal } : {}) })
      setHecho(cancelarCal ? `Entreno del ${fechaCal} marcado como suspendido en el calendario.` : `Entreno del ${fechaCal}${horaCal ? ` a las ${horaCal}` : ''} guardado en el calendario.`)
      setTexto('')
      setManual(null)
      return
    }
    if (destino === 'salud' || destino === 'jugador') {
      if (jugador) addPlayerObservacion(jugador.id, { texto: nota, area: destino === 'salud' ? 'Salud' : 'General', visibilidad: destino === 'salud' ? 'sanitaria' : 'cuerpo_tecnico', fotoFileId: fotoId })
      else addPendiente({ titulo: nota, etiquetas: [destino === 'salud' ? 'salud' : 'jugador'] })
    } else if (destino === 'tarea') {
      addPendiente({ titulo: texto.trim(), fecha: hoy })
    } else if (destino === 'sesion') {
      const s = getSesiones().find((x) => x.fecha === hoy)
      if (s) saveSesion({ ...s, observaciones: [s.observaciones, nota].filter(Boolean).join('\n') })
      else saveEntradaDiario({ fecha: hoy, tipo: 'Sesión', dictado: nota, pagina: '', temas: temasDiario(nota), fotoFileId: fotoId })
    } else if (destino === 'partido') {
      const m = getMatches().filter((x) => x.date <= hoy).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
      if (m) {
        const b = m.banquillo || { faltas: { 1: 0, 2: 0 }, tm: { 1: false, 2: false }, notas: [] }
        updateMatch(m.id, { banquillo: { ...b, notas: [...(b.notas || []), { id: Date.now().toString(36), parte: 0, texto: nota, hora: new Date().toTimeString().slice(0, 5) }] } })
      } else saveEntradaDiario({ fecha: hoy, tipo: 'Partido', dictado: nota, pagina: '', temas: temasDiario(nota) })
    } else {
      saveEntradaDiario({ fecha: hoy, tipo: 'Otro', dictado: nota, pagina: '', temas: temasDiario(nota), fotoFileId: fotoId })
    }
    setHecho(`Guardado en «${DESTINOS_CAPTURA.find((d) => d.id === destino)?.label}»${jugador && (destino === 'salud' || destino === 'jugador') ? ` de ${jugador.nombre}` : ''}.`)
    setTexto('')
    setFoto(null)
    setManual(null)
  }

  return (
    <div className="captura-fondo" onClick={onCerrar}>
      <section className="captura" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Captura rápida">
        <div className="row spread"><strong><Zap size={15} /> Captura rápida</strong><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onCerrar} aria-label="Cerrar"><X size={14} /></button></div>
        <div className="diario-dictado">
          <textarea rows={3} autoFocus value={texto} onChange={(e) => { setTexto(e.target.value); setHecho('') }} placeholder="Ej. «Hugo se ha resentido del aductor» · «Tengo que pedir balones» · «Mañana entreno a las 20:00»" aria-label="Qué quieres apuntar" />
          <DictadoBoton onTexto={(t) => { setTexto((x) => `${x ? `${x} ` : ''}${t}`); setHecho('') }} />
        </div>
        {partes.length > 1 && (
          <div className="captura-partes">
            <strong>{varias ? `Nexo ha separado ${partes.length} notas:` : 'Se guardará como una sola nota'}</strong>
            {varias && (
              <ul>
                {partes.map((p, i) => {
                  const j = players.find((x) => x.id === p.playerId)
                  return <li key={i}><span className="pf-area">{DESTINOS_CAPTURA.find((d) => d.id === p.destino)?.label}</span>{j ? <b> {j.nombre}</b> : null} · {p.texto}</li>
                })}
              </ul>
            )}
            <div className="row" style={{ gap: 6 }}>
              {varias && <button type="button" className="btn btn-primary btn-sm" onClick={guardarVarias}><Check size={13} /> Guardar {partes.length} notas</button>}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUnaSola(!unaSola)}>{varias ? 'Guardar como una sola nota' : 'Separar en varias'}</button>
            </div>
          </div>
        )}
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={destino} onChange={(e) => setManual({ ...(manual || {}), destino: e.target.value })} style={{ width: 'auto' }} aria-label="Destino">{DESTINOS_CAPTURA.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
          {destino === 'calendario' && (
            <>
              <input type="date" value={fechaCal} onChange={(e) => setManual({ ...(manual || {}), destino, fecha: e.target.value })} aria-label="Fecha del entreno" style={{ width: 'auto' }} />
              <input type="time" value={horaCal} onChange={(e) => setManual({ ...(manual || {}), destino, hora: e.target.value })} aria-label="Hora" style={{ width: 'auto' }} disabled={cancelarCal} />
              <label className="row" style={{ gap: 4, fontSize: 12.5 }}><input type="checkbox" checked={cancelarCal} onChange={(e) => setManual({ ...(manual || {}), destino, cancelar: e.target.checked })} /> Suspendido</label>
            </>
          )}
          {(destino === 'salud' || destino === 'jugador') && (
            <select value={playerId || ''} onChange={(e) => setManual({ ...(manual || {}), playerId: e.target.value || null })} style={{ width: 'auto' }} aria-label="Jugador"><option value="">¿Qué jugador?</option>{players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          )}
          <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}><Camera size={13} /> {foto ? foto.name.slice(0, 18) : 'Foto'}<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setFoto(e.target.files?.[0] || null)} /></label>
          <button type="button" className="btn btn-primary btn-sm" onClick={guardar} disabled={!texto.trim() || varias}><Check size={13} /> Guardar</button>
        </div>
        {hecho && <p className="pos" style={{ fontSize: 13, margin: '8px 0 0' }}>{hecho}</p>}
      </section>
    </div>
  )
}

export default function CapturaRapidaBoton({ etiqueta = 'Captura rápida', className = 'btn btn-secondary btn-sm' }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setAbierta(true)} title="Apunta algo al momento; Nexo lo coloca en su sitio"><Zap size={14} /> {etiqueta}</button>
      {abierta && <CapturaRapidaModal onCerrar={() => setAbierta(false)} />}
    </>
  )
}
