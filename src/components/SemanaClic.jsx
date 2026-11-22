import { useMemo, useState } from 'react'
import { CalendarCheck2, X, RefreshCw } from 'lucide-react'
import { getTareas, getSesiones, saveSesion, getMatches, getDiario, getPlayers, getInjuries, disponibilidadDe, uid, getOrganizacion } from '../db.js'
import { getEventsInRange } from '../eventsEngine.js'
import { addDays } from '../dateUtils.js'
import { semanaEnUnClic, focoActual } from '../utilidades.js'
import { diaMicrociclo } from '../futsalPro.js'
import { FASES_CARGA } from '../sesionesEngine.js'
import { fechaLarga } from '../matchday.js'
import { datosStaff, semaforo } from './staffDatos.js'

// Semana en un clic: una propuesta de sesión para cada entreno de los
// próximos 7 días que aún no tiene sesión, con el foco de la semana y los
// avisos de carga. Se aceptan todas, una a una, o ninguna.
export default function SemanaClic({ onHecho, onCerrar }) {
  const [semilla, setSemilla] = useState(0)
  const [quitar, setQuitar] = useState([])
  const ctx = useMemo(() => {
    const hoy = new Date()
    hoy.setHours(0, 0, 0, 0)
    const ev = getEventsInRange(hoy, addDays(hoy, 7))
    const entrenos = Object.entries(ev).flatMap(([iso, d]) => d.trainings.filter((t) => !t.cancelled).map((t) => ({ fecha: iso, hora: t.time })))
    const org = getOrganizacion()
    const inj = getInjuries()
    const players = getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo).filter((p) => disponibilidadDe(p.id, inj).estado !== 'no_disponible')
    const d = datosStaff()
    return {
      entrenos, foco: focoActual(getMatches(), getDiario()), fechasPartido: getMatches().map((m) => m.date),
      disponibles: players.filter((p) => p.posicion !== 'Portero').length, porteros: players.filter((p) => p.posicion === 'Portero').length,
      cargados: semaforo(d).filter((f) => f.nivel === 'muy_alto' || f.nivel === 'alto').map((f) => f.player.nombre),
    }
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const micro = getOrganizacion().microciclo
  const dias = useMemo(() => semanaEnUnClic({ ...ctx, sesiones: getSesiones(), tareas: getTareas() }).map((d) => {
    const md = micro ? diaMicrociclo(d.fecha, ctx.fechasPartido) : null
    const ref = md && micro[md]
    return ref ? { ...d, md, fase: ref.fase || d.fase, faseLabel: `${md} · ${FASES_CARGA.find((f) => f.id === ref.fase)?.label || d.faseLabel}`, objetivoDia: ref.objetivo, duracionObj: ref.duracion } : d
  }), [ctx, semilla]) // eslint-disable-line react-hooks/exhaustive-deps
  const elegidos = dias.filter((d) => !quitar.includes(d.fecha))

  function crear() {
    elegidos.forEach((d) => saveSesion({
      fecha: d.fecha, hora: d.hora, estado: 'planificada', faseCarga: d.fase, objetivo: [d.objetivoDia, ctx.foco].filter(Boolean).join(' · '), duracion: d.duracionObj || '', titulo: `${d.faseLabel}${ctx.foco ? ` · ${ctx.foco}` : ''}`,
      contenidos: [...new Set(d.tareas.map((t) => t.contenido).filter(Boolean))], etiquetas: [], observaciones: '', valoracion: '',
      gestionCargas: ctx.cargados.length ? `Vigilar carga: ${ctx.cargados.join(', ')}` : '',
      bloques: d.tareas.map((t) => ({ id: uid(), nombre: t.nombre, tareaId: t.id, minutos: t.duracion || '', contenido: t.contenido || '', momento: t.momento || 'Principal', objetivo: t.objetivo || '', espacio: t.espacio || '', equipos: '', pautas: t.pautas?.length ? t.pautas : String(t.descripcion || '').split('\n').filter(Boolean), observaciones: '' })),
    }))
    onHecho(getSesiones())
  }

  return (
    <section className="card sesion-editor">
      <div className="row spread"><h3 className="card-title" style={{ margin: 0 }}><CalendarCheck2 size={15} style={{ verticalAlign: -2 }} /> Semana en un clic</h3><button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={onCerrar} aria-label="Cerrar"><X size={14} /></button></div>
      <p className="section-hint">Foco: <strong>{ctx.foco || 'sin foco (añádelo en el post-partido o la revisión semanal)'}</strong>{ctx.cargados.length ? ` · vigilar carga: ${ctx.cargados.join(', ')}` : ''} · {ctx.disponibles} de campo y {ctx.porteros} porteros disponibles.</p>
      {dias.length === 0 ? <p className="ops-empty">No hay entrenos sin sesión en los próximos 7 días{getTareas().length < 4 ? ', o falta cargar la biblioteca de tareas' : ''}.</p> : (
        <>
          <div className="semana-clic">
            {dias.map((d) => (
              <article key={d.fecha} className={`semana-clic__dia${quitar.includes(d.fecha) ? ' is-off' : ''}`}>
                <header className="row spread">
                  <strong>{fechaLarga(d.fecha)}{d.hora ? ` · ${d.hora}` : ''}</strong>
                  <label className="range-label"><input type="checkbox" checked={!quitar.includes(d.fecha)} onChange={() => setQuitar((q) => (q.includes(d.fecha) ? q.filter((x) => x !== d.fecha) : [...q, d.fecha]))} /> Crear</label>
                </header>
                <span className="pf-area">{d.faseLabel}</span>
                <ol>{d.tareas.map((t) => <li key={t.id}>{t.nombre}{t.duracion ? <span className="muted"> · {t.duracion}'</span> : null}</li>)}</ol>
              </article>
            ))}
          </div>
          <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSemilla((s) => s + 1)}><RefreshCw size={13} /> Otra propuesta</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={crear} disabled={!elegidos.length}>Crear {elegidos.length} sesión{elegidos.length === 1 ? '' : 'es'} planificada{elegidos.length === 1 ? '' : 's'}</button>
          </div>
        </>
      )}
    </section>
  )
}
