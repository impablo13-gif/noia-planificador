import { useEffect, useMemo, useState } from 'react'
import { Wand2, Copy, Check, Star, Trash2, FolderOpen, Plus, RotateCcw, FileText } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { PreguntarAqui } from './IaComponents.jsx'
import catalogoRfef from '../tareasCatalogoRfef.json'
import { BIBLIOTECA_POR_DEFECTO, FASES_JUEGO } from '../bibliotecaLocal.js'
import { buildTaskPrompt, rankCatalog, orderLibrary, dividirTareas } from '../taskPromptBuilder.js'
import { getTareas, getGeneradorFavoritos, addGeneradorFavorito, removeGeneradorFavorito, updateOrganizacion, uid, addTarea } from '../db.js'

const VACIO = {
  objetivo: '', contenido: '', fase: 'AP', principio: '', jugadores: '', porteros: '2', espacio: '', duracion: '',
  material: '', nivel: '', categoria: '', intensidad: 'Media-alta', complejidad: 'Media', condicionantes: '', numTareas: 3, contexto: '',
}

const OPCIONES = {
  intensidad: ['Baja', 'Media', 'Media-alta', 'Alta', 'Máxima'],
  complejidad: ['Baja', 'Media', 'Alta'],
  contexto: ['Calentamiento', 'Parte principal', 'Vuelta a la calma', 'Día de estimulación', 'Día de optimización (previo al partido)', 'Sesión de recuperación', 'Pretemporada'],
}

function Field({ label, children, wide }) {
  return (
    <div className="field" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      <label className="field__label">{label}</label>
      {children}
    </div>
  )
}

// Genera un prompt listo para pegar en cualquier IA (con acceso a tus
// archivos, por ejemplo Claude con el disco conectado). No llama a ningún
// modelo: no hay servicios de pago ni nada que simule un análisis.
export default function GeneradorTareasView({ org, onOrgChange }) {
  // Otras pantallas (p. ej. Porteros) pueden abrir el generador con una
  // configuración de partida.
  const [config, setConfig] = useState(() => {
    try {
      // Se lee aquí y se borra tras montar (useEffect): en modo estricto
      // React ejecuta este inicializador dos veces.
      const preset = JSON.parse(sessionStorage.getItem('nexo:generador-preset') || 'null')
      return preset ? { ...VACIO, ...preset } : VACIO
    } catch {
      return VACIO
    }
  })
  useEffect(() => {
    try {
      sessionStorage.removeItem('nexo:generador-preset')
    } catch {
      // Sin almacenamiento no hay nada que limpiar.
    }
  }, [])
  const [favoritos, setFavoritos] = useState(getGeneradorFavoritos)
  const [library, setLibrary] = useState(() => org.biblioteca || BIBLIOTECA_POR_DEFECTO)
  const [editedPrompt, setEditedPrompt] = useState(null)
  const [copied, setCopied] = useState(false)
  const [showLibrary, setShowLibrary] = useState(false)
  const [nuevaRuta, setNuevaRuta] = useState({ ruta: '', titulo: '', contenido: '' })

  const catalog = useMemo(() => {
    const propias = getTareas()
    const nombres = new Set(catalogoRfef.map((t) => t.nombre))
    return [...catalogoRfef, ...propias.filter((t) => !nombres.has(t.nombre))]
  }, [])

  const references = useMemo(() => rankCatalog(config, catalog), [config, catalog])
  const generated = useMemo(() => buildTaskPrompt(config, library, references, org), [config, library, references, org])
  const prompt = editedPrompt ?? generated

  function set(field, value) {
    setConfig((c) => ({ ...c, [field]: value }))
    setEditedPrompt(null)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = prompt
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  function saveFavorite() {
    const nombre = window.prompt('Nombre para esta configuración', config.objetivo.slice(0, 50) || 'Configuración')
    if (!nombre) return
    setFavoritos(addGeneradorFavorito(nombre, config))
  }

  function persistLibrary(next) {
    setLibrary(next)
    onOrgChange?.(updateOrganizacion({ biblioteca: next }))
    setEditedPrompt(null)
  }

  const canGenerate = config.objetivo.trim().length > 0
  const [pegado, setPegado] = useState('')
  const [guardadoMsg, setGuardadoMsg] = useState('')

  // La respuesta de la IA vuelve a la biblioteca: una tarea por encabezado,
  // marcada como generada y con el objetivo y la fase de la configuración.
  function guardarEnBiblioteca(texto) {
    const tareas = dividirTareas(texto)
    const fase = FASES_JUEGO.find((f) => f.id === config.fase)?.label || ''
    tareas.forEach((t) => addTarea({ nombre: t.nombre, descripcion: t.texto, contenido: [fase, config.contenido].filter(Boolean).join(' · '), momento: 'Principal', origen: 'generador', objetivo: config.objetivo }))
    setGuardadoMsg(`${tareas.length} tarea${tareas.length === 1 ? '' : 's'} guardada${tareas.length === 1 ? '' : 's'} en Tareas → Biblioteca.`)
    setTimeout(() => setGuardadoMsg(''), 4000)
  }

  return (
    <div>
      <PageHeader
        icon={Wand2}
        title="Generador de tareas"
        hint="Configura la tarea, revisa el prompt y pégalo en tu IA. El prompt le indica las carpetas reales de tu disco y las fichas que más se parecen a lo que pides."
      />

      {favoritos.length > 0 && (
        <div className="favorites-bar">
          <Star size={14} />
          {favoritos.map((f) => (
            <span key={f.id} className="favorite-chip">
              <button type="button" onClick={() => { setConfig({ ...VACIO, ...f.config }); setEditedPrompt(null) }}>{f.nombre}</button>
              <button type="button" aria-label={`Borrar favorito ${f.nombre}`} onClick={() => window.confirm(`¿Borrar el favorito «${f.nombre}»?`) && setFavoritos(removeGeneradorFavorito(f.id))}>
                <Trash2 size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="generator">
        <section className="card generator__form">
          <h3 className="card-title">Configuración</h3>
          <div className="grid cols-2">
            <Field label="Objetivo principal *" wide>
              <textarea value={config.objetivo} onChange={(e) => set('objetivo', e.target.value)} placeholder="Ej. Mejorar la circulación en 4-0 para generar superioridad en el segundo palo" rows={2} />
            </Field>
            <Field label="Fase del juego">
              <select value={config.fase} onChange={(e) => set('fase', e.target.value)}>
                {FASES_JUEGO.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </Field>
            <Field label="Contenido técnico-táctico">
              <input value={config.contenido} onChange={(e) => set('contenido', e.target.value)} placeholder="Ej. fijación y cruce, bloqueo directo" />
            </Field>
            <Field label="Principio de juego">
              <input value={config.principio} onChange={(e) => set('principio', e.target.value)} placeholder="Ej. atacar el espacio que libera el pívot" />
            </Field>
            <Field label="Nº de jugadores">
              <input value={config.jugadores} onChange={(e) => set('jugadores', e.target.value)} placeholder="Ej. 4x4 + 2 comodines (12 en total)" />
            </Field>
            <Field label="Porteros">
              <input value={config.porteros} onChange={(e) => set('porteros', e.target.value)} placeholder="Ej. 2" />
            </Field>
            <Field label="Espacio">
              <input value={config.espacio} onChange={(e) => set('espacio', e.target.value)} placeholder="Ej. 28x20, media pista" />
            </Field>
            <Field label="Duración por tarea">
              <input value={config.duracion} onChange={(e) => set('duracion', e.target.value)} placeholder="Ej. 3 series de 4' con 1' de pausa" />
            </Field>
            <Field label="Material disponible">
              <input value={config.material} onChange={(e) => set('material', e.target.value)} placeholder="Ej. 2 porterías, conos, petos de 3 colores" />
            </Field>
            <Field label="Nivel">
              <input value={config.nivel} onChange={(e) => set('nivel', e.target.value)} placeholder="Ej. alto rendimiento, juvenil nacional" />
            </Field>
            <Field label="Categoría">
              <input value={config.categoria} onChange={(e) => set('categoria', e.target.value)} placeholder={org.equipo || 'Ej. Juvenil, Sénior, Cadete'} />
            </Field>
            <Field label="Intensidad">
              <select value={config.intensidad} onChange={(e) => set('intensidad', e.target.value)}>
                {OPCIONES.intensidad.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
            <Field label="Complejidad">
              <select value={config.complejidad} onChange={(e) => set('complejidad', e.target.value)}>
                {OPCIONES.complejidad.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
            <Field label="Contexto">
              <select value={config.contexto} onChange={(e) => set('contexto', e.target.value)}>
                <option value="">Sin especificar</option>
                {OPCIONES.contexto.map((o) => <option key={o}>{o}</option>)}
              </select>
            </Field>
            <Field label="Nº de tareas">
              <input type="number" min={1} max={10} value={config.numTareas} onChange={(e) => set('numTareas', e.target.value)} />
            </Field>
            <Field label="Condicionantes" wide>
              <textarea value={config.condicionantes} onChange={(e) => set('condicionantes', e.target.value)} rows={2} placeholder="Ej. gol solo tras pase al pívot; máximo 3 toques; el comodín no puede finalizar" />
            </Field>
          </div>
          <div className="row" style={{ gap: 8, justifyContent: 'space-between', marginTop: 4 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setConfig(VACIO); setEditedPrompt(null) }}><RotateCcw size={13} /> Vaciar</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={saveFavorite} disabled={!canGenerate}><Star size={13} /> Guardar como favorito</button>
          </div>
        </section>

        <section className="card generator__output">
          <div className="row spread">
            <h3 className="card-title" style={{ margin: 0 }}>Prompt</h3>
            <div className="row" style={{ gap: 8 }}>
              {editedPrompt != null && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditedPrompt(null)}>Descartar mis cambios</button>}
              <button type="button" className="btn btn-primary btn-sm" onClick={copy} disabled={!canGenerate}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </div>
          {!canGenerate && <p className="section-hint">Escribe al menos el objetivo para generar el prompt.</p>}
          <textarea
            className="prompt-editor"
            value={canGenerate ? prompt : ''}
            onChange={(e) => setEditedPrompt(e.target.value)}
            disabled={!canGenerate}
            aria-label="Prompt generado (editable)"
            spellCheck={false}
          />
          <p className="section-hint">Puedes editarlo aquí antes de copiarlo. Si cambias la configuración se vuelve a generar.</p>
          {canGenerate && <PreguntarAqui prompt={prompt} etiqueta="Generar aquí" onGuardarRespuesta={guardarEnBiblioteca} etiquetaGuardar="Guardar en la biblioteca" />}
          <details className="guardar-resultado">
            <summary>¿Usaste otra IA? Pega aquí su respuesta para guardarla en la biblioteca</summary>
            <textarea rows={5} value={pegado} onChange={(e) => setPegado(e.target.value)} placeholder="Pega la respuesta completa: si trae varias tareas con encabezados, se guardan por separado" />
            <button type="button" className="btn btn-secondary btn-sm" disabled={!pegado.trim()} onClick={() => { guardarEnBiblioteca(pegado); setPegado('') }}>Guardar en la biblioteca</button>
          </details>
          {guardadoMsg && <p className="asis-ok">{guardadoMsg}</p>}

          <div className="ref-tasks">
            <div className="ref-tasks__title"><FileText size={14} /> Fichas de referencia incluidas ({references.length})</div>
            {canGenerate && references.length === 0 && <p className="section-hint">Ninguna ficha coincide claramente; el prompt remite a las carpetas completas.</p>}
            <ul>
              {references.map((t) => (
                <li key={t.nombre}><strong>{t.nombre}</strong>{t.pdfFilename ? <span className="muted"> · {t.pdfFilename}</span> : <span className="muted"> · Tareas de la app</span>}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="row spread">
          <h3 className="card-title" style={{ margin: 0 }}><FolderOpen size={16} style={{ verticalAlign: -3 }} /> Biblioteca documental ({library.length} carpetas)</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowLibrary((s) => !s)}>{showLibrary ? 'Ocultar' : 'Ver y editar'}</button>
        </div>
        <p className="section-hint">Rutas comprobadas en este ordenador. Se citan en el prompt por orden de relevancia para la fase elegida.</p>
        {showLibrary && (
          <>
            <ul className="library-list">
              {orderLibrary(config, library).map((b) => (
                <li key={b.id}>
                  <div>
                    <code>{b.ruta}</code>
                    <strong> {b.titulo}</strong>
                    <p className="muted">{b.contenido}</p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Quitar ${b.titulo}`} onClick={() => window.confirm(`¿Quitar «${b.titulo}» de la biblioteca? (No borra ningún archivo del disco)`) && persistLibrary(library.filter((x) => x.id !== b.id))}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="grid cols-3" style={{ marginTop: 10 }}>
              <input value={nuevaRuta.ruta} onChange={(e) => setNuevaRuta({ ...nuevaRuta, ruta: e.target.value })} placeholder="Ruta (ej. D:\\Tareas\\Defensa)" aria-label="Ruta" />
              <input value={nuevaRuta.titulo} onChange={(e) => setNuevaRuta({ ...nuevaRuta, titulo: e.target.value })} placeholder="Título" aria-label="Título" />
              <input value={nuevaRuta.contenido} onChange={(e) => setNuevaRuta({ ...nuevaRuta, contenido: e.target.value })} placeholder="Qué contiene" aria-label="Contenido" />
            </div>
            <div className="row" style={{ gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.confirm('¿Volver a la biblioteca comprobada por defecto?') && persistLibrary(BIBLIOTECA_POR_DEFECTO)}>Restablecer</button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!nuevaRuta.ruta.trim() || !nuevaRuta.titulo.trim()}
                onClick={() => {
                  persistLibrary([...library, { id: uid(), ...nuevaRuta, fases: FASES_JUEGO.map((f) => f.id), prioridad: 2 }])
                  setNuevaRuta({ ruta: '', titulo: '', contenido: '' })
                }}
              >
                <Plus size={13} /> Añadir carpeta
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
