import { useEffect, useRef, useState } from 'react'
import { UploadCloud, FolderUp, FileUp, Film, Presentation, FileText, Image as ImageIcon, FileSpreadsheet, File, CheckCircle2, AlertTriangle, Loader2, Trash2 } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import ImportarBiblioteca from './ImportarBiblioteca.jsx'
import {
  saveFile, getPlaybookCarpetas, addPlaybookCarpeta, getPlaybookJugadas, addPlaybookJugada, getModeloJuego, updateModeloJuego, addModeloJuegoVideo,
  getOpponents, updateOpponent, saveDocumento,
} from '../db.js'
import { CARPETAS_POR_DEFECTO } from '../documentos.js'
import { TIPOS, DESTINOS, proponer, jugadaDuplicada, listarZip, leerEntradaZip, archivosUtilesZip, extraerTextoOffice, extraerTexto, textoParaModelo, formatoTamano, tipoArchivo } from '../docImport.js'
import { toISODate } from '../dateUtils.js'

const SECCIONES_MODELO = [
  ['identidad', 'Identidad'], ['conceptos', 'Conceptos de juego'], ['sistemaOfensivo', 'Sistema ofensivo'],
  ['sistemaDefensivo', 'Sistema defensivo'], ['situacionesEspeciales', 'Situaciones especiales (ABP)'], ['bibliografia', 'Bibliografía'],
]
const ICONO = { video: Film, presentacion: Presentation, texto: FileText, pdf: FileText, imagen: ImageIcon, hoja: FileSpreadsheet }
const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }

let contador = 0

// Importar documentación: sube archivos sueltos, una carpeta entera o el
// .zip que da Drive al descargar una carpeta, y reparte cada archivo en su
// sección (vídeos de acciones → Playbook con su nombre y carpeta, el modelo
// de juego en .pptx/.docx → Modelo de juego con su texto, scouting →
// Rivales, el resto → Documentos). Nada se importa hasta confirmar.
export default function ImportarDocumentacionView({ onNavigate }) {
  const [filas, setFilas] = useState([])
  const [leyendo, setLeyendo] = useState(false)
  const [importando, setImportando] = useState(null)
  const [resultado, setResultado] = useState(null)
  const [espacio, setEspacio] = useState(null)
  const [arrastrando, setArrastrando] = useState(false)
  const carpetaRef = useRef(null)
  const archivosRef = useRef(null)
  const rivales = getOpponents()
  const carpetasPb = getPlaybookCarpetas()

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setEspacio(e)).catch(() => {})
  }, [resultado])

  async function anadir(lista) {
    setLeyendo(true)
    setResultado(null)
    const jugadas = getPlaybookJugadas()
    const nuevas = []
    for (const { file, ruta } of lista) {
      if (tipoArchivo(file.name) === 'zip') {
        try {
          const buf = await file.arrayBuffer()
          const utiles = archivosUtilesZip(listarZip(buf))
          // Drive mete todo dentro de la carpeta descargada; si el ZIP no
          // tiene una carpeta común, su nombre hace de carpeta raíz.
          const primeras = new Set(utiles.map((e) => (e.nombre.includes('/') ? e.nombre.split('/')[0] : '')))
          const raiz = primeras.size === 1 && !primeras.has('') ? '' : `${file.name.replace(/\.zip$/i, '')}/`
          for (const e of utiles) {
            const bytes = await leerEntradaZip(buf, e)
            const nombre = e.nombre.split('/').pop()
            const ext = (nombre.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase()
            nuevas.push({ file: new globalThis.File([bytes], nombre, { type: MIME[ext] || 'application/octet-stream' }), ruta: `${raiz}${e.nombre}` })
          }
        } catch (err) {
          nuevas.push({ error: `${file.name}: ${err.message}`, file, ruta })
        }
      } else nuevas.push({ file, ruta })
    }
    const propuestas = nuevas.map(({ file, ruta, error }) => {
      const p = proponer({ ruta, nombre: file.name }, { rivales })
      const duplicada = p.destino === 'playbook' && jugadaDuplicada(p.nombre, p.carpeta, jugadas, carpetasPb)
      return {
        key: `f${++contador}`, file, ruta, error, ...p,
        incluir: !error && p.destino !== 'omitir' && !duplicada,
        duplicada,
        extraerTexto: p.tipo === 'presentacion' || p.tipo === 'texto',
        carpetaDoc: /acta|federa/i.test(ruta) ? 'Federación y actas' : /licenc|ficha/i.test(ruta) ? 'Licencias y fichas' : /viaje|hotel|autob/i.test(ruta) ? 'Logística y viajes' : /metodolog|tarea|sesion|modelo/i.test(ruta) ? 'Metodología' : /scout|rival/i.test(ruta) ? 'Scouting' : 'Otros',
      }
    })
    setFilas((f) => [...f, ...propuestas])
    setLeyendo(false)
  }

  const desdeInput = (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    anadir(files.map((file) => ({ file, ruta: file.webkitRelativePath || file.name })))
  }

  async function leerArrastre(e) {
    e.preventDefault()
    setArrastrando(false)
    const items = [...(e.dataTransfer.items || [])]
    const salida = []
    const recorrer = async (entry, ruta) => {
      if (entry.isFile) {
        const file = await new Promise((res, rej) => entry.file(res, rej))
        salida.push({ file, ruta: `${ruta}${file.name}` })
      } else if (entry.isDirectory) {
        const lector = entry.createReader()
        let lote
        do {
          lote = await new Promise((res, rej) => lector.readEntries(res, rej))
          for (const x of lote) await recorrer(x, `${ruta}${entry.name}/`)
        } while (lote.length)
      }
    }
    const entries = items.map((i) => i.webkitGetAsEntry?.()).filter(Boolean)
    if (entries.length) for (const en of entries) await recorrer(en, '')
    else [...(e.dataTransfer.files || [])].forEach((file) => salida.push({ file, ruta: file.name }))
    anadir(salida)
  }

  const set = (key, patch) => setFilas((fs) => fs.map((f) => (f.key === key ? { ...f, ...patch } : f)))
  const elegidas = filas.filter((f) => f.incluir && f.destino !== 'omitir')
  const totalBytes = elegidas.reduce((s, f) => s + f.file.size, 0)
  const libre = espacio ? espacio.quota - espacio.usage : null

  async function importar() {
    const resumen = { playbook: 0, modelo: 0, modeloTexto: 0, rival: 0, documentos: 0, errores: [] }
    const hoy = toISODate(new Date())
    const carpetaIds = Object.fromEntries(getPlaybookCarpetas().map((c) => [c.nombre.toLowerCase(), c.id]))
    let textoModelo = {}
    for (let i = 0; i < elegidas.length; i++) {
      const f = elegidas[i]
      setImportando({ hecho: i, total: elegidas.length, actual: f.file.name })
      try {
        const fileId = await saveFile(f.file)
        if (f.destino === 'playbook') {
          let carpetaId = null
          if (f.carpeta?.trim()) {
            const k = f.carpeta.trim().toLowerCase()
            if (!carpetaIds[k]) { const lista = addPlaybookCarpeta(f.carpeta.trim()); carpetaIds[k] = lista[lista.length - 1].id }
            carpetaId = carpetaIds[k]
          }
          addPlaybookJugada(f.tipo === 'video'
            ? { nombre: f.nombre, carpetaId, videoSourceType: 'file', videoFileId: fileId, origen: f.ruta }
            : { nombre: f.nombre, carpetaId, videoSourceType: 'file', videoFileId: null, adjuntoFileId: fileId, origen: f.ruta })
          resumen.playbook++
        } else if (f.destino === 'modelo') {
          if (f.tipo === 'video') addModeloJuegoVideo({ seccion: f.seccion, titulo: f.nombre, url: '', fileId })
          else saveDocumento({ nombre: f.nombre, carpeta: 'Metodología', etiquetas: ['Modelo de juego'], fileId, url: '', fecha: hoy, caduca: '', notas: `Sección: ${SECCIONES_MODELO.find((s) => s[0] === f.seccion)?.[1]}`, seccionModelo: f.seccion })
          if (f.extraerTexto && /\.(pptx|docx)$/i.test(f.file.name)) {
            const txt = textoParaModelo(await extraerTextoOffice(await f.file.arrayBuffer(), f.file.name), f.file.name)
            if (txt) { textoModelo[f.seccion] = [...(textoModelo[f.seccion] || []), txt]; resumen.modeloTexto++ }
          }
          resumen.modelo++
        } else if (f.destino === 'rival' && f.rivalId) {
          const r = getOpponents().find((x) => x.id === f.rivalId)
          updateOpponent(f.rivalId, { scoutingFileIds: [...(r?.scoutingFileIds || []), fileId] })
          resumen.rival++
        } else {
          // El texto del archivo se guarda aparte (tope 30 000 caracteres) para poder buscar dentro del documento.
          const texto = f.file.size < 25e6 ? (await extraerTexto(await f.file.arrayBuffer(), f.file.name).catch(() => '')).slice(0, 30000) : ''
          saveDocumento({ nombre: f.nombre, carpeta: f.carpetaDoc, etiquetas: f.carpeta ? [f.carpeta] : [], fileId, url: '', fecha: hoy, caduca: '', notas: f.ruta !== f.file.name ? `Origen: ${f.ruta}` : '', ...(texto.trim() ? { texto } : {}) })
          resumen.documentos++
        }
      } catch (err) {
        resumen.errores.push(`${f.file.name}: ${err.message || err}`)
      }
    }
    if (Object.keys(textoModelo).length) {
      const modelo = getModeloJuego()
      const patch = {}
      Object.entries(textoModelo).forEach(([sec, textos]) => { patch[sec] = [modelo[sec], ...textos].filter((x) => x && x.trim()).join('\n\n') })
      updateModeloJuego(patch)
    }
    setImportando(null)
    setResultado(resumen)
    setFilas((fs) => fs.filter((f) => !elegidas.includes(f)))
  }

  return (
    <div>
      <PageHeader icon={UploadCloud} title="Importar documentación" hint="Sube tu carpeta de Drive (o su .zip) y Nexo coloca cada archivo en su sección: vídeos de acciones al Playbook, el modelo de juego en .pptx/.docx a Modelo de juego, scouting a Rivales y el resto a Documentos." />

      <div className={`imp-drop${arrastrando ? ' is-over' : ''}`} onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }} onDragLeave={() => setArrastrando(false)} onDrop={leerArrastre}>
        <UploadCloud size={34} />
        <strong>Arrastra aquí archivos, carpetas o el .zip de Drive</strong>
        <span className="muted">Desde Drive: clic derecho en la carpeta → Descargar. Te da un .zip que puedes soltar aquí tal cual.</span>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => carpetaRef.current?.click()}><FolderUp size={14} /> Elegir carpeta</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => archivosRef.current?.click()}><FileUp size={14} /> Elegir archivos o .zip</button>
        </div>
        <input ref={carpetaRef} type="file" webkitdirectory="" directory="" multiple hidden onChange={desdeInput} />
        <input ref={archivosRef} type="file" multiple hidden onChange={desdeInput} />
      </div>

      <ImportarBiblioteca onNavigate={onNavigate} />

      {leyendo && <p className="muted row" style={{ gap: 6 }}><Loader2 size={14} className="spin" /> Leyendo archivos…</p>}

      {resultado && (
        <div className="banner banner-info imp-resultado">
          <CheckCircle2 size={16} />
          <span>
            Importado: {resultado.playbook} al Playbook · {resultado.modelo} al Modelo de juego{resultado.modeloTexto ? ` (texto de ${resultado.modeloTexto} archivo${resultado.modeloTexto === 1 ? '' : 's'} añadido a sus apartados)` : ''} · {resultado.rival} a Rivales · {resultado.documentos} a Documentos.
            {resultado.errores.length > 0 && <><br /><AlertTriangle size={13} /> No se pudieron guardar: {resultado.errores.join(' · ')}</>}
          </span>
          {onNavigate && (
            <span className="row" style={{ gap: 6 }}>
              {resultado.playbook > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('playbook')}>Ver Playbook</button>}
              {resultado.modelo > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('modelo')}>Ver Modelo</button>}
              {resultado.documentos > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('documentos')}>Ver Documentos</button>}
            </span>
          )}
        </div>
      )}

      {filas.length > 0 && (
        <section className="card" style={{ marginTop: 14 }}>
          <div className="row spread" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <h3 className="card-title" style={{ margin: 0 }}>Revisa antes de importar ({elegidas.length} de {filas.length})</h3>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {DESTINOS.filter((d) => d.id !== 'omitir').map((d) => {
                const n = elegidas.filter((f) => f.destino === d.id).length
                return n ? <span key={d.id} className="tag-soft">{d.label}: {n}</span> : null
              })}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilas([])}><Trash2 size={13} /> Vaciar</button>
            </div>
          </div>
          <div className="table-scroll">
            <table className="eval-table imp-tabla">
              <thead><tr><th /><th>Archivo</th><th>Nombre en Nexo</th><th>Destino</th><th>Dónde</th></tr></thead>
              <tbody>
                {filas.map((f) => {
                  const Icono = ICONO[f.tipo] || File
                  return (
                    <tr key={f.key} className={f.incluir ? '' : 'is-off'}>
                      <td><input type="checkbox" checked={f.incluir} disabled={!!f.error} onChange={(e) => set(f.key, { incluir: e.target.checked })} aria-label={`Importar ${f.file.name}`} /></td>
                      <td>
                        <span className="imp-archivo"><Icono size={15} /> <span><strong>{f.file.name}</strong><br /><span className="muted">{TIPOS[f.tipo]?.label || 'Archivo'} · {formatoTamano(f.file.size)}{f.ruta !== f.file.name ? ` · ${f.ruta.split('/').slice(0, -1).join(' / ')}` : ''}</span></span></span>
                        {f.error && <span className="low-text" style={{ fontSize: 12 }}>{f.error}</span>}
                        {f.duplicada && <span className="muted" style={{ fontSize: 12, display: 'block' }}>Ya hay una jugada con ese nombre en esa carpeta: desmarcada.</span>}
                      </td>
                      <td><input value={f.nombre} onChange={(e) => set(f.key, { nombre: e.target.value })} aria-label="Nombre" /></td>
                      <td>
                        <select value={f.destino} onChange={(e) => set(f.key, { destino: e.target.value, incluir: e.target.value !== 'omitir' && !f.error })} aria-label="Destino">
                          {DESTINOS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                        </select>
                      </td>
                      <td>
                        {f.destino === 'playbook' && (
                          <>
                            <input list="imp-carpetas" value={f.carpeta || ''} onChange={(e) => set(f.key, { carpeta: e.target.value })} placeholder="Sin carpeta" aria-label="Carpeta del Playbook" />
                          </>
                        )}
                        {f.destino === 'modelo' && (
                          <div className="stack" style={{ gap: 4 }}>
                            <select value={f.seccion} onChange={(e) => set(f.key, { seccion: e.target.value })} aria-label="Apartado del modelo">
                              {SECCIONES_MODELO.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                            </select>
                            {/\.(pptx|docx)$/i.test(f.file.name) && <label className="ib-check"><input type="checkbox" checked={f.extraerTexto} onChange={(e) => set(f.key, { extraerTexto: e.target.checked })} /> Añadir su texto al apartado</label>}
                          </div>
                        )}
                        {f.destino === 'rival' && (
                          <select value={f.rivalId || ''} onChange={(e) => set(f.key, { rivalId: e.target.value || null })} aria-label="Rival">
                            <option value="">Elige rival…</option>
                            {rivales.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                          </select>
                        )}
                        {f.destino === 'documentos' && (
                          <select value={f.carpetaDoc} onChange={(e) => set(f.key, { carpetaDoc: e.target.value })} aria-label="Carpeta de Documentos">
                            {CARPETAS_POR_DEFECTO.map((c) => <option key={c}>{c}</option>)}
                          </select>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <datalist id="imp-carpetas">{carpetasPb.map((c) => <option key={c.id} value={c.nombre} />)}</datalist>
          </div>
          <div className="row spread" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
            <span className={`muted${libre != null && totalBytes > libre * 0.9 ? ' low-text' : ''}`} style={{ fontSize: 12.5 }}>
              {formatoTamano(totalBytes)} a guardar en este navegador{libre != null ? ` · espacio libre aprox. ${formatoTamano(libre)}` : ''}. Los vídeos se guardan aquí, no se suben a ningún sitio; inclúyelos en tus copias.
            </span>
            <button type="button" className="btn btn-primary" disabled={!elegidas.length || !!importando || elegidas.some((f) => f.destino === 'rival' && !f.rivalId)} onClick={importar}>
              {importando ? <><Loader2 size={14} className="spin" /> {importando.hecho + 1}/{importando.total}…</> : <><UploadCloud size={14} /> Importar {elegidas.length}</>}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
