import { useState } from 'react'
import { Library, Loader2, CheckCircle2 } from 'lucide-react'
import { getTareas, getSesiones, getDocumentos, saveFile, guardarBibliotecaImportada } from '../db.js'
import { esBiblioteca, resumenBiblioteca, importarBiblioteca } from '../bibliotecaImport.js'

// Importa una biblioteca propia ya convertida (.nexo.json): tareas con su
// ficha y campograma y sesiones con sus bloques, sin duplicar.
export default function ImportarBiblioteca({ onNavigate }) {
  const [archivo, setArchivo] = useState(null)
  const [estado, setEstado] = useState(null)
  const [error, setError] = useState('')

  async function leer(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setError('')
    setEstado(null)
    try {
      const json = JSON.parse(await f.text())
      if (!esBiblioteca(json)) throw new Error('no es una biblioteca de Nexo (.nexo.json)')
      setArchivo({ nombre: f.name, json, resumen: resumenBiblioteca(json) })
    } catch (err) {
      setError(`No se pudo leer: ${err.message}`)
    }
  }

  async function importar() {
    setEstado({ hecho: 0, total: 1 })
    try {
      const r = await importarBiblioteca(archivo.json, {
        tareasExistentes: getTareas(), sesionesExistentes: getSesiones(), documentosExistentes: getDocumentos(),
        guardarImagen: (blob, nombre) => saveFile(new File([blob], nombre, { type: blob.type })),
        onProgreso: (hecho, total) => setEstado({ hecho, total }),
      })
      guardarBibliotecaImportada(r)
      setEstado({ fin: true, ...r })
      setArchivo(null)
    } catch (err) {
      setEstado(null)
      setError(`Error al importar: ${err.message}`)
    }
  }

  return (
    <section className="card" style={{ marginTop: 14 }}>
      <h3 className="card-title"><Library size={15} style={{ verticalAlign: -2 }} /> Biblioteca propia (tareas y sesiones)</h3>
      <p className="section-hint" style={{ marginTop: 0 }}>Si ya tienes tu biblioteca convertida (archivo <code>.nexo.json</code>), impórtala aquí: cada tarea entra con su ficha, pautas y campograma, y cada sesión con sus bloques. Lo que ya exista no se duplica.</p>
      <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
        Elegir archivo .nexo.json
        <input type="file" accept=".json,application/json" hidden onChange={leer} />
      </label>
      {error && <p className="low-text" style={{ marginTop: 8 }}>{error}</p>}
      {archivo && (
        <div className="aviso" style={{ marginTop: 10 }}>
          <div className="aviso__body">
            <strong>{archivo.nombre}</strong>
            <p style={{ margin: '4px 0' }}>{archivo.resumen.tareas} tareas ({archivo.resumen.conImagen} con campograma) · {archivo.resumen.sesiones} sesiones con {archivo.resumen.bloques} bloques{archivo.resumen.recursos ? ` · ${archivo.resumen.recursos} recursos de formación` : ''}{archivo.resumen.origen ? ` · ${archivo.resumen.origen}` : ''}</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={importar} disabled={!!estado}>Importar</button>
          </div>
        </div>
      )}
      {estado && !estado.fin && <p className="muted row" style={{ gap: 6, marginTop: 8 }}><Loader2 size={14} className="spin" /> Importando {estado.hecho}/{estado.total}…</p>}
      {estado?.fin && (
        <p className="row" style={{ gap: 6, marginTop: 8 }}>
          <CheckCircle2 size={15} color="var(--success-600)" /> {estado.tareas.length} tareas, {estado.sesiones.length} sesiones{estado.documentos?.length ? ` y ${estado.documentos.length} recursos de formación` : ''} importados{estado.repetidas ? ` · ${estado.repetidas} ya estaban` : ''}.
          {onNavigate && <><button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('tareas')}>Ver tareas</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('sesiones')}>Ver sesiones</button></>}
        </p>
      )}
    </section>
  )
}
