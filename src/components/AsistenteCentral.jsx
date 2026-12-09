import { useEffect, useRef, useState } from 'react'
import { Sparkles, X, Send, Copy, Check, Brain, Trash2, Plus, CheckCircle2, Ban, StickyNote } from 'lucide-react'
import {
  getPerfilActivo, getPlayers, addPendiente, saveNota, addPlayerObservacion, getMemoria, saveMemoria, removeMemoria, TIPOS_MEMORIA,
} from '../db.js'
import { PERSPECTIVAS_IA, PETICIONES_RAPIDAS, detectarIntencion, parsearAcciones, construirPrompt, encontrarJugador, TIPOS_ACCION } from '../asistenteCentral.js'
import { respuestaDirecta, contextoCentral, memoriaParaPrompt } from '../asistenteDatos.js'
import { contextoAmplio, respuestaDatos, propuestaSemana } from '../asistenteConocimiento.js'
import { getTareas, saveSesion, uid } from '../db.js'
import { normalize } from '../searchIndex.js'
import { getIaConfig, iaActiva, saleDelDispositivo, preguntar, describirMotor } from '../ia.js'
import { ALL_SECTIONS } from '../navigation.js'
import { toISODate } from '../dateUtils.js'

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

function describirAccion(a) {
  if (a.tipo === 'crear_sesiones') return `${a.dias.length} sesión(es): ${a.dias.map((d) => d.fecha).join(', ')}${a.gestionCargas ? ` · ${a.gestionCargas}` : ''}`
  if (a.tipo === 'crear_sesion') return `${a.fecha || 'sin fecha'} · ${a.titulo || a.objetivo || 'Sesión'}${a.tareas?.length ? ` · ${a.tareas.length} tareas` : ''}`
  if (a.tipo === 'abrir') return a.seccion
  if (a.tipo === 'crear_tarea') return `${a.titulo}${a.fecha ? ` · ${a.fecha}` : ''}${a.prioridad ? ` · prioridad ${a.prioridad}` : ''}`
  if (a.tipo === 'crear_observacion') return `${a.jugador}: ${a.texto}`
  return a.texto
}

// Asistente central: disponible desde cualquier pantalla. Responde al
// momento lo habitual con los datos de la app; para lo demás usa la IA
// configurada (o prepara la consulta para copiarla). Las acciones que
// proponga la IA solo se ejecutan si el usuario las confirma.
export default function AsistenteCentral({ seccion, onClose, onNavigate }) {
  const perfil = getPerfilActivo()
  const [perspectivas, setPerspectivas] = useState(() => [PERSPECTIVAS_IA.some((p) => p.id === perfil.perspectiva) ? perfil.perspectiva : 'entrenador'])
  const [pregunta, setPregunta] = useState('')
  const [hilo, setHilo] = useState([])
  const [cargando, setCargando] = useState(false)
  const [verMemoria, setVerMemoria] = useState(false)
  const [memoria, setMemoria] = useState(getMemoria)
  const [nuevaMem, setNuevaMem] = useState({ texto: '', tipo: 'criterio' })
  const [copied, setCopied] = useState(false)
  const cfg = getIaConfig()
  const inputRef = useRef(null)
  const ctrl = useRef(null)
  const seccionLabel = ALL_SECTIONS.find((s) => s.id === seccion)?.label || ''

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function promptActual(texto) {
    const { memoria: mem, decisiones } = memoriaParaPrompt()
    // Contexto de todo Nexo elegido según la pregunta + el de la perspectiva.
    const contexto = [contextoAmplio(texto), contextoCentral(perspectivas)].filter(Boolean).join('\n').slice(0, 5000)
    return construirPrompt({ perspectivas, pregunta: texto, contexto, memoria: mem, decisiones, seccion: seccionLabel, hoyISO: toISODate(new Date()) })
  }

  async function enviar(textoForzado) {
    const texto = (textoForzado ?? pregunta).trim()
    if (!texto) return
    setPregunta('')
    const tn = normalize(texto)
    if (/(preparame|prepara|planifica|organiza)( me)? la semana|semana con menos carga/.test(tn)) {
      const p = propuestaSemana(texto)
      const id = Date.now()
      setHilo((h) => [...h, { id, pregunta: texto, respuesta: p.texto, directa: true, acciones: p.acciones.map((a, i) => ({ ...a, _id: `${id}-${i}`, estado: 'propuesta' })) }])
      return
    }
    const datos = respuestaDatos(texto)
    if (datos) {
      setHilo((h) => [...h, { id: Date.now(), pregunta: texto, respuesta: `${datos}\n\n[Datos de Nexo]`, directa: true, acciones: [] }])
      return
    }
    const intencion = detectarIntencion(texto)
    if (intencion) {
      setHilo((h) => [...h, { id: Date.now(), pregunta: texto, respuesta: respuestaDirecta(intencion), directa: true, acciones: [] }])
      return
    }
    const prompt = promptActual(texto)
    if (!iaActiva(cfg)) {
      setHilo((h) => [...h, { id: Date.now(), pregunta: texto, respuesta: '', prompt, sinIa: true, acciones: [] }])
      return
    }
    if (saleDelDispositivo(cfg) && !window.confirm('La consulta, con los datos del equipo que incluye, se enviará al servicio externo configurado. ¿Continuar?')) return
    const id = Date.now()
    setHilo((h) => [...h, { id, pregunta: texto, respuesta: '', acciones: [], prompt }])
    setCargando(true)
    ctrl.current = new AbortController()
    try {
      const final = await preguntar(prompt, {
        tarea: 'asistente',
        signal: ctrl.current.signal,
        onToken: (t) => setHilo((h) => h.map((x) => (x.id === id ? { ...x, respuesta: t } : x))),
        onProgreso: (p) => setHilo((h) => h.map((x) => (x.id === id ? { ...x, progreso: p.texto } : x))),
      })
      const { texto: limpio, acciones } = parsearAcciones(final)
      setHilo((h) => h.map((x) => (x.id === id ? { ...x, respuesta: limpio, acciones: acciones.map((a, i) => ({ ...a, _id: `${id}-${i}`, estado: 'propuesta' })), progreso: null } : x)))
    } catch (e) {
      setHilo((h) => h.map((x) => (x.id === id ? { ...x, error: e.message || String(e), progreso: null } : x)))
    } finally {
      setCargando(false)
    }
  }

  function ejecutar(itemId, accion) {
    let resultado = 'hecha'
    let detalle = ''
    const bloquesDe = (ids) => ids.map((tid) => getTareas().find((t) => t.id === tid || normalize(t.nombre) === normalize(tid))).filter(Boolean).map((t) => ({ id: uid(), nombre: t.nombre, tareaId: t.id, minutos: t.duracion || '', contenido: t.contenido || '', momento: t.momento || 'Principal', objetivo: t.objetivo || '', espacio: t.espacio || '', equipos: '', pautas: t.pautas?.length ? t.pautas : String(t.descripcion || '').split('\n').filter(Boolean), observaciones: '' }))
    if (accion.tipo === 'crear_sesiones') {
      accion.dias.forEach((d) => saveSesion({ fecha: d.fecha, hora: d.hora || '', estado: 'planificada', faseCarga: d.fase, objetivo: accion.foco || '', titulo: `${d.faseLabel}${accion.foco ? ` · ${accion.foco}` : ''}`, contenidos: [], etiquetas: [], observaciones: '', valoracion: '', duracion: '', gestionCargas: accion.gestionCargas || '', bloques: bloquesDe(d.tareas) }))
      detalle = 'Creadas en Tareas → Sesiones.'
    } else if (accion.tipo === 'crear_sesion') {
      saveSesion({ fecha: /^\d{4}-\d{2}-\d{2}$/.test(accion.fecha || '') ? accion.fecha : '', plantilla: !/^\d{4}-\d{2}-\d{2}$/.test(accion.fecha || ''), estado: 'planificada', titulo: accion.titulo || '', objetivo: accion.objetivo || '', contenidos: [], etiquetas: [], observaciones: '', valoracion: '', duracion: '', bloques: bloquesDe(accion.tareas || []) })
      detalle = 'Creada en Tareas → Sesiones.'
    } else if (accion.tipo === 'abrir') {
      if (ALL_SECTIONS.some((s) => s.id === accion.seccion)) onNavigate?.(accion.seccion)
      else { resultado = 'error'; detalle = 'No existe esa pantalla.' }
    } else if (accion.tipo === 'crear_tarea') addPendiente({ titulo: accion.titulo || 'Tarea', fecha: /^\d{4}-\d{2}-\d{2}$/.test(accion.fecha || '') ? accion.fecha : '', prioridad: ['alta', 'media', 'baja'].includes(accion.prioridad) ? accion.prioridad : 'media', origen: 'ia' })
    else if (accion.tipo === 'crear_nota') saveNota({ texto: accion.texto, titulo: (accion.texto || '').slice(0, 80), tipo: 'nota' })
    else if (accion.tipo === 'crear_decision') saveNota({ texto: accion.texto, titulo: (accion.texto || '').slice(0, 80), tipo: 'decision' })
    else if (accion.tipo === 'crear_observacion') {
      const p = encontrarJugador(getPlayers(), accion.jugador)
      if (p) addPlayerObservacion(p.id, { texto: accion.texto, area: accion.area || 'General', visibilidad: 'cuerpo_tecnico' })
      else {
        resultado = 'error'
        detalle = `No encuentro a «${accion.jugador}» en la plantilla.`
      }
    }
    setHilo((h) => h.map((x) => (x.id === itemId ? { ...x, acciones: x.acciones.map((a) => (a._id === accion._id ? { ...a, estado: resultado, detalle } : a)) } : x)))
  }

  function descartar(itemId, accion) {
    setHilo((h) => h.map((x) => (x.id === itemId ? { ...x, acciones: x.acciones.map((a) => (a._id === accion._id ? { ...a, estado: 'descartada' } : a)) } : x)))
  }

  const togglePerspectiva = (id) => setPerspectivas((ps) => (ps.includes(id) ? (ps.length > 1 ? ps.filter((x) => x !== id) : ps) : [...ps, id]))
  const rapidas = [...new Set(perspectivas.flatMap((p) => PETICIONES_RAPIDAS[p] || []))].slice(0, 6)

  return (
    <aside className="central" role="dialog" aria-label="Asistente de Nexo">
      <header className="central__head">
        <div className="central__title"><Sparkles size={17} /> Asistente</div>
        <span className="muted central__motor">{iaActiva(cfg) ? describirMotor(cfg) : 'Sin IA integrada: respuestas con datos y consultas para copiar'}</span>
        <button type="button" className={`btn btn-ghost btn-sm${verMemoria ? ' is-active' : ''}`} onClick={() => setVerMemoria((v) => !v)} title="Memoria de trabajo"><Brain size={14} /> Memoria ({memoria.length})</button>
        <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onClose} aria-label="Cerrar asistente"><X size={16} /></button>
      </header>

      <div className="central__persp">
        {PERSPECTIVAS_IA.map((p) => (
          <button key={p.id} type="button" className={`chip chip--xs${perspectivas.includes(p.id) ? ' is-active' : ''}`} aria-pressed={perspectivas.includes(p.id)} onClick={() => togglePerspectiva(p.id)} title={p.foco}>{p.label}</button>
        ))}
      </div>

      {verMemoria && (
        <section className="central__memoria">
          <p className="section-hint" style={{ margin: 0 }}>Lo que el asistente debe tener siempre en cuenta. Va en cada consulta junto con tus decisiones registradas.</p>
          <ul>
            {memoria.map((m) => (
              <li key={m.id}>
                <span className="tag-soft">{TIPOS_MEMORIA.find((t) => t.id === m.tipo)?.label}</span>
                <span style={{ flex: 1 }}>{m.texto}</span>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setMemoria(removeMemoria(m.id))} aria-label="Borrar de la memoria"><Trash2 size={12} /></button>
              </li>
            ))}
          </ul>
          <form className="row" style={{ gap: 6 }} onSubmit={(e) => { e.preventDefault(); if (nuevaMem.texto.trim()) { setMemoria(saveMemoria({ ...nuevaMem, texto: nuevaMem.texto.trim() })); setNuevaMem({ ...nuevaMem, texto: '' }) } }}>
            <select value={nuevaMem.tipo} onChange={(e) => setNuevaMem({ ...nuevaMem, tipo: e.target.value })} style={{ width: 'auto' }} aria-label="Tipo">
              {TIPOS_MEMORIA.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            <input type="text" value={nuevaMem.texto} onChange={(e) => setNuevaMem({ ...nuevaMem, texto: e.target.value })} placeholder="Ej. Llamamos «salida 3» a la salida con el cierre incrustado" style={{ flex: 1 }} />
            <button type="submit" className="btn btn-secondary btn-sm btn-icon" aria-label="Añadir a la memoria"><Plus size={13} /></button>
          </form>
        </section>
      )}

      <div className="central__hilo">
        {hilo.length === 0 && (
          <div className="central__vacio">
            <p className="muted">Pregunta en lenguaje natural. Lo habitual se responde al momento con los datos de la app.</p>
            <div className="central__rapidas">
              {rapidas.map((r) => <button key={r} type="button" className="mini-chip" onClick={() => enviar(r)}>{r}</button>)}
            </div>
          </div>
        )}
        {hilo.map((x) => (
          <div key={x.id} className="central__turno">
            <div className="central__q">{x.pregunta}</div>
            {x.directa && <div className="central__a"><span className="tag-soft">Respuesta inmediata con datos de Nexo</span><pre>{x.respuesta}</pre></div>}
            {x.sinIa && (
              <div className="central__a">
                <p>No hay IA integrada configurada (Ajustes → Inteligencia artificial). He preparado la consulta con el contexto real del equipo para pegarla en tu IA:</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await copiar(x.prompt); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? <Check size={13} /> : <Copy size={13} />} Copiar consulta</button>
              </div>
            )}
            {!x.directa && !x.sinIa && (
              <div className="central__a">
                {x.progreso && <span className="muted" style={{ fontSize: 12 }}>{x.progreso}</span>}
                {!x.respuesta && !x.error && !x.progreso && <span className="muted">Pensando…</span>}
                {x.respuesta && <pre>{x.respuesta}</pre>}
                {x.error && <p className="aviso aviso--alta" style={{ margin: 0 }}>{x.error}</p>}
                {x.respuesta && !cargando && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => saveNota({ texto: `${x.pregunta}\n\n${x.respuesta}`, titulo: x.pregunta.slice(0, 80), tipo: 'nota' }) && setHilo((h) => h.map((y) => (y.id === x.id ? { ...y, guardada: true } : y)))} disabled={x.guardada}>
                    <StickyNote size={13} /> {x.guardada ? 'Guardada en notas' : 'Guardar como nota'}
                  </button>
                )}
              </div>
            )}
            {x.acciones?.length > 0 && (
              <ul className="central__acciones">
                {x.acciones.map((a) => (
                  <li key={a._id} className={`accion accion--${a.estado}`}>
                    <div><strong>{TIPOS_ACCION[a.tipo]}</strong><span>{describirAccion(a)}</span>{a.detalle && <span className="low-text">{a.detalle}</span>}</div>
                    {a.estado === 'propuesta' ? (
                      <span className="row" style={{ gap: 4 }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => ejecutar(x.id, a)}><CheckCircle2 size={13} /> Confirmar</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => descartar(x.id, a)}><Ban size={13} /> Descartar</button>
                      </span>
                    ) : (
                      <span className="muted" style={{ fontSize: 12 }}>{a.estado === 'hecha' ? 'Hecho' : a.estado === 'error' ? 'No se pudo' : 'Descartada'}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <form className="central__input" onSubmit={(e) => { e.preventDefault(); enviar() }}>
        <textarea
          ref={inputRef}
          rows={2}
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }}
          placeholder="Pregunta o pide algo… (Intro para enviar)"
          aria-label="Pregunta al asistente"
        />
        {cargando ? (
          <button type="button" className="btn btn-secondary btn-icon" onClick={() => ctrl.current?.abort()} aria-label="Parar"><X size={16} /></button>
        ) : (
          <button type="submit" className="btn btn-primary btn-icon" disabled={!pregunta.trim()} aria-label="Enviar"><Send size={16} /></button>
        )}
      </form>
      <button type="button" className="central__link btn btn-ghost btn-sm" onClick={() => onNavigate('minexo')}>Ver tareas y notas en Mi Nexo</button>
    </aside>
  )
}
