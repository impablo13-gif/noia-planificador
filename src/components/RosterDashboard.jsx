import { useState } from 'react'
import { Goal, Handshake, Clock, Flame, HeartPulse, BrainCircuit, Radar, Hand, AlertTriangle } from 'lucide-react'
import PlayerAvatar from './PlayerAvatar.jsx'
import RadarChart from './RadarChart.jsx'
import SessionRpePanel from './SessionRpePanel.jsx'
import { getPartidosNpa, getConceptosCatalogo, CUALIDADES_EJES } from '../db.js'
import { computePlayerStats } from '../statsEngine.js'
import { teamWellnessSnapshot, teamBienestarDates, playerAverageRpe } from '../bienestarStats.js'
import { formatDateShort, parseISODate } from '../dateUtils.js'

const MEDALS = ['🥇', '🥈', '🥉']

function LeaderboardCard({ title, icon: Icon, iconColor, barColor, players, getValue, unit, emptyText }) {
  const ranked = players
    .map((p) => ({ p, value: getValue(p) }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
  const max = ranked[0]?.value || 0

  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="row" style={{ gap: 10, marginBottom: 16 }}>
        <div className="icon-chip" style={{ '--chip-color': iconColor }}>
          <Icon size={16} />
        </div>
        <h4 style={{ fontSize: 14 }}>{title}</h4>
      </div>

      {ranked.length === 0 ? (
        <p className="text-muted" style={{ fontSize: 12.5 }}>{emptyText}</p>
      ) : (
        <div className="stack" style={{ gap: 11 }}>
          {ranked.map(({ p, value }, i) => {
            const pct = max ? Math.round((value / max) * 100) : 0
            return (
              <div key={p.id} className="leaderboard-row">
                <span className="leaderboard-rank" style={i < 3 ? { fontSize: 15 } : undefined}>{MEDALS[i] || i + 1}</span>
                <PlayerAvatar fileId={p.fotoFileId} size="sm" />
                <div className="leaderboard-main">
                  <div className="leaderboard-name-row">
                    <span className="leaderboard-name">{p.nombre}</span>
                    <span className="leaderboard-value" style={{ color: iconColor }}>{value}{unit || ''}</span>
                  </div>
                  <div className="leaderboard-bar-track">
                    <div className="leaderboard-bar-fill" style={{ width: `${pct}%`, background: barColor }} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Anillo de progreso (SVG) para una métrica sobre un máximo, con el número
// grande en el centro — más legible de un vistazo que una barra plana.
// `invert` es para el RPE: ahí subir es ir a peor (más fatiga), al revés que
// el bienestar general, donde subir es ir a mejor.
function TrendDelta({ delta, invert }) {
  if (delta == null || Math.abs(delta) < 0.05) return null
  const up = delta > 0
  const good = invert ? !up : up
  return (
    <div style={{ fontSize: 11, fontWeight: 700, marginTop: 3, color: good ? '#9ef0b8' : '#ffb3b3' }}>
      {up ? '▲' : '▼'} {up ? '+' : ''}{delta.toFixed(1)} vs. anterior
    </div>
  )
}

function ProgressRing({ value, max, label, delta, invertDelta, size = 88, stroke = 8 }) {
  const pct = value != null ? Math.max(0, Math.min(1, value / max)) : 0
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div style={{ textAlign: 'center' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={stroke} />
        {value != null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#fff"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#fff"
          fontFamily="var(--font-head)"
          fontWeight="800"
          fontSize="24"
        >
          {value != null ? value.toFixed(1) : '—'}
        </text>
      </svg>
      <div style={{ fontSize: 11.5, opacity: 0.9, marginTop: 4 }}>{label}</div>
      <TrendDelta delta={delta} invert={invertDelta} />
    </div>
  )
}

function TeamWellnessCard({ snap, prevSnap }) {
  if (!snap.fecha) {
    return (
      <div className="card">
        <div className="row" style={{ gap: 10, marginBottom: 16 }}>
          <div className="icon-chip" style={{ '--chip-color': 'var(--accent-600)' }}>
            <HeartPulse size={16} />
          </div>
          <h4 style={{ fontSize: 14 }}>Bienestar del equipo</h4>
        </div>
        <p className="text-muted" style={{ fontSize: 12.5 }}>Aún no hay respuestas del cuestionario de bienestar sincronizadas.</p>
      </div>
    )
  }

  const compliancePct = snap.total ? Math.round((snap.responded / snap.total) * 100) : 0

  return (
    <div
      className="card hero-card"
      style={{ padding: 22 }}
    >
      <div className="row spread" style={{ marginBottom: 18, alignItems: 'flex-start' }}>
        <div className="row" style={{ gap: 8 }}>
          <Flame size={17} />
          <h4 style={{ color: '#fff' }}>Bienestar del equipo</h4>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 11.5, opacity: 0.85 }}>{formatDateShort(parseISODate(snap.fecha))}</div>
          <div className="row" style={{ gap: 5, marginTop: 2, justifyContent: 'flex-end' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: compliancePct >= 70 ? '#7bdc9a' : compliancePct >= 40 ? '#ffd782' : '#ff9d9d' }} />
            <span style={{ fontSize: 11.5, fontWeight: 700 }}>{snap.responded}/{snap.total} respondieron</span>
          </div>
        </div>
      </div>
      <div className="row" style={{ gap: 24, justifyContent: 'center' }}>
        <ProgressRing
          value={snap.rpeAvg}
          max={10}
          label="RPE medio /10"
          delta={prevSnap?.rpeAvg != null && snap.rpeAvg != null ? snap.rpeAvg - prevSnap.rpeAvg : null}
          invertDelta
        />
        <ProgressRing
          value={snap.wellnessAvg}
          max={5}
          label="Bienestar general /5"
          delta={prevSnap?.wellnessAvg != null && snap.wellnessAvg != null ? snap.wellnessAvg - prevSnap.wellnessAvg : null}
        />
      </div>
    </div>
  )
}

// Radar de equipo tipo FIFA: media de las cualidades (los 5 ejes del
// modelo de desarrollo del club) de todos los jugadores que ya tienen algo
// puntuado — un jugador sin ninguna cualidad rellenada no cuenta en la
// media, para no arrastrarla a la baja solo por no tener ficha completa.
function EquipoRadarCard({ players }) {
  const conDatos = players.filter((p) => p.cualidades && Object.values(p.cualidades).some((v) => v > 0))
  if (conDatos.length === 0) return null

  const medias = {}
  CUALIDADES_EJES.forEach((e) => {
    const suma = conDatos.reduce((s, p) => s + (p.cualidades?.[e.key] || 0), 0)
    medias[e.key] = suma / conDatos.length
  })

  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="row" style={{ gap: 10, marginBottom: 8 }}>
        <div className="icon-chip" style={{ '--chip-color': 'var(--accent-600)' }}>
          <Radar size={16} />
        </div>
        <h4 style={{ fontSize: 14 }}>Radar del equipo</h4>
      </div>
      <p className="text-muted" style={{ fontSize: 12, marginTop: 0, marginBottom: 10 }}>
        Media de {conDatos.length}/{players.length} jugadores con cualidades puntuadas.
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <RadarChart axes={CUALIDADES_EJES} values={medias} color="var(--blue-600)" />
      </div>
    </div>
  )
}

// Amarillas y rojas por jugador -- no asume ningún umbral concreto de
// sanción por acumulación (varía según competición/federación), solo
// muestra el recuento para que Pablo lo interprete con la regla que
// corresponda a cada caso.
function TarjetasCard({ players, npaFor }) {
  const ranked = players
    .map((p) => ({ p, yellow: npaFor(p).yellow || 0, red: npaFor(p).red || 0 }))
    .filter((r) => r.yellow > 0 || r.red > 0)
    .sort((a, b) => (b.red - a.red) || (b.yellow - a.yellow))
    .slice(0, 6)

  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="row" style={{ gap: 10, marginBottom: 16 }}>
        <div className="icon-chip" style={{ '--chip-color': 'var(--warn-600)' }}>
          <AlertTriangle size={16} />
        </div>
        <h4 style={{ fontSize: 14 }}>Tarjetas acumuladas</h4>
      </div>
      {ranked.length === 0 ? (
        <p className="text-muted" style={{ fontSize: 12.5 }}>Sin tarjetas importadas de NPA Stats todavía.</p>
      ) : (
        <div className="stack" style={{ gap: 11 }}>
          {ranked.map(({ p, yellow, red }) => (
            <div key={p.id} className="row spread">
              <span className="row" style={{ gap: 8 }}>
                <PlayerAvatar fileId={p.fotoFileId} size="sm" />
                <span className="leaderboard-name">{p.nombre}</span>
              </span>
              <span className="row" style={{ gap: 6 }}>
                {yellow > 0 && <span className="badge" style={{ background: 'var(--warn-100)', color: 'var(--warn-600)' }}>🟨 {yellow}</span>}
                {red > 0 && <span className="badge" style={{ background: 'var(--danger-100)', color: 'var(--danger-600)' }}>🟥 {red}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// Resumen a nivel de equipo de los conceptos de juego individuales — cuánto
// del vestuario ya domina cada concepto, para ver de un vistazo dónde hace
// falta insistir más, sin entrar jugador a jugador.
function ConceptosEquipoCard({ players }) {
  const catalogo = getConceptosCatalogo()
  if (catalogo.length === 0) return null

  const filas = catalogo.map((c) => {
    const dominado = players.filter((p) => p.conceptos?.[c.id] === 'dominado').length
    const progreso = players.filter((p) => p.conceptos?.[c.id] === 'progreso').length
    return { c, dominado, progreso, pct: players.length ? Math.round((dominado / players.length) * 100) : 0 }
  })

  return (
    <div className="card" style={{ padding: 18 }}>
      <div className="row" style={{ gap: 10, marginBottom: 16 }}>
        <div className="icon-chip" style={{ '--chip-color': 'var(--violet-600)' }}>
          <BrainCircuit size={16} />
        </div>
        <h4 style={{ fontSize: 14 }}>Conceptos del equipo</h4>
      </div>
      <div className="stack" style={{ gap: 11 }}>
        {filas.map(({ c, dominado, progreso, pct }) => (
          <div key={c.id}>
            <div className="leaderboard-name-row">
              <span className="leaderboard-name">{c.nombre}</span>
              <span className="leaderboard-value" style={{ color: 'var(--violet-600)' }}>{dominado}/{players.length}</span>
            </div>
            <div className="leaderboard-bar-track">
              <div className="leaderboard-bar-fill" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--violet-600), #9b7bc9)' }} />
            </div>
            {progreso > 0 && <div className="text-muted" style={{ fontSize: 11, marginTop: 2 }}>{progreso} en progreso</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function RosterDashboard({ players }) {
  // Goles/asistencias/minutos vienen de los partidos sincronizados desde NPA
  // Stats (se calculan por nombre, no de un campo manual); el RPE/bienestar
  // del equipo viene del cuestionario diario sincronizado en Plantilla.
  const [, setTick] = useState(0)
  const bump = () => setTick((t) => t + 1)
  const matches = getPartidosNpa()
  const npaFor = (p) => computePlayerStats(matches, p.nombre).agg
  const wellnessSnap = teamWellnessSnapshot(players)
  // Tendencia del bienestar: compara con el día real anterior (no solo "el
  // último día"), para que el "vs. anterior" del hero signifique siempre lo
  // mismo aunque pasen varios días sin respuestas.
  const bienestarDates = teamBienestarDates(players)
  const prevFecha = bienestarDates.length > 1 ? bienestarDates[bienestarDates.length - 2] : null
  const prevWellnessSnap = prevFecha ? teamWellnessSnapshot(players, prevFecha) : null

  return (
    <div className="dashboard-grid">
      <TeamWellnessCard snap={wellnessSnap} prevSnap={prevWellnessSnap} />
      <LeaderboardCard
        title="Más goles"
        icon={Goal}
        iconColor="var(--accent-600)"
        barColor="linear-gradient(90deg, var(--accent-700), var(--accent-500))"
        players={players}
        getValue={(p) => npaFor(p).goles}
        emptyText="Aún no hay goles importados de NPA Stats."
      />
      <LeaderboardCard
        title="Más asistencias"
        icon={Handshake}
        iconColor="var(--blue-600)"
        barColor="linear-gradient(90deg, var(--blue-700), var(--blue-500))"
        players={players}
        getValue={(p) => npaFor(p).asistencias}
        emptyText="Aún no hay asistencias importadas de NPA Stats."
      />
      <LeaderboardCard
        title="Más minutos"
        icon={Clock}
        iconColor="var(--warn-600)"
        barColor="linear-gradient(90deg, #a1671b, #d9a94a)"
        players={players.filter((p) => p.posicion !== 'Portero')}
        getValue={(p) => Math.round(npaFor(p).seconds / 60)}
        unit="'"
        emptyText="Aún no hay minutos importados de NPA Stats."
      />
      <LeaderboardCard
        title="RPE medio por jugador"
        icon={Flame}
        iconColor="var(--accent-600)"
        barColor="linear-gradient(90deg, var(--accent-700), var(--accent-500))"
        players={players}
        getValue={(p) => Math.round((playerAverageRpe(p.id).avg || 0) * 10) / 10}
        unit=" RPE"
        emptyText="Aún no hay respuestas de RPE — sincroniza el cuestionario de bienestar."
      />
      <LeaderboardCard
        title="Porteros: paradas"
        icon={Hand}
        iconColor="var(--blue-600)"
        barColor="linear-gradient(90deg, var(--blue-700), var(--blue-500))"
        players={players.filter((p) => p.posicion === 'Portero')}
        getValue={(p) => npaFor(p).saves}
        emptyText="Aún no hay paradas importadas de NPA Stats."
      />
      <TarjetasCard players={players} npaFor={npaFor} />
      <EquipoRadarCard players={players} />
      <ConceptosEquipoCard players={players} />
      {wellnessSnap.fecha && (
        <div style={{ gridColumn: '1 / -1' }}>
          <SessionRpePanel fecha={wellnessSnap.fecha} players={players} title="Editar RPE del equipo" onChange={bump} />
        </div>
      )}
    </div>
  )
}
