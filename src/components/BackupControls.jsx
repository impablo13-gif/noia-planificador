import { useState } from 'react'
import { Download, Upload, Loader2, FolderSync } from 'lucide-react'
import { downloadBackup, restoreBackup, isBackupFile, getLastBackupAt, soportaCarpeta, elegirCarpetaCopias, estadoCopiaAuto, copiaEnCarpeta, quitarCarpetaCopias, fusionarCopia, fusionarUltimaDeCarpeta } from '../backup.js'

function timeAgo(iso) {
  if (!iso) return 'nunca'
  const diffMs = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diffMs / 60000)
  if (mins < 1) return 'ahora mismo'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.round(hours / 24)
  return `hace ${days} d`
}

export default function BackupControls() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [lastBackupAt, setLastBackupAt] = useState(getLastBackupAt())
  const [auto, setAuto] = useState(estadoCopiaAuto)

  async function carpeta() {
    setBusy(true)
    setMsg('')
    try {
      const r = auto ? await copiaEnCarpeta({ pedirPermiso: true }) : await elegirCarpetaCopias()
      setAuto(estadoCopiaAuto())
      setLastBackupAt(getLastBackupAt())
      setMsg(r.ok ? `Copia guardada en la carpeta ✓` : 'Sin permiso para escribir en la carpeta.')
    } catch (err) {
      if (err?.name !== 'AbortError') setMsg(`No se pudo: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  async function handleExport() {
    setBusy(true)
    setMsg('')
    try {
      await downloadBackup()
      setLastBackupAt(getLastBackupAt())
      setMsg('Copia descargada ✓')
    } catch (err) {
      setMsg(`Error al exportar: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMsg('')
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result)
        if (!isBackupFile(data)) throw new Error('ese archivo no es una copia de seguridad de esta app')
        const r = await restoreBackup(data)
        setMsg(`Restaurado: ${r.keysRestored} bloques de datos, ${r.filesRestored} archivos. Recargando…`)
        setTimeout(() => window.location.reload(), 900)
      } catch (err) {
        setMsg(`No se pudo restaurar: ${err.message}`)
        setBusy(false)
      }
    }
    reader.readAsText(file)
  }

  return (
    // Plegado por defecto: en la barra lateral solo se ve el estado de la copia.
    <details className="sb-backup" open={!!msg || undefined}>
      <summary title="Copia de seguridad: exportar, restaurar, fusionar o copia diaria en carpeta">
        <span className={`sb-backup__dot ${(lastBackupAt ? (Date.now() - new Date(lastBackupAt).getTime()) / 864e5 : Infinity) < 7 ? 'is-ok' : 'is-warn'}`} />
        <span>Copia de seguridad</span>
        <span className="sb-backup__cuando">{timeAgo(lastBackupAt)}</span>
      </summary>
      <div className="stack" style={{ gap: 8, paddingTop: 8 }}>
      <div className="row" style={{ gap: 8 }}>
        <button
          type="button"
          onClick={handleExport}
          disabled={busy}
          title="Descarga toda la app (plantilla, calendario, bienestar, lesiones, fotos…) en un archivo"
          style={{
            appearance: 'none', border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.08)',
            color: '#fff', borderRadius: 8, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 12.5, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer', flex: 1, justifyContent: 'center',
          }}
        >
          {busy ? <Loader2 size={14} style={{ animation: 'spin 0.7s linear infinite' }} /> : <Download size={14} />}
          Exportar
        </button>
        <label
          title="Restaura una copia de seguridad descargada antes (sustituye los datos actuales)"
          style={{
            appearance: 'none', border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.08)',
            color: '#fff', borderRadius: 8, padding: '7px 10px', display: 'inline-flex', alignItems: 'center', gap: 6,
            fontSize: 12.5, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer', flex: 1, justifyContent: 'center',
          }}
        >
          <Upload size={14} />
          Restaurar
          <input type="file" accept="application/json,.json" onChange={handleImportFile} disabled={busy} style={{ display: 'none' }} />
        </label>
      </div>
      <div style={{ fontSize: 11, lineHeight: 1.35 }}>
        <label style={{ color: '#fff', cursor: 'pointer', textDecoration: 'underline', fontSize: 11.5 }} title="Junta los cambios de otro dispositivo (tablet, otro ordenador) sin borrar los de este">
          Sincronizar con otra copia (fusionar)
          <input type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setBusy(true); try { const r = await fusionarCopia(JSON.parse(await f.text())); setMsg(`Fusionado: ${r.nuevos} nuevos, ${r.actualizados} actualizados, ${r.archivos} archivos. Recargando…`); setTimeout(() => window.location.reload(), 1200) } catch (err) { setMsg(`No se pudo fusionar: ${err.message}`); setBusy(false) } }} />
        </label>
        {auto && <button type="button" onClick={async () => { setBusy(true); try { const r = await fusionarUltimaDeCarpeta(); setMsg(`Fusionada ${r.archivo}: ${r.nuevos} nuevos, ${r.actualizados} actualizados. Recargando…`); setTimeout(() => window.location.reload(), 1200) } catch (err) { setMsg(err.message); setBusy(false) } }} style={{ appearance: 'none', border: 'none', background: 'transparent', color: 'rgba(255,255,255,0.75)', cursor: 'pointer', fontSize: 11, display: 'block', padding: '2px 0', textDecoration: 'underline' }}>Fusionar la última copia de la carpeta</button>}
      </div>
      {soportaCarpeta() && (
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', lineHeight: 1.35 }}>
          <button type="button" onClick={carpeta} disabled={busy} title="Opcional: una copia al día en una carpeta (p. ej. la de Google Drive para escritorio), se guardan las 7 últimas" style={{ appearance: 'none', border: 'none', background: 'transparent', color: '#fff', padding: 0, cursor: 'pointer', display: 'inline-flex', gap: 5, alignItems: 'center', fontSize: 11.5, textDecoration: 'underline' }}>
            <FolderSync size={12} /> {auto ? `Copia diaria en «${auto.carpeta}»` : 'Copia diaria en una carpeta (opcional)'}
          </button>
          {auto && <button type="button" onClick={async () => { await quitarCarpetaCopias(); setAuto(null) }} style={{ appearance: 'none', border: 'none', background: 'transparent', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 11, marginLeft: 6 }}>quitar</button>}
        </div>
      )}
      {msg && (
        <span style={{ fontSize: 11.5, color: '#fff' }}>{msg}</span>
      )}
      </div>
    </details>
  )
}
