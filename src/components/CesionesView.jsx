import { useMemo } from 'react'
import { ArrowUpRight, ArrowDownLeft } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import { getJugadoresExternos, getInjuries, disponibilidadDe } from '../db.js'
import { cesiones } from '../staffVirtual.js'
import { datosStaff, semaforo } from './staffDatos.js'

const REC = { si: { label: 'Buena opción', cls: 'pos' }, quizas: { label: 'Valorar', cls: 'muted' }, no: { label: 'Mejor no', cls: 'neg' } }
const puestoBase = (p) => (p === 'Ala-Cierre' ? 'Cierre' : p === 'Ala-Pívot' ? 'Pívot' : p)

// Cuando el filial o el primer equipo te piden jugadores: quién está más
// fresco y quién conviene no ceder; y al revés, a quién podrías subir si te
// faltan efectivos en un puesto.
export default function CesionesView() {
  const { lista, faltan, externos } = useMemo(() => {
    const d = datosStaff()
    const prox = d.matches.filter((m) => m.date >= d.hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
    const inj = getInjuries()
    const disponibles = d.players.filter((p) => disponibilidadDe(p.id, inj).estado !== 'no_disponible')
    const lista = cesiones({ semaforo: semaforo(d), partidos: d.partidos, players: disponibles, hoy: d.hoy, proximoPartido: prox?.date })
    const min = { Portero: 2, Cierre: 2, Ala: 4, 'Pívot': 2, ...(d.org.minimosPuesto || {}) }
    const faltan = Object.entries(min).map(([pu, m]) => [pu, m - disponibles.filter((p) => puestoBase(p.posicion) === pu).length]).filter(([, n]) => n > 0)
    return { lista, faltan, externos: getJugadoresExternos() }
  }, [])
  return (
    <div>
      <PageHeader icon={ArrowUpRight} title="¿A quién ceder? ¿A quién subir?" hint="Orientación cuando otro equipo del club te pide jugadores o cuando te faltan en un puesto. Tú decides." />
      <div className="grid cols-2">
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><ArrowUpRight size={15} style={{ verticalAlign: -2 }} /> Si te piden jugadores</h3>
          <ul className="ces-lista">
            {lista.map((x) => (
              <li key={x.player.id}><strong>{x.player.nombre}</strong> <span className="muted">{x.player.posicion}</span> <span className={REC[x.recomendable].cls} style={{ fontSize: 12.5 }}>· {REC[x.recomendable].label}</span>{x.notas.length > 0 && <span className="muted" style={{ display: 'block', fontSize: 12 }}>{x.notas.join(' · ')}</span>}</li>
            ))}
          </ul>
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title"><ArrowDownLeft size={15} style={{ verticalAlign: -2 }} /> Si te faltan efectivos</h3>
          {faltan.length === 0 ? <p className="muted">Tienes cubiertos los mínimos por puesto.</p> : <p>Por debajo del mínimo: {faltan.map(([pu, n]) => `${pu} (faltan ${n})`).join(', ')}.</p>}
          {externos.length === 0 ? <p className="muted" style={{ fontSize: 12.5 }}>Añade jugadores de otros equipos del club en «Movimientos entre equipos» para tenerlos a mano.</p> : (
            <ul className="ces-lista">
              {externos.filter((e) => !faltan.length || faltan.some(([pu]) => puestoBase(e.posicion) === pu)).map((e) => <li key={e.id}><strong>{e.nombre}</strong> <span className="muted">{[e.posicion, e.equipo].filter(Boolean).join(' · ')}</span></li>)}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
