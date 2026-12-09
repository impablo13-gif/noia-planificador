import { useEffect, useMemo, useState } from 'react'
import { FolderPlus, RefreshCw, Trash2, Search, ExternalLink, FileText } from 'lucide-react'
import { soportaIndice, indexarCarpeta, reindexar, carpetasIndexadas, entradasIndexadas, quitarCarpeta, abrirEntrada, buscar, fragmento } from '../indiceCarpetas.js'

const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

// Búsqueda en carpetas del ordenador que el usuario autoriza (solo lectura).
// Alternativa manual: la pestaña «Mis documentos» (subir archivo a mano).
export default function IndiceCarpetas() {
  const [carpetas, setCarpetas] = useState([])
  const [entradas, setEntradas] = useState([])
  const [texto, setTexto] = useState('')
  const [ext, setExt] = useState('')
  const [estado, setEstado] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function cargar() {
    setCarpetas(await carpetasIndexadas())
    setEntradas(await entradasIndexadas())
  }
  useEffect(() => { cargar() }, [])

  async function ejecutar(fn) {
    setOcupado(true)
    setEstado('Indexando… 0 archivos')
    try {
      const r = await fn((n) => setEstado(`Indexando… ${n} archivos`))
      setEstado(r.ok ? `Listo: ${r.archivos} archivos indexados.` : 'Sin permiso de lectura: no se indexó nada.')
    } catch (e) {
      setEstado(e?.name === 'AbortError' ? '' : `No se pudo indexar: ${e?.message || e}`)
    }
    setOcupado(false)
    cargar()
  }

  async function quitar(nombre) {
    if (!window.confirm(`¿Quitar «${nombre}» del índice? Los archivos de tu ordenador no se tocan.`)) return
    await quitarCarpeta(nombre)
    cargar()
  }

  const exts = useMemo(() => [...new Set(entradas.map((e) => e.ext).filter(Boolean))].sort(), [entradas])
  const res = useMemo(() => buscar(entradas, texto, { ext }), [entradas, texto, ext])

  if (!soportaIndice()) return <p className="ops-empty">Este navegador no permite leer carpetas del ordenador. Usa Chrome o Edge, o sube los archivos a mano en «Mis documentos».</p>

  return (
    <div>
      <p className="section-hint">Elige las carpetas donde guardas tus documentos. Nexo solo las lee (no cambia, mueve ni borra nada) y guarda el índice en este navegador. Tras mover o añadir archivos, pulsa «Actualizar».</p>
      <div className="row" style={{ gap: 8, margin: '8px 0', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary btn-sm" disabled={ocupado} onClick={() => ejecutar(indexarCarpeta)}><FolderPlus size={14} /> Añadir carpeta</button>
        {estado && <span className="muted" role="status">{estado}</span>}
      </div>
      {carpetas.length > 0 && (
        <ul className="doc-rows" style={{ marginBottom: 12 }}>
          {carpetas.map((c) => (
            <li key={c.nombre} className="doc-row">
              <div className="doc-row__main"><strong>{c.nombre}</strong><span className="muted">{c.archivos} archivos · {new Date(c.fecha).toLocaleString('es-ES')}</span></div>
              <div className="row" style={{ gap: 4 }}>
                <button type="button" className="btn btn-ghost btn-sm" disabled={ocupado} onClick={() => ejecutar((p) => reindexar(c.handle, p))}><RefreshCw size={14} /> Actualizar</button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" disabled={ocupado} onClick={() => quitar(c.nombre)} aria-label={`Quitar ${c.nombre} del índice`}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {carpetas.length === 0 && <p className="ops-empty">Todavía no has añadido ninguna carpeta.</p>}
      {entradas.length > 0 && (
        <>
          <div className="row" style={{ gap: 8, marginBottom: 10 }}>
            <div className="input-icon" style={{ flex: 1 }}><Search size={14} /><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre, carpeta o contenido (txt, md, csv, json)" aria-label="Buscar en mis carpetas" /></div>
            <select value={ext} onChange={(e) => setExt(e.target.value)} aria-label="Tipo de archivo"><option value="">Todos los tipos</option>{exts.map((x) => <option key={x} value={x}>.{x}</option>)}</select>
          </div>
          {(texto.trim() || ext) && res.length === 0 && <p className="ops-empty">Nada coincide.</p>}
          <ul className="doc-rows">
            {res.map((e) => (
              <li key={e.id} className="doc-row">
                <div className="doc-row__icon"><FileText size={18} /></div>
                <div className="doc-row__main">
                  <strong>{e.nombre}</strong>
                  <span className="muted">{e.ruta} · {kb(e.size)} · {new Date(e.modificado).toLocaleDateString('es-ES')}</span>
                  {fragmento(e, texto) && <span className="muted">…{fragmento(e, texto)}…</span>}
                </div>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => abrirEntrada(e).catch(() => window.alert('No se pudo abrir: el archivo cambió de sitio o falta permiso. Pulsa «Actualizar».'))} aria-label={`Abrir ${e.nombre}`}><ExternalLink size={14} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
