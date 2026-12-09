import { useMemo, useState } from 'react'
import { Zap, RefreshCw, X } from 'lucide-react'
import { getTareas, getSesiones, getMatches, getPlayers, getInjuries, disponibilidadDe, uid, getOrganizacion } from '../db.js'
import { FASES_CARGA, faseSugerida, CONTENIDOS_BASE } from '../sesionesEngine.js'
import { proponerSesion, adaptarTarea } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'

function diasEntre(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

// Sesión en un minuto: propone tareas de tu biblioteca según la fase de
// carga del día, el foco del último post-partido, lo poco trabajado y los
// disponibles. La aceptas (se abre en el editor), pides otra o la ignoras.
export default function SesionMinuto({ onAceptar, onCerrar }) {
  const hoy = toISODate(new Date())
  const ctx = useMemo(() => {
    const ms = getMatches().map((m) => m.date).sort()
    const prox = ms.find((d) => d >= hoy)
    const prev = [...ms].reverse().find((d) => d < hoy)
    const org = getOrganizacion()
    const inj = getInjuries()
    const players = getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo).filter((p) => disponibilidadDe(p.id, inj).estado !== 'no_disponible')
    const foco = [...getMatches()].sort((a, b) => a.date.localeCompare(b.date)).reverse().find((m) => m.debrief?.foco?.trim())?.debrief.foco || ''
    return { fase: faseSugerida(prox ? diasEntre(hoy, prox) : null, prev ? diasEntre(prev, hoy) : null), disponibles: players.filter((p) => p.posicion !== 'Portero').length, porteros: players.filter((p) => p.posicion === 'Portero').length, foco }
  }, [hoy])
  const [fecha, setFecha] = useState(hoy)
  const [fase, setFase] = useState(ctx.fase)
  const [foco, setFoco] = useState(ctx.foco)
  const [disp, setDisp] = useState(ctx.disponibles)
  const [porteros, setPorteros] = useState(ctx.porteros)
  const [semilla, setSemilla] = useState(0)
  const tareas = useMemo(() => getTareas(), [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const prop = useMemo(() => proponerSesion({ tareas, sesiones: getSesiones(), fecha, faseCarga: fase, foco, disponibles: disp, porteros }), [tareas, fecha, fase, foco, disp, porteros, semilla])

  function aceptar() {
    onAceptar({
      fecha, estado: 'planificada', faseCarga: fase, objetivo: foco, titulo: `${FASES_CARGA.find((f) => f.id === fase)?.label || 'Sesión'}${foco ? ` · ${foco}` : ''}`,
      contenidos: [...new Set(prop.tareas.map((t) => t.contenido).filter(Boolean))], etiquetas: [], observaciones: '', valoracion: '', duracion: '',
      bloques: prop.tareas.map((t) => ({ id: uid(), nombre: t.nombre, tareaId: t.id, minutos: t.duracion || '', contenido: t.contenido || '', momento: t.momento || 'Principal', objetivo: t.objetivo || '', espacio: t.espacio || '', equipos: '', pautas: t.pautas?.length ? t.pautas : String(t.descripcion || '').split('\n').filter(Boolean), observaciones: '' })),
    })
  }

  return (
    <section className="card sesion-editor">
      <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}><Zap size={15} style={{ verticalAlign: -2 }} /> Sesión en un minuto</h3><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onCerrar} aria-label="Cerrar"><X size={14} /></button></div>
      <div className="grid cols-3" style={{ marginTop: 8 }}>
        <div className="field"><label className="field__label">Fecha</label><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
        <div className="field"><label className="field__label">Fase de carga</label><select value={fase} onChange={(e) => setFase(e.target.value)}>{FASES_CARGA.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></div>
        <div className="field"><label className="field__label">Foco</label><input value={foco} onChange={(e) => setFoco(e.target.value)} placeholder="Del último post-partido" /></div>
        <div className="field"><label className="field__label">Jugadores de campo</label><input type="number" min={0} value={disp} onChange={(e) => setDisp(Number(e.target.value))} /></div>
        <div className="field"><label className="field__label">Porteros</label><input type="number" min={0} value={porteros} onChange={(e) => setPorteros(Number(e.target.value))} /></div>
      </div>
      {tareas.length < 4 ? <p className="ops-empty">Con tu biblioteca de tareas cargada (Tareas o Importar documentación) Nexo puede proponerte sesiones.</p> : (
        <>
          {prop.motivo && <p className="muted" style={{ fontSize: 12.5 }}>Teniendo en cuenta: {prop.motivo}</p>}
          <ol className="minuto-lista">
            {prop.tareas.map((t) => (
              <li key={t.id}>
                <strong>{t.nombre}</strong> <span className="muted">{t.momento}{t.duracion ? ` · ${t.duracion}'` : ''}{t.contenido ? ` · ${CONTENIDOS_BASE.find((c) => c.id === t.contenido)?.label || t.contenido}` : ''}</span>
                {adaptarTarea(t, { disponibles: disp + porteros, porteros }).filter((c) => c !== 'Encaja con los disponibles.').map((c) => <span key={c} className="minuto-ajuste">↳ {c}</span>)}
              </li>
            ))}
          </ol>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSemilla((s) => s + 1)}><RefreshCw size={13} /> Otra propuesta</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={aceptar} disabled={!prop.tareas.length}>Usar y retocar</button>
          </div>
        </>
      )}
    </section>
  )
}

// Ajuste sobre la marcha para la sesión de hoy (Modo pista).
export function AdaptarHoy({ sesion, presentes, porteros }) {
  const tareas = getTareas()
  const bloques = (sesion?.bloques || []).map((b) => ({ b, t: { ...tareas.find((x) => x.id === b.tareaId), ...b, jugadores: b.jugadores || tareas.find((x) => x.id === b.tareaId)?.jugadores } }))
  const consejos = bloques.map(({ b, t }) => ({ b, c: adaptarTarea(t, { disponibles: presentes, porteros }).filter((x) => x !== 'Encaja con los disponibles.') })).filter((x) => x.c.length)
  if (!consejos.length) return null
  return (
    <div className="aviso" style={{ marginTop: 8 }}>
      <div className="aviso__body">
        <strong>Con {presentes} presentes ({porteros} portero{porteros === 1 ? '' : 's'}) — ajustes sugeridos</strong>
        <ul className="sheet-list">{consejos.map(({ b, c }) => <li key={b.id}><strong>{b.nombre}:</strong> {c.join(' ')}</li>)}</ul>
      </div>
    </div>
  )
}
