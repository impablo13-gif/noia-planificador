import { useRef, useState } from 'react'
import { Sparkles, Upload, CalendarCheck } from 'lucide-react'
import { BRAND } from '../brand.js'
import ConfiguracionRapida from './ConfiguracionRapida.jsx'
import { espacioActivo, cambiarEspacio, PRINCIPAL } from '../espacios.js'
import { markSeeded } from '../db.js'
import { seedIfNeeded, ORGANIZACION_SEED } from '../seedData.js'
import { restoreBackup, isBackupFile } from '../backup.js'

// Primer arranque en un navegador sin datos. Antes la app cargaba siempre el
// calendario y los rivales del club original; ahora cada club elige cómo
// empezar.
export default function BienvenidaView({ onListo }) {
  const [paso, setPaso] = useState('inicio')
  const [error, setError] = useState('')
  const fileRef = useRef(null)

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
            <p className="welcome__lead">¿Cómo quieres empezar? Con cuenta, tus datos llegan también a tus otros dispositivos.</p>
            <div className="welcome__options">
              <button type="button" className="mode-option" onClick={() => setPaso('club')}>
                <Sparkles size={22} />
                <strong>Empezar con mi club</strong>
                <span>Cuestionario rápido: club, federación, calendario (pegado de la web de la federación), entrenos y plantilla.</span>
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
            {espacioActivo() !== PRINCIPAL && <button type="button" className="link-btn" style={{ marginTop: 14 }} onClick={() => cambiarEspacio(PRINCIPAL)}>← Volver a mi equipo principal</button>}
          </>
        )}

        {paso === 'club' && <ConfiguracionRapida onListo={onListo} onAtras={() => setPaso('inicio')} />}
      </div>
    </div>
  )
}
