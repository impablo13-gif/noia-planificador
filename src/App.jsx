import { Fragment, useEffect, useMemo, useState } from 'react'
import { Cloud, PenTool, Search, Settings, Sparkles } from 'lucide-react'
import CalendarView from './components/CalendarView.jsx'
import RosterView from './components/RosterView.jsx'
import OpponentsView from './components/OpponentsView.jsx'
import AssistantView from './components/AssistantView.jsx'
import MesocicloView from './components/MesocicloView.jsx'
import InjuriesView from './components/InjuriesView.jsx'
import EstadisticasView from './components/EstadisticasView.jsx'
import AsistenciaView from './components/AsistenciaView.jsx'
import BienestarView from './components/BienestarView.jsx'
import AnalisisView from './components/AnalisisView.jsx'
import ModeloJuegoView from './components/ModeloJuegoView.jsx'
import PlaybookView from './components/PlaybookView.jsx'
import TareasView from './components/TareasView.jsx'
import MercadoView from './components/MercadoView.jsx'
import OperacionesView from './components/OperacionesView.jsx'
import HerramientasView from './components/HerramientasView.jsx'
import GeneradorTareasView from './components/GeneradorTareasView.jsx'
import PizarraView from './components/PizarraView.jsx'
import AjustesView from './components/AjustesView.jsx'
import AsistentesView from './components/AsistentesView.jsx'
import EvaluacionesView from './components/EvaluacionesView.jsx'
import GlobalSearch from './components/GlobalSearch.jsx'
import RestrictedView from './components/RestrictedView.jsx'
import ProfileSwitcher from './components/ProfileSwitcher.jsx'
import QuickWhiteboardModal from './components/QuickWhiteboardModal.jsx'
import ClubCrest from './components/ClubCrest.jsx'
import { copiaAutomaticaSiToca } from './backup.js'
import BackupControls from './components/BackupControls.jsx'
import EquipoSelector from './components/EquipoSelector.jsx'
import { AccesoNube, ChipCuenta } from './components/CuentaNube.jsx'
import { iniciarAutoSyncRpe } from './rpeNube.js'
import { nubeDisponible, observarSesion, iniciarSincronizacion, alLlegarDatos } from './nube.js'
import { seedIfNeeded } from './seedData.js'
import { getOrganizacion, getPerfilActivo, setPerfilActivo, isSeeded, markSeeded, esSanitario, setPerspectiva, rolLabel } from './db.js'
import { espacioEsSeleccion } from './espacios.js'
import BienvenidaView from './components/BienvenidaView.jsx'
import { BRAND } from './brand.js'
import { NAV_GROUPS, ALL_SECTIONS, SUBSECCIONES, PADRE } from './navigation.js'
import { getUiPrefs, setUiPrefs, aplicarUi, aplicarMenu } from './uiPrefs.js'
import { menuEsencial, pestanasEsenciales, registrarUso, leerUso } from './menuAdaptativo.js'
import { acumularTiempo } from './ayudasEntrenador.js'
import BancoInteligenteView from './components/BancoInteligenteView.jsx'
import PreparacionFisicaView from './components/PreparacionFisicaView.jsx'
import SegundoEntrenadorView from './components/SegundoEntrenadorView.jsx'
import PlanVisualView from './components/PlanVisualView.jsx'
import { ProblemaSesionView, ActasLigaView, PortalJugadorView, TextosListosView, RutinaLunesView, SoloHoyView, TiempoView } from './components/AyudasEntrenador.jsx'
import { edicionActual, disponible, edicionMinima, filtrarNavegacion, filtrarSubsecciones } from './ediciones.js'
import JornadaView from './components/JornadaView.jsx'
import SesionesView from './components/SesionesView.jsx'
import ContenidosView from './components/ContenidosView.jsx'
import CronometroView from './components/CronometroView.jsx'
import MovimientosView from './components/MovimientosView.jsx'
import InformeView from './components/InformeView.jsx'
import PlantillaCentroView from './components/PlantillaCentroView.jsx'
import PlanRealView from './components/PlanRealView.jsx'
import RelacionesView from './components/RelacionesView.jsx'
import MemoriaView from './components/MemoriaView.jsx'
import ComparadorView from './components/ComparadorView.jsx'
import SemaforoCargaView from './components/SemaforoCargaView.jsx'
import ClipsView from './components/ClipsView.jsx'
import FichaRivalView from './components/FichaRivalView.jsx'
import MensajesView from './components/MensajesView.jsx'
import CesionesView from './components/CesionesView.jsx'
import DiarioView from './components/DiarioView.jsx'
import RevisionSemanalView from './components/RevisionSemanalView.jsx'
import RepartoMinutosView from './components/RepartoMinutosView.jsx'
import MaterialView from './components/MaterialView.jsx'
import AnalisisJuegoView from './components/AnalisisJuegoView.jsx'
import MicrocicloView from './components/MicrocicloView.jsx'
import LigaView from './components/LigaView.jsx'
import ClasificacionView from './components/ClasificacionView.jsx'
import CompetenciasView from './components/CompetenciasView.jsx'
import PrevencionView from './components/PrevencionView.jsx'
import TendenciasView from './components/TendenciasView.jsx'
import VideoPartidoView from './components/VideoPartidoView.jsx'
import { programarAvisosApp } from './components/AppDispositivos.jsx'
import InformesConstructorView from './components/InformesConstructorView.jsx'
import InformeGrupalView from './components/InformeGrupalView.jsx'
import DocumentosView from './components/DocumentosView.jsx'
import ImportarDocumentacionView from './components/ImportarDocumentacionView.jsx'
import PorterosView from './components/PorterosView.jsx'
import PistaView from './components/PistaView.jsx'
import MiNexoView from './components/MiNexoView.jsx'
import AsistenteCentral from './components/AsistenteCentral.jsx'
import AutomatizacionesView from './components/AutomatizacionesView.jsx'
import ProyectosView from './components/ProyectosView.jsx'
import SeleccionView from './components/SeleccionView.jsx'
import { ejecutarAutomatizaciones } from './automatizacionesRunner.js'
import { CampanaNotificaciones, avisarNavegador } from './components/Notificaciones.jsx'

const SECTION_IDS = new Set(ALL_SECTIONS.map((s) => s.id))

// La sección vive en la URL (#/plantilla): recargar ya no devuelve siempre a
// la portada y cada pantalla se puede guardar como favorito del navegador.
function sectionFromHash() {
  const id = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return SECTION_IDS.has(id) ? id : 'minexo'
}

function applyBrandColor(org) {
  const color = /^#[0-9a-f]{6}$/i.test(org.colorMarca || '') ? org.colorMarca : BRAND.accent
  document.documentElement.style.setProperty('--brand', color)
}

export default function App() {
  // Lazy initializer: corre de forma síncrona en el primer render, antes de
  // montar la primera vista, para que su primera lectura de datos ya
  // encuentre la semilla escrita (evita la carrera con useEffect).
  // En un navegador sin datos se muestra la bienvenida (empezar de cero,
  // restaurar copia o cargar el calendario incluido); con datos solo se
  // aplican las migraciones pendientes.
  const [listo, setListo] = useState(() => {
    if (!isSeeded() && espacioEsSeleccion()) markSeeded() // una selección empieza vacía: sin bienvenida de club
    if (!isSeeded()) return false
    seedIfNeeded()
    // Antes del primer render, para que Mi Nexo ya muestre lo que hayan creado.
    try {
      ejecutarAutomatizaciones()
    } catch {
      // Una automatización fallida no debe impedir abrir la app.
    }
    return true
  })
  const [tab, setTabState] = useState(sectionFromHash)
  const [org, setOrg] = useState(getOrganizacion)
  const [perfilVersion, setPerfilVersion] = useState(0)
  // Cuenta (opcional): undefined = comprobando, null = sin sesión.
  const [cuenta, setCuenta] = useState(nubeDisponible() ? undefined : null)
  const [sinCuenta, setSinCuenta] = useState(() => { try { return localStorage.getItem('nexo:sinCuenta') === '1' } catch { return false } })
  const [datosVersion, setDatosVersion] = useState(0)
  useEffect(() => {
    if (!nubeDisponible()) return undefined
    let off = () => {}
    observarSesion((u) => setCuenta(u)).then((f) => { off = f })
    return () => off()
  }, [])
  useEffect(() => {
    if (!cuenta) return undefined
    const off = alLlegarDatos(() => {
      setOrg(getOrganizacion())
      if (isSeeded()) setListo(true)
      setDatosVersion((v) => v + 1)
    })
    iniciarSincronizacion()
    return off
  }, [cuenta?.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  // El perfil depende de la organización (en modo entrenador único siempre es
  // el entrenador), así que se recalcula cuando cambia cualquiera de los dos.
  const perfil = useMemo(() => getPerfilActivo(), [org, perfilVersion])
  const [focusOpponentId, setFocusOpponentId] = useState(null)
  const [focusAnalisisProyectoId, setFocusAnalisisProyectoId] = useState(null)
  const [showWhiteboard, setShowWhiteboard] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showCentral, setShowCentral] = useState(false)
  const [notifVersion, setNotifVersion] = useState(0)
  const [ui, setUi] = useState(getUiPrefs)

  // Preferencias de interfaz del dispositivo: se aplican al arrancar, cuando
  // cambian en Ajustes y cuando el sistema cambia de claro a oscuro.
  // Copia diaria en carpeta, solo si el entrenador la activó (en segundo plano).
  useEffect(() => { copiaAutomaticaSiToca(); programarAvisosApp().catch(() => {}) }, [])
  useEffect(() => { iniciarAutoSyncRpe() }, [])
  // Uso de cada pantalla (solo en este dispositivo) para el menú esencial.
  useEffect(() => { registrarUso(tab) }, [tab])
  // Tiempo en cada sección (solo en este dispositivo; para «Dónde se va tu tiempo»).
  useEffect(() => {
    const inicio = Date.now()
    return () => {
      const seg = Math.min(1800, (Date.now() - inicio) / 1000)
      if (seg < 3 || document.hidden) return
      try {
        const hoyT = new Date().toISOString().slice(0, 10)
        localStorage.setItem('nexo:tiempoUso', JSON.stringify(acumularTiempo(JSON.parse(localStorage.getItem('nexo:tiempoUso') || '{}'), hoyT, tab, seg)))
      } catch { /* sin almacenamiento */ }
    }
  }, [tab])
  const [verMasMenu, setVerMasMenu] = useState(false)
  const [edicion, setEdicionState] = useState(edicionActual)
  useEffect(() => {
    const on = () => setEdicionState(edicionActual())
    window.addEventListener('nexo:edicion', on)
    return () => window.removeEventListener('nexo:edicion', on)
  }, [])
  const [verMasTabs, setVerMasTabs] = useState(false)
  useEffect(() => {
    aplicarUi(ui)
    const onUi = (e) => setUi(e.detail)
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const onMq = () => aplicarUi(getUiPrefs())
    window.addEventListener('nexo:ui', onUi)
    mq?.addEventListener?.('change', onMq)
    return () => {
      window.removeEventListener('nexo:ui', onUi)
      mq?.removeEventListener?.('change', onMq)
    }
  }, [ui])

  // Automatizaciones: cada 30 minutos y al volver a la pestaña.
  useEffect(() => {
    if (!listo) return undefined
    const correr = () => {
      try {
        ejecutarAutomatizaciones()
        avisarNavegador()
        setNotifVersion((v) => v + 1)
      } catch {
        // Silencioso: se reintenta en la siguiente pasada.
      }
    }
    correr()
    const id = setInterval(correr, 30 * 60 * 1000)
    const onVis = () => document.visibilityState === 'visible' && correr()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [listo])

  useEffect(() => {
    const onHash = () => setTabState(sectionFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    applyBrandColor(org)
    document.title = org.clubCorto ? `${BRAND.name} · ${org.clubCorto}` : BRAND.name
  }, [org])

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowSearch(true)
      }
      // Ctrl + J : asistente central.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        setShowCentral((v) => !v)
      }
      // Ctrl + . : apuntar algo en Mi Nexo desde cualquier pantalla.
      if ((e.ctrlKey || e.metaKey) && e.key === '.') {
        e.preventDefault()
        if (window.location.hash !== '#/minexo') window.location.hash = '/minexo'
        setTimeout(() => document.getElementById('captura-rapida')?.focus(), 80)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function setTab(id) {
    if (window.location.hash !== `#/${id}`) window.location.hash = `/${id}`
    setTabState(id)
    window.scrollTo({ top: 0 })
  }

  function changePerfil(next) {
    setPerfilActivo(next)
    setPerfilVersion((v) => v + 1)
  }

  function goToOpponent(opponentId) {
    setFocusOpponentId(opponentId)
    setTab('rivales')
  }

  function goToAnalisis(proyectoId) {
    setFocusAnalisisProyectoId(proyectoId)
    setTab('analisis')
  }

  if (nubeDisponible() && cuenta === undefined) return <div className="acceso"><p className="muted">Abriendo Nexo…</p></div>
  if (nubeDisponible() && cuenta === null && !sinCuenta) {
    return <AccesoNube onSinCuenta={() => { try { localStorage.setItem('nexo:sinCuenta', '1') } catch { /* nada */ } setSinCuenta(true) }} />
  }

  if (!listo) {
    return (
      <BienvenidaView
        onListo={() => {
          setOrg(getOrganizacion())
          setListo(true)
          window.location.hash = '/minexo'
        }}
      />
    )
  }

  const subtitle = [org.clubCorto || org.clubNombre, org.equipoCorto || org.equipo, org.temporada].filter(Boolean).join(' · ')

  return (
    <div className={`app-shell${tab === 'solo-hoy' ? ' app-shell--solo-hoy' : ''}`}>
      <aside className="app-sidebar">
        <div className="app-sidebar__brand">
          <ClubCrest fallback={org.clubCorto} />
          <div style={{ minWidth: 0 }}>
            <div className="app-header__title">{BRAND.name}</div>
            <div className="app-header__subtitle" title={org.clubNombre}>{subtitle || 'Configura tu organización'}</div>
          </div>
        </div>
        <EquipoSelector nombreActual={[org.equipoCorto || org.equipo, org.temporada].filter(Boolean).join(' · ')} />

        <button type="button" className="sidebar-search" onClick={() => setShowSearch(true)}>
          <Search size={14} />
          <span>Buscar</span>
          <kbd>Ctrl K</kbd>
        </button>

        <nav className="sidebar-nav" aria-label="Secciones">
          {(() => {
            const hoyMenu = new Date().toISOString().slice(0, 10)
            const base = aplicarMenu(filtrarNavegacion(NAV_GROUPS, edicion), ui.menu)
            const modo = ui.modoMenu === 'completo' ? null : menuEsencial(base, { uso: leerUso(), hoy: hoyMenu, actual: tab, padreActual: PADRE[tab] || '', fijadas: [...(ui.menu.fijadas || []), ...(ui.menu.favoritos || [])] })
            window.__nexoMenuMas = modo ? modo.mas : []
            return [
              ...(ui.menu.favoritos?.length ? [{ label: 'Favoritos', items: ui.menu.favoritos.map((id) => ALL_SECTIONS.find((s) => s.id === id)).filter(Boolean) }] : []),
              ...(modo ? modo.visibles : base),
              ...(modo && verMasMenu && modo.mas.length ? [{ label: 'Más secciones', items: modo.mas }] : []),
            ]
          })().map((g) => (
            <div key={g.label} className="sidebar-nav__group">
              <div className="sidebar-nav__group-label">{g.label}</div>
              {g.items.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  className={`sidebar-nav__item${tab === id || PADRE[tab] === id ? ' is-active' : ''}`}
                  aria-current={tab === id || PADRE[tab] === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          ))}
          {ui.modoMenu !== 'completo' && (window.__nexoMenuMas || []).length > 0 && (
            <button type="button" className="sidebar-nav__mas" onClick={() => setVerMasMenu((v) => !v)}>{verMasMenu ? 'Menos secciones' : `Más secciones (${window.__nexoMenuMas.length})`}</button>
          )}
          <button type="button" className="sidebar-nav__modo" onClick={() => setUiPrefs({ modoMenu: ui.modoMenu === 'completo' ? 'esencial' : 'completo' })} title="Esencial: lo básico y lo que has usado en el último mes; el resto a un clic">{ui.modoMenu === 'completo' ? 'Menú esencial' : 'Ver todo el menú'}</button>
        </nav>

        <div className="app-sidebar__footer">
          {!perfil.solo && <ProfileSwitcher perfil={perfil} staff={org.staff} onChange={changePerfil} />}
          {perfil.roles.length > 1 && (
            <label className="perspectiva" title="La perspectiva cambia lo que se prioriza (accesos, panel, asistente); los datos son los mismos">
              <span className="solo-badge__dot" />
              <span className="perspectiva__label">{perfil.solo ? 'Trabajo como' : 'Perspectiva'}</span>
              <select
                value={perfil.perspectiva}
                onChange={(e) => {
                  setPerspectiva(e.target.value)
                  setPerfilVersion((v) => v + 1)
                }}
                aria-label="Perspectiva de trabajo"
              >
                {perfil.roles.map((r) => <option key={r} value={r}>{rolLabel(r)}</option>)}
              </select>
            </label>
          )}
          <div className="sb-dock">
            <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => setShowWhiteboard(true)}>
              <PenTool size={14} />
              Pizarra rápida
            </button>
            <CampanaNotificaciones onNavigate={setTab} version={`${notifVersion}-${tab}`} />
            <button
              type="button"
              className={`btn btn-secondary btn-sm btn-icon${tab === 'ajustes' ? ' is-active' : ''}`}
              onClick={() => setTab('ajustes')}
              aria-label="Ajustes"
              title="Ajustes"
            >
              <Settings size={15} />
            </button>
          </div>
          {cuenta ? <ChipCuenta usuario={cuenta} /> : nubeDisponible() && <button type="button" className="sb-cuenta" onClick={() => { try { localStorage.removeItem('nexo:sinCuenta') } catch { /* nada */ } setSinCuenta(false) }} title="Con cuenta tienes los mismos datos en todos tus dispositivos"><Cloud size={14} /> Entrar con mi cuenta</button>}
          <BackupControls />
        </div>
      </aside>

      <div className="app-content">
        <main className="app-main" key={datosVersion}>
          {PADRE[tab] && (() => {
            const subs = filtrarSubsecciones(SUBSECCIONES, edicion)[PADRE[tab]] || []
            const r = ui.modoMenu === 'completo' ? { visibles: subs, mas: [] } : pestanasEsenciales(subs, { uso: leerUso(), hoy: new Date().toISOString().slice(0, 10), actual: tab, fijadas: ui.menu.fijadas || [] })
            return (
              <nav className="section-tabs" aria-label="Opciones de la sección">
                <span className="section-tabs__scroll">
                  {r.visibles.map(({ id, label, icon: Icon, grupo }, i) => (
                    <Fragment key={id}>
                    {grupo && grupo !== r.visibles[i - 1]?.grupo && <span className="section-tabs__grupo">{grupo}</span>}
                    <button type="button" className={`section-tab${tab === id ? ' is-active' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                      <Icon size={14} />
                      {label}
                    </button>
                    </Fragment>
                  ))}
                </span>
                {r.mas.length > 0 && (
                  <span className="section-tabs__mas">
                    <button type="button" className={`section-tab${verMasTabs ? ' is-active' : ''}`} onClick={() => setVerMasTabs((v) => !v)} aria-expanded={verMasTabs}>Más ({r.mas.length}) ▾</button>
                    {verMasTabs && (
                      <span className="section-tabs__menu" onMouseLeave={() => setVerMasTabs(false)}>
                        {r.mas.map(({ id, label, icon: Icon, grupo }, i) => (
                          <Fragment key={id}>
                            {grupo && grupo !== r.mas[i - 1]?.grupo && <span className="section-tabs__grupo section-tabs__grupo--menu">{grupo}</span>}
                            <button type="button" onClick={() => { setVerMasTabs(false); setTab(id) }}><Icon size={14} /> {label}</button>
                          </Fragment>
                        ))}
                      </span>
                    )}
                  </span>
                )}
              </nav>
            )
          })()}
          {!disponible(tab, edicion) && (
            <section className="card edicion-aviso">
              <h3 className="card-title">Disponible en la edición «{edicionMinima(tab).label}»</h3>
              <p className="muted">{edicionMinima(tab).texto}</p>
              <p className="muted" style={{ fontSize: 12.5 }}>Estás viendo la edición «{edicion.label}». Puedes cambiar la vista previa en Ajustes → Edición.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('minexo')}>Volver a Mi Nexo</button>
            </section>
          )}
          {disponible(tab, edicion) && <>
          {tab === 'minexo' && <MiNexoView onNavigate={setTab} />}
          {tab === 'hoy' && <OperacionesView perfil={perfil} org={org} onNavigate={setTab} onGoToRival={goToOpponent} />}
          {tab === 'asistentes' && <AsistentesView org={org} onNavigate={setTab} onOrgChange={setOrg} />}
          {tab === 'informes' && <InformesConstructorView />}
          {tab === 'informe-grupal' && <InformeGrupalView />}
          {tab === 'informes-periodo' && <InformeView org={org} />}
          {tab === 'relaciones' && <RelacionesView />}
          {tab === 'memoria' && <MemoriaView />}
          {tab === 'comparar' && <ComparadorView />}
          {tab === 'carga' && <SemaforoCargaView />}
          {tab === 'clips' && <ClipsView />}
          {tab === 'rival-ficha' && <FichaRivalView onNavigate={setTab} />}
          {tab === 'mensajes' && <MensajesView />}
          {tab === 'cesiones' && <CesionesView />}
          {tab === 'diario' && <DiarioView />}
          {tab === 'revision' && <RevisionSemanalView />}
          {tab === 'reparto' && <RepartoMinutosView />}
          {tab === 'material' && <MaterialView />}
          {tab === 'juego' && <AnalisisJuegoView />}
          {tab === 'microciclo' && <MicrocicloView />}
          {tab === 'liga' && <LigaView />}
          {tab === 'clasificacion' && <ClasificacionView />}
          {tab === 'competencias' && <CompetenciasView />}
          {tab === 'prevencion' && <PrevencionView />}
          {tab === 'tendencias' && <TendenciasView />}
          {tab === 'video-partido' && <VideoPartidoView />}
          {tab === 'plan-real' && <PlanRealView onNavigate={setTab} />}
          {tab === 'automatizaciones' && <AutomatizacionesView />}
          {tab === 'proyectos' && <ProyectosView />}
          {tab === 'seleccion' && <SeleccionView />}
          {tab === 'jornada' && <JornadaView org={org} onOrgChange={setOrg} />}
          {tab === 'calendario' && <CalendarView onGoToRival={goToOpponent} />}
          {tab === 'plantilla' && <PlantillaCentroView />}
          {tab === 'plantilla-gestion' && <RosterView />}
          {tab === 'movimientos' && <MovimientosView org={org} />}
          {tab === 'pista' && <PistaView onNavigate={setTab} />}
          {tab === 'porteros' && <PorterosView onNavigate={setTab} />}
          {tab === 'asistencia' && <AsistenciaView />}
          {tab === 'bienestar' && <BienestarView />}
          {tab === 'evaluaciones' && <EvaluacionesView />}
          {tab === 'lesiones' && (esSanitario(perfil) ? <InjuriesView /> : <RestrictedView onNavigate={setTab} />)}
          {tab === 'estadisticas' && <EstadisticasView />}
          {tab === 'analisis' && (
            <AnalisisView initialProyectoId={focusAnalisisProyectoId} onConsumeInitial={() => setFocusAnalisisProyectoId(null)} />
          )}
          {tab === 'rivales' && (
            <OpponentsView
              initialOpponentId={focusOpponentId}
              onConsumeInitial={() => setFocusOpponentId(null)}
              onGoToAnalisis={goToAnalisis}
            />
          )}
          {tab === 'modelo' && <ModeloJuegoView onNavigate={setTab} />}
          {tab === 'playbook' && <PlaybookView onNavigate={setTab} />}
          {tab === 'tareas' && <TareasView />}
          {tab === 'sesiones' && <SesionesView onNavigate={setTab} />}
          {tab === 'contenidos' && <ContenidosView onNavigate={setTab} />}
          {tab === 'mercado' && <MercadoView />}
          {tab === 'mesociclos' && <MesocicloView />}
          {tab === 'asistente' && <AssistantView />}
          {tab === 'herramientas' && <HerramientasView org={org} onNavigate={setTab} onOrgChange={setOrg} />}
          {tab === 'pizarra' && <PizarraView />}
          {tab === 'banco' && <BancoInteligenteView />}
          {tab === 'pf' && <PreparacionFisicaView />}
          {tab === 'segundo' && <SegundoEntrenadorView />}
          {tab === 'plan-visual' && <PlanVisualView />}
          {tab === 'problema' && <ProblemaSesionView />}
          {tab === 'actas' && <ActasLigaView />}
          {tab === 'portal' && <PortalJugadorView />}
          {tab === 'textos' && <TextosListosView />}
          {tab === 'lunes' && <RutinaLunesView />}
          {tab === 'solo-hoy' && <SoloHoyView />}
          {tab === 'tiempo' && <TiempoView />}
          {tab === 'cronometro' && <CronometroView />}
          {tab === 'documentos' && <DocumentosView onNavigate={setTab} />}
          {tab === 'importar-docs' && <ImportarDocumentacionView onNavigate={setTab} />}
          {tab === 'generador' && <GeneradorTareasView org={org} onOrgChange={setOrg} />}
          {tab === 'ajustes' && <AjustesView org={org} onChange={setOrg} perfil={perfil} onPerfilChange={changePerfil} />}
                  </>}
        </main>
      </div>

      {!showCentral && (
        <button type="button" className="central-fab" onClick={() => setShowCentral(true)} aria-label="Abrir asistente (Ctrl+J)" title="Asistente (Ctrl+J)">
          <Sparkles size={20} />
        </button>
      )}
      {showCentral && <AsistenteCentral seccion={tab} onClose={() => setShowCentral(false)} onNavigate={(id) => setTab(id)} />}
      {showWhiteboard && <QuickWhiteboardModal onClose={() => setShowWhiteboard(false)} />}
      {showSearch && (
        <GlobalSearch
          onClose={() => setShowSearch(false)}
          onNavigate={(id) => {
            setShowSearch(false)
            setTab(id)
          }}
          onGoToRival={(id) => {
            setShowSearch(false)
            goToOpponent(id)
          }}
        />
      )}
    </div>
  )
}
