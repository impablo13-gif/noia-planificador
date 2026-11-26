import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Bot, UsersRound, ExternalLink, Search, Upload, Check, Home, Plane, X, Plus, Images, Shield, Flag } from 'lucide-react'
import { markSeeded, updateOrganizacion, saveTrainingRule, addOpponent, addMatch, addPlayer, addPreseasonTraining, saveFile, setClubCrestFileId } from '../db.js'
import { toISODate } from '../dateUtils.js'
import { reducirImagen } from '../imagenes.js'
import ShieldPhotoField from './ShieldPhotoField.jsx'
import PlayerAvatar from './PlayerAvatar.jsx'
import {
  FEDERACIONES, CATEGORIAS, TIPOS_EQUIPO, esSeleccion, federacionPorDefecto, aliasSeleccion, entrenosConcentraciones,
  enlaceBusqueda, temporadaActual, leerCalendarioTexto, leerCalendarioIcs, aDatosNexo, leerPlantilla, asignarImagenes,
} from '../configRapida.js'

const DIAS = [{ v: 1, l: 'L' }, { v: 2, l: 'M' }, { v: 3, l: 'X' }, { v: 4, l: 'J' }, { v: 5, l: 'V' }, { v: 6, l: 'S' }, { v: 0, l: 'D' }]
const claveJugador = (p) => `${p.dorsal}|${p.nombre}`

// Miniatura que sube una imagen al pulsarla (escudo o foto).
function ImagenMini({ fileId, onChange, escudo, titulo }) {
  const ref = useRef(null)
  async function elegir(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    onChange(await saveFile(await reducirImagen(f, { max: escudo ? 256 : 400, png: escudo })))
  }
  return (
    <button type="button" className="cr-mini" title={titulo} onClick={() => ref.current?.click()}>
      {fileId ? <PlayerAvatar fileId={fileId} size={escudo ? 'shield' : 'card'} /> : <span className="cr-mini__vacio">{escudo ? <Shield size={16} /> : <Upload size={14} />}</span>}
      <input ref={ref} type="file" accept="image/*" onChange={elegir} style={{ display: 'none' }} />
    </button>
  )
}

// Subir varias imágenes a la vez y repartirlas por el nombre del archivo.
function SubidaEnBloque({ candidatos, escudo, onAsignar, texto }) {
  const ref = useRef(null)
  const [aviso, setAviso] = useState('')
  async function elegir(e) {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!files.length) return
    const asign = asignarImagenes(files.map((f) => f.name), candidatos)
    const nuevos = {}
    for (const [i, clave] of Object.entries(asign)) nuevos[clave] = await saveFile(await reducirImagen(files[i], { max: escudo ? 256 : 400, png: escudo }))
    onAsignar(nuevos)
    const sinDueno = files.filter((_, i) => asign[i] == null).map((f) => f.name)
    setAviso(`${Object.keys(nuevos).length} asignadas.${sinDueno.length ? ` Sin asignar (renómbralas o súbelas una a una): ${sinDueno.join(', ')}` : ''}`)
  }
  return (
    <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => ref.current?.click()}><Images size={14} /> {texto}</button>
      <input ref={ref} type="file" accept="image/*" multiple onChange={elegir} style={{ display: 'none' }} />
      {aviso && <span className="muted" style={{ fontSize: 12.5 }}>{aviso}</span>}
    </div>
  )
}

// Cuestionario rápido para dejar un equipo nuevo (de club o una selección
// provincial, autonómica o nacional) listo en pocos minutos. Todo es
// opcional salvo el nombre y el equipo: lo demás se completa después.
export default function ConfiguracionRapida({ onListo, onAtras }) {
  const [paso, setPaso] = useState(0)
  const [d, setD] = useState({
    tipo: 'club', clubNombre: '', clubCorto: '', equipo: '', categoria: 'senior', temporada: temporadaActual(), pabellonNombre: '', pabellonDireccion: '', modoTrabajo: 'solo',
    federacion: '', webFederacion: '', competicion: '', grupo: '', alias: '',
    dias: [], hora: '19:00', lugar: '', cicloAmarillas: 5, maxConvocados: 12,
  })
  const [escudoId, setEscudoId] = useState(null)
  const [textoCal, setTextoCal] = useState('')
  const [partidos, setPartidos] = useState(null)
  const [escudosRivales, setEscudosRivales] = useState({})
  const [textoPlantilla, setTextoPlantilla] = useState('')
  const [fotos, setFotos] = useState({})
  const [concentraciones, setConcentraciones] = useState([{ desde: '', hasta: '', hora: '10:00', lugar: '' }])
  const [semanales, setSemanales] = useState(false)
  const icsRef = useRef(null)
  const set = (patch) => setD((x) => ({ ...x, ...patch }))
  const sel = esSeleccion(d.tipo)
  const fed = FEDERACIONES.find((f) => f.id === d.federacion)
  const opcionesLectura = { club: d.clubNombre, alias: [d.clubCorto, ...aliasSeleccion(d.tipo, fed), ...d.alias.split(',')].map((s) => s.trim()).filter(Boolean), temporada: d.temporada }
  const plantilla = useMemo(() => leerPlantilla(textoPlantilla), [textoPlantilla])
  const rivales = useMemo(() => [...new Set((partidos || []).map((p) => p.rival.trim()).filter(Boolean))], [partidos])
  const pasos = ['Equipo', 'Federación', 'Calendario', sel ? 'Concentraciones y plantilla' : 'Entrenos y plantilla']

  function cambiarTipo(tipo) {
    const f = federacionPorDefecto(tipo, d.federacion)
    const cat = esSeleccion(tipo) ? (CATEGORIAS.find((c) => c.id === d.categoria)?.seleccion ? d.categoria : 'absoluta') : (CATEGORIAS.find((c) => c.id === d.categoria)?.seleccion ? 'senior' : d.categoria)
    set({ tipo, federacion: f, webFederacion: f !== d.federacion ? (FEDERACIONES.find((x) => x.id === f)?.web || '') : d.webFederacion, categoria: cat, maxConvocados: CATEGORIAS.find((c) => c.id === cat)?.convocados || d.maxConvocados })
  }
  function leerTexto() { setPartidos(leerCalendarioTexto(textoCal, opcionesLectura)) }
  async function leerIcs(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (f) setPartidos(leerCalendarioIcs(await f.text(), opcionesLectura))
  }
  const cambiarPartido = (i, patch) => setPartidos((ps) => ps.map((p, k) => (k === i ? { ...p, ...patch } : p)))
  const cambiarConc = (i, patch) => setConcentraciones((cs) => cs.map((c, k) => (k === i ? { ...c, ...patch } : c)))

  function terminar() {
    const clubCorto = (d.clubCorto.trim() || d.clubNombre.trim().split(/\s+/).filter((w) => w.length > 2).map((w) => w[0]).join('').slice(0, 4)).toUpperCase()
    const cat = CATEGORIAS.find((c) => c.id === d.categoria)
    updateOrganizacion({
      tipoEquipo: d.tipo, clubNombre: d.clubNombre.trim(), clubCorto, equipo: d.equipo.trim(), equipoCorto: d.equipo.trim(), temporada: d.temporada.trim(), modoTrabajo: d.modoTrabajo,
      categoria: cat?.label || '', pabellonLocal: { nombre: d.pabellonNombre.trim(), direccion: d.pabellonDireccion.trim() },
      cicloAmarillas: Number(d.cicloAmarillas) || 5, maxConvocados: Number(d.maxConvocados) || 12,
      federacion: { id: d.federacion, nombre: fed?.nombre || '', web: d.webFederacion.trim() || fed?.web || '', competicion: d.competicion.trim(), grupo: d.grupo.trim() },
    })
    if (escudoId) setClubCrestFileId(escudoId)
    saveTrainingRule({ daysOfWeek: !sel || semanales ? d.dias : [], time: d.hora || '19:00', fromDate: toISODate(new Date()), toDate: '', ...(d.lugar.trim() ? { lugar: d.lugar.trim() } : {}) })
    if (sel) entrenosConcentraciones(concentraciones).forEach((t) => addPreseasonTraining(t))
    if (partidos?.length) {
      const { opponents, matches } = aDatosNexo(partidos, { equipo: d.equipo.trim(), competicion: sel ? 'Campeonato' : 'Liga', nombreCompeticion: d.competicion.trim() })
      opponents.forEach((o) => addOpponent({ ...o, shieldFileId: escudosRivales[o.name] || null }))
      matches.forEach((m) => addMatch(m))
    }
    plantilla.forEach((p) => addPlayer({ nombre: p.nombre, dorsal: p.dorsal, posicion: p.posicion, clubProcedencia: p.clubProcedencia || '', fotoFileId: fotos[claveJugador(p)] || null }))
    markSeeded()
    onListo()
  }

  const puedeSeguir = paso > 0 || (d.clubNombre.trim() && d.equipo.trim())
  return (
    <>
      <ol className="cr-pasos">
        {pasos.map((p, i) => <li key={p} className={i === paso ? 'is-actual' : i < paso ? 'is-hecho' : ''}><span>{i < paso ? <Check size={12} /> : i + 1}</span>{p}</li>)}
      </ol>

      {paso === 0 && (
        <>
          <label className="field__label">¿Qué equipo vas a llevar?</label>
          <div className="cr-tipos">
            {TIPOS_EQUIPO.map((t) => (
              <button key={t.id} type="button" className={`mode-option${d.tipo === t.id ? ' is-active' : ''}`} onClick={() => cambiarTipo(t.id)}>
                {esSeleccion(t.id) ? <Flag size={18} /> : <Shield size={18} />}<strong>{t.label}</strong><span>{t.ayuda}</span>
              </button>
            ))}
          </div>
          <div className="grid cols-2" style={{ marginTop: 10 }}>
            <div className="field"><label className="field__label">{sel ? 'Selección' : 'Club'}</label><input type="text" autoFocus value={d.clubNombre} onChange={(e) => set({ clubNombre: e.target.value })} placeholder={sel ? 'Ej. Selección Gallega' : 'Como aparece en la federación'} /></div>
            <div className="field"><label className="field__label">Siglas</label><input type="text" value={d.clubCorto} onChange={(e) => set({ clubCorto: e.target.value })} placeholder={sel ? 'Ej. GAL' : 'Se calculan solas si lo dejas vacío'} maxLength={5} /></div>
            <div className="field"><label className="field__label">{sel ? 'Combinado' : 'Equipo que entrenas'}</label><input type="text" value={d.equipo} onChange={(e) => set({ equipo: e.target.value })} placeholder={sel ? 'Ej. Sub-19 masculina' : 'Ej. Juvenil División de Honor'} /></div>
            <div className="field"><label className="field__label">Categoría</label>
              <select value={d.categoria} onChange={(e) => { const c = CATEGORIAS.find((x) => x.id === e.target.value); set({ categoria: e.target.value, maxConvocados: c?.convocados || d.maxConvocados }) }}>
                {[...CATEGORIAS].sort((a, b) => (sel ? Number(!!b.seleccion) - Number(!!a.seleccion) : Number(!!a.seleccion) - Number(!!b.seleccion))).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div className="field"><label className="field__label">Temporada</label><input type="text" value={d.temporada} onChange={(e) => set({ temporada: e.target.value })} /></div>
            <div className="field"><label className="field__label">{sel ? 'Sede habitual' : 'Pabellón'}</label><input type="text" value={d.pabellonNombre} onChange={(e) => set({ pabellonNombre: e.target.value })} placeholder="Opcional" /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label className="field__label">Dirección</label><input type="text" value={d.pabellonDireccion} onChange={(e) => set({ pabellonDireccion: e.target.value })} placeholder="Opcional: sale en los mensajes de convocatoria" /></div>
          </div>
          <label className="field__label" style={{ marginTop: 6 }}>Escudo (opcional)</label>
          <ShieldPhotoField fileId={escudoId} onChange={setEscudoId} label={sel ? 'Subir escudo de la federación' : 'Subir escudo del club'} />
          <label className="field__label" style={{ marginTop: 12 }}>¿Cómo es tu cuerpo técnico?</label>
          <div className="mode-picker">
            <button type="button" className={`mode-option${d.modoTrabajo === 'solo' ? ' is-active' : ''}`} onClick={() => set({ modoTrabajo: 'solo' })}><Bot size={20} /><strong>Lo llevo yo solo</strong><span>Los demás departamentos funcionan como asistentes virtuales.</span></button>
            <button type="button" className={`mode-option${d.modoTrabajo === 'equipo' ? ' is-active' : ''}`} onClick={() => set({ modoTrabajo: 'equipo' })}><UsersRound size={20} /><strong>Somos varias personas</strong><span>Cada uno con su perfil y su portada.</span></button>
          </div>
        </>
      )}

      {paso === 1 && (
        <>
          <p className="welcome__lead">{sel
            ? 'Elige la federación que organiza la selección y abre su web: ahí están las convocatorias y el calendario del campeonato. En el paso siguiente lo pegas y Nexo lo lee.'
            : 'Elige tu federación y abre su web: ahí tienes el calendario, la clasificación y los equipos de tu grupo. En el paso siguiente pegas el calendario y Nexo lo lee.'}</p>
          <div className="grid cols-2">
            <div className="field"><label className="field__label">Federación</label>
              <select value={d.federacion} onChange={(e) => { const f = FEDERACIONES.find((x) => x.id === e.target.value); set({ federacion: e.target.value, webFederacion: f?.web || '' }) }}>
                <option value="">— Elegir —</option>
                {FEDERACIONES.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </select>
            </div>
            <div className="field"><label className="field__label">Web de la federación</label><input type="text" value={d.webFederacion} onChange={(e) => set({ webFederacion: e.target.value })} placeholder="https://…" /></div>
            <div className="field"><label className="field__label">Competición</label><input type="text" value={d.competicion} onChange={(e) => set({ competicion: e.target.value })} placeholder={d.tipo === 'sel-nacional' ? 'Ej. Ronda principal / Europeo' : sel ? 'Ej. Campeonato de España de Selecciones Autonómicas' : 'Ej. División de Honor Juvenil'} /></div>
            <div className="field"><label className="field__label">{sel ? 'Fase / sede' : 'Grupo'}</label><input type="text" value={d.grupo} onChange={(e) => set({ grupo: e.target.value })} placeholder="Opcional" /></div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            {d.webFederacion && <a className="btn btn-primary btn-sm" href={d.webFederacion} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Abrir la web de la federación</a>}
            {d.federacion !== 'rfef' && <a className="btn btn-ghost btn-sm" href="https://rfef.es/es/competiciones" target="_blank" rel="noreferrer"><ExternalLink size={14} /> RFEF (nacional)</a>}
            {d.tipo === 'sel-nacional' && <a className="btn btn-ghost btn-sm" href="https://www.uefa.com" target="_blank" rel="noreferrer"><ExternalLink size={14} /> UEFA</a>}
            {d.tipo === 'sel-nacional' && <a className="btn btn-ghost btn-sm" href="https://www.fifa.com" target="_blank" rel="noreferrer"><ExternalLink size={14} /> FIFA</a>}
            <a className="btn btn-ghost btn-sm" href={enlaceBusqueda(fed, [d.competicion, d.grupo].filter(Boolean).join(' '), d.temporada)} target="_blank" rel="noreferrer"><Search size={14} /> Buscar el calendario de mi competición</a>
          </div>
          <p className="section-hint" style={{ marginTop: 10 }}>Nexo no entra solo en la web de la federación (los navegadores no lo permiten sin un servidor): tú la abres, copias y pegas. Si la dirección ha cambiado, corrígela arriba.</p>
        </>
      )}

      {paso === 2 && (
        <>
          <p className="welcome__lead">Pega el calendario tal como lo copias de la web o del PDF de la federación{sel ? ' (todos los partidos del campeonato o de la fase)' : ' (todas las jornadas, con fechas)'}. Nexo se queda con los partidos de tu equipo.</p>
          <textarea rows={7} value={textoCal} onChange={(e) => setTextoCal(e.target.value)} placeholder={sel ? 'Viernes 8 de enero\nGalicia - Asturias 10:00\n…' : 'Jornada 1 - 13/09/2026\nTu Club FS - Rival Uno 18:00\n…'} style={{ width: '100%', fontFamily: 'inherit' }} />
          <div className="grid cols-2" style={{ marginTop: 8 }}>
            <div className="field"><label className="field__label">Otros nombres de tu equipo en el calendario</label><input type="text" value={d.alias} onChange={(e) => set({ alias: e.target.value })} placeholder={sel && aliasSeleccion(d.tipo, fed).length ? `Ya busco «${aliasSeleccion(d.tipo, fed).join(', ')}». Añade otros separados por comas` : 'Separados por comas (si la federación lo escribe distinto)'} /></div>
            <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={leerTexto} disabled={!textoCal.trim()}>Leer calendario</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => icsRef.current?.click()}><Upload size={14} /> Subir .ics</button>
              <input ref={icsRef} type="file" accept=".ics,text/calendar" onChange={leerIcs} style={{ display: 'none' }} />
            </div>
          </div>
          {partidos && (partidos.length === 0
            ? <p className="aviso" style={{ marginTop: 10 }}>No he encontrado partidos de «{d.clubNombre}». Revisa que el nombre coincida con el de la federación o añade cómo lo escriben en «Otros nombres».</p>
            : (
              <>
                <div className="cr-partidos">
                  <p className="muted" style={{ fontSize: 13 }}>{partidos.length} partidos encontrados. Revisa y corrige lo que haga falta:</p>
                  {partidos.map((p, i) => (
                    <div key={`${p.fecha}-${i}`} className="cr-partido">
                      <span className="muted">{sel ? `P${i + 1}` : `J${p.jornada || i + 1}`}</span>
                      <input type="date" value={p.fecha || ''} onChange={(e) => cambiarPartido(i, { fecha: e.target.value })} />
                      <input type="time" value={p.hora || ''} onChange={(e) => cambiarPartido(i, { hora: e.target.value })} />
                      <button type="button" className="btn btn-ghost btn-sm" title="Cambiar casa/fuera" onClick={() => cambiarPartido(i, { isHome: !p.isHome })}>{p.isHome ? <><Home size={13} /> {sel ? 'Local' : 'Casa'}</> : <><Plane size={13} /> {sel ? 'Visit.' : 'Fuera'}</>}</button>
                      <input type="text" value={p.rival} onChange={(e) => cambiarPartido(i, { rival: e.target.value })} />
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Quitar" onClick={() => setPartidos((ps) => ps.filter((_, k) => k !== i))}><X size={13} /></button>
                    </div>
                  ))}
                </div>
                <label className="field__label" style={{ marginTop: 12 }}>Escudos de los rivales (opcional): pulsa cada uno o súbelos todos a la vez</label>
                <div className="cr-galeria">
                  {rivales.map((r) => (
                    <div key={r} className="cr-galeria__item">
                      <ImagenMini escudo fileId={escudosRivales[r]} titulo={`Escudo de ${r}`} onChange={(id) => setEscudosRivales((x) => ({ ...x, [r]: id }))} />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
                <SubidaEnBloque escudo texto="Subir varios escudos (se asignan por el nombre del archivo)" candidatos={rivales.map((r) => ({ clave: r, nombre: r }))} onAsignar={(n) => setEscudosRivales((x) => ({ ...x, ...n }))} />
              </>
            ))}
          <p className="section-hint" style={{ marginTop: 10 }}>¿Aún no hay calendario? Sáltate este paso y añádelo luego en Calendario.</p>
        </>
      )}

      {paso === 3 && (
        <>
          {sel && (
            <>
              <label className="field__label">Concentraciones / convocatorias</label>
              {concentraciones.map((c, i) => (
                <div key={i} className="cr-conc">
                  <input type="date" value={c.desde} onChange={(e) => cambiarConc(i, { desde: e.target.value })} aria-label="Desde" />
                  <input type="date" value={c.hasta} onChange={(e) => cambiarConc(i, { hasta: e.target.value })} aria-label="Hasta" />
                  <input type="time" value={c.hora} onChange={(e) => cambiarConc(i, { hora: e.target.value })} aria-label="Hora" />
                  <input type="text" value={c.lugar} onChange={(e) => cambiarConc(i, { lugar: e.target.value })} placeholder="Lugar" />
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Quitar" onClick={() => setConcentraciones((cs) => cs.filter((_, k) => k !== i))}><X size={13} /></button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConcentraciones((cs) => [...cs, { desde: '', hasta: '', hora: '10:00', lugar: '' }])}><Plus size={13} /> Añadir concentración</button>
              <p className="section-hint">Cada día de concentración aparece como entrenamiento en el calendario.</p>
              <label className="row" style={{ gap: 6, marginTop: 8, fontSize: 13.5 }}><input type="checkbox" checked={semanales} onChange={(e) => setSemanales(e.target.checked)} /> También entrenamos algún día fijo cada semana</label>
            </>
          )}
          {(!sel || semanales) && (
            <>
              <label className="field__label" style={{ marginTop: sel ? 8 : 0 }}>Días de entrenamiento</label>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {DIAS.map((x) => <button key={x.v} type="button" className={`cr-dia${d.dias.includes(x.v) ? ' is-on' : ''}`} onClick={() => set({ dias: d.dias.includes(x.v) ? d.dias.filter((v) => v !== x.v) : [...d.dias, x.v].sort() })}>{x.l}</button>)}
              </div>
            </>
          )}
          <div className="grid cols-2" style={{ marginTop: 8 }}>
            {(!sel || semanales) && <div className="field"><label className="field__label">Hora</label><input type="time" value={d.hora} onChange={(e) => set({ hora: e.target.value })} /></div>}
            {(!sel || semanales) && <div className="field"><label className="field__label">Lugar</label><input type="text" value={d.lugar} onChange={(e) => set({ lugar: e.target.value })} placeholder={d.pabellonNombre || 'Opcional'} /></div>}
            <div className="field"><label className="field__label">Convocados por partido</label><input type="number" min={5} max={20} value={d.maxConvocados} onChange={(e) => set({ maxConvocados: e.target.value })} /></div>
            <div className="field"><label className="field__label">Ciclo de amarillas (sanción)</label><input type="number" min={2} max={10} value={d.cicloAmarillas} onChange={(e) => set({ cicloAmarillas: e.target.value })} /></div>
          </div>
          <label className="field__label" style={{ marginTop: 6 }}>{sel ? 'Convocatoria (opcional): una línea por jugador, con su club entre paréntesis' : 'Plantilla (opcional): una línea por jugador'}</label>
          <textarea rows={6} value={textoPlantilla} onChange={(e) => setTextoPlantilla(e.target.value)} placeholder={sel ? '1 Nombre Apellido Portero (Club de origen)\n7 Nombre Apellido Ala (Club de origen)' : '1 Nombre Apellido Portero\n7 Nombre Apellido Ala\n10 Nombre Pívot'} style={{ width: '100%', fontFamily: 'inherit' }} />
          {plantilla.length > 0 && (
            <>
              <label className="field__label" style={{ marginTop: 8 }}>Fotos (opcional): pulsa cada jugador o súbelas todas a la vez</label>
              <div className="cr-galeria">
                {plantilla.map((p) => (
                  <div key={claveJugador(p)} className="cr-galeria__item">
                    <ImagenMini fileId={fotos[claveJugador(p)]} titulo={`Foto de ${p.nombre}`} onChange={(id) => setFotos((x) => ({ ...x, [claveJugador(p)]: id }))} />
                    <span>{p.dorsal ? `${p.dorsal} · ` : ''}{p.nombre}<small className="muted">{p.posicion}{p.clubProcedencia ? ` · ${p.clubProcedencia}` : ''}</small></span>
                  </div>
                ))}
              </div>
              <SubidaEnBloque texto="Subir varias fotos (por nombre o dorsal: «7.jpg», «nombre-apellido.jpg»)" candidatos={plantilla.map((p) => ({ clave: claveJugador(p), nombre: p.nombre, dorsal: p.dorsal }))} onAsignar={(n) => setFotos((x) => ({ ...x, ...n }))} />
            </>
          )}
        </>
      )}

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
        <button type="button" className="btn btn-ghost" onClick={() => (paso === 0 ? onAtras() : setPaso(paso - 1))}><ArrowLeft size={15} /> Atrás</button>
        <div className="row" style={{ gap: 8 }}>
          {paso > 0 && paso < pasos.length - 1 && <button type="button" className="btn btn-ghost" onClick={() => setPaso(paso + 1)}>Saltar</button>}
          {paso < pasos.length - 1
            ? <button type="button" className="btn btn-primary" disabled={!puedeSeguir} onClick={() => setPaso(paso + 1)}>Siguiente <ArrowRight size={15} /></button>
            : <button type="button" className="btn btn-primary" onClick={terminar}>Empezar <ArrowRight size={15} /></button>}
        </div>
      </div>
      {paso === 0 && <button type="button" className="link-btn" style={{ marginTop: 8 }} disabled={!puedeSeguir} onClick={terminar}>Prefiero empezar ya y configurarlo luego</button>}
    </>
  )
}
