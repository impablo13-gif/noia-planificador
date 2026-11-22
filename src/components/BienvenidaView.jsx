import { useRef, useState } from 'react'
import { Sparkles, Upload, CalendarCheck, Bot, UsersRound, ArrowRight } from 'lucide-react'
import { BRAND } from '../brand.js'
import { markSeeded, updateOrganizacion, saveTrainingRule } from '../db.js'
import { seedIfNeeded, ORGANIZACION_SEED } from '../seedData.js'
import { restoreBackup, isBackupFile } from '../backup.js'
import { toISODate } from '../dateUtils.js'

// Primer arranque en un navegador sin datos. Antes la app cargaba siempre el
// calendario y los rivales del club original; ahora cada club elige cómo
// empezar.
export default function BienvenidaView({ onListo }) {
  const [paso, setPaso] = useState('inicio')
  const [datos, setDatos] = useState({ clubNombre: '', clubCorto: '', equipo: '', equipoCorto: '', temporada: '', modoTrabajo: 'solo', pabellonNombre: '', pabellonDireccion: '' })
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const set = (patch) => setDatos((d) => ({ ...d, ...patch }))

  function empezarDeCero() {
    updateOrganizacion({
      clubNombre: datos.clubNombre.trim(),
      clubCorto: (datos.clubCorto.trim() || datos.clubNombre.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 4)).toUpperCase(),
      equipo: datos.equipo.trim(),
      equipoCorto: datos.equipoCorto.trim() || datos.equipo.trim(),
      temporada: datos.temporada.trim(),
      modoTrabajo: datos.modoTrabajo,
      pabellonLocal: { nombre: datos.pabellonNombre.trim(), direccion: datos.pabellonDireccion.trim() },
    })
    // Sin días de entreno hasta que el club los configure: nada de heredar
    // los del calendario incluido.
    saveTrainingRule({ daysOfWeek: [], time: '19:00', fromDate: toISODate(new Date()), toDate: '' })
    markSeeded()
    onListo()
  }

  function cargarIncluidos() {
    seedIfNeeded()
    onListo()
  }

  async function restaurar(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!isBackupFile(data)) throw new Error('Ese archivo no es una copia de seguridad de esta aplicación.')
      await restoreBackup(data)
      markSeeded()
      onListo()
    } catch (err) {
      setError(err.message || String(err))
    }
  }

  return (
    <div className="welcome">
      <div className="welcome__card">
        <div className="welcome__brand">
          <div className="welcome__logo">N</div>
          <div>
            <h1>Bienvenido a {BRAND.name}</h1>
            <p>{BRAND.tagline}</p>
          </div>
        </div>

        {paso === 'inicio' && (
          <>
            <p className="welcome__lead">¿Cómo quieres empezar? Todo se guarda solo en este navegador.</p>
            <div className="welcome__options">
              <button type="button" className="mode-option" onClick={() => setPaso('club')}>
                <Sparkles size={22} />
                <strong>Empezar con mi club</strong>
                <span>Configura tu club y tu equipo en un minuto y empieza con la app vacía.</span>
              </button>
              <button type="button" className="mode-option" onClick={() => fileRef.current?.click()}>
                <Upload size={22} />
                <strong>Restaurar una copia de seguridad</strong>
                <span>Trae todos tus datos desde otro ordenador o navegador.</span>
              </button>
              {ORGANIZACION_SEED && <button type="button" className="mode-option" onClick={cargarIncluidos}>
                <CalendarCheck size={22} />
                <strong>Cargar el calendario incluido</strong>
                <span>{ORGANIZACION_SEED.clubNombre} · {ORGANIZACION_SEED.equipo} {ORGANIZACION_SEED.temporada}: calendario oficial, rivales y pretemporada.</span>
              </button>}
            </div>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={restaurar} style={{ display: 'none' }} />
            {error && <p className="aviso aviso--alta" style={{ marginTop: 12 }}>{error}</p>}
          </>
        )}

        {paso === 'club' && (
          <>
            <div className="grid cols-2">
              <div className="field"><label className="field__label">Club</label><input autoFocus value={datos.clubNombre} onChange={(e) => set({ clubNombre: e.target.value })} placeholder="Ej. Club Deportivo Futsal" /></div>
              <div className="field"><label className="field__label">Siglas</label><input value={datos.clubCorto} onChange={(e) => set({ clubCorto: e.target.value })} placeholder="Se calculan solas si lo dejas vacío" maxLength={5} /></div>
              <div className="field"><label className="field__label">Equipo que entrenas</label><input value={datos.equipo} onChange={(e) => set({ equipo: e.target.value })} placeholder="Ej. Juvenil División de Honor" /></div>
              <div className="field"><label className="field__label">Temporada</label><input value={datos.temporada} onChange={(e) => set({ temporada: e.target.value })} placeholder="Ej. 2026-27" /></div>
              <div className="field"><label className="field__label">Pabellón</label><input value={datos.pabellonNombre} onChange={(e) => set({ pabellonNombre: e.target.value })} placeholder="Nombre del pabellón" /></div>
              <div className="field"><label className="field__label">Dirección</label><input value={datos.pabellonDireccion} onChange={(e) => set({ pabellonDireccion: e.target.value })} placeholder="Para los mensajes de convocatoria" /></div>
            </div>
            <label className="field__label" style={{ marginTop: 6 }}>¿Cómo es tu cuerpo técnico?</label>
            <div className="mode-picker">
              <button type="button" className={`mode-option${datos.modoTrabajo === 'solo' ? ' is-active' : ''}`} onClick={() => set({ modoTrabajo: 'solo' })}>
                <Bot size={20} /><strong>Lo llevo yo solo</strong><span>Los demás departamentos funcionan como asistentes virtuales.</span>
              </button>
              <button type="button" className={`mode-option${datos.modoTrabajo === 'equipo' ? ' is-active' : ''}`} onClick={() => set({ modoTrabajo: 'equipo' })}>
                <UsersRound size={20} /><strong>Somos varias personas</strong><span>Cada uno con su perfil y su portada.</span>
              </button>
            </div>
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setPaso('inicio')}>Atrás</button>
              <button type="button" className="btn btn-primary" onClick={empezarDeCero} disabled={!datos.clubNombre.trim() || !datos.equipo.trim()}>
                Empezar <ArrowRight size={15} />
              </button>
            </div>
            <p className="section-hint" style={{ marginTop: 10 }}>Después: los días de entreno en Ajustes → Entrenamientos habituales, la plantilla en Plantilla y los partidos en Calendario.</p>
          </>
        )}
      </div>
    </div>
  )
}
