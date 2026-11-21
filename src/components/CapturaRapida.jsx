import { useMemo, useState } from 'react'
import { Zap, Camera, X, Check } from 'lucide-react'
import { DictadoBoton } from './IaComponents.jsx'
import { getPlayers, saveFile, addPendiente, saveEntradaDiario, getSesiones, saveSesion, getMatches, updateMatch, addPlayerObservacion, getOrganizacion } from '../db.js'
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
  const auto = clasificarCaptura(texto, players)
  const destino = manual?.destino || auto.destino
  const playerId = manual?.playerId !== undefined ? manual.playerId : auto.playerId

  async function guardar() {
    const fotoId = foto ? await saveFile(foto) : null
    const nota = `${texto.trim()}${fotoId ? ' [foto adjunta]' : ''}`
    const jugador = players.find((p) => p.id === playerId)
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
          <textarea rows={3} autoFocus value={texto} onChange={(e) => { setTexto(e.target.value); setHecho('') }} placeholder="Ej. «Hugo se ha resentido del aductor» · «Tengo que pedir balones» · «Descanso: cerrar el pívot»" aria-label="Qué quieres apuntar" />
          <DictadoBoton onTexto={(t) => { setTexto((x) => `${x ? `${x} ` : ''}${t}`); setHecho('') }} />
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <select value={destino} onChange={(e) => setManual({ ...(manual || {}), destino: e.target.value })} style={{ width: 'auto' }} aria-label="Destino">{DESTINOS_CAPTURA.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
          {(destino === 'salud' || destino === 'jugador') && (
            <select value={playerId || ''} onChange={(e) => setManual({ ...(manual || {}), playerId: e.target.value || null })} style={{ width: 'auto' }} aria-label="Jugador"><option value="">¿Qué jugador?</option>{players.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          )}
          <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}><Camera size={13} /> {foto ? foto.name.slice(0, 18) : 'Foto'}<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setFoto(e.target.files?.[0] || null)} /></label>
          <button type="button" className="btn btn-primary btn-sm" onClick={guardar} disabled={!texto.trim()}><Check size={13} /> Guardar</button>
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
