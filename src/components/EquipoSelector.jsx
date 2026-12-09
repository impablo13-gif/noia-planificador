import { useState } from 'react'
import { ChevronsUpDown, Plus, Check, Pencil, Trash2 } from 'lucide-react'
import { listaEspacios, espacioActivo, crearEspacio, cambiarEspacio, renombrarEspacio, borrarEspacio, PRINCIPAL } from '../espacios.js'

// Selector de perfil por equipo (barra lateral). Cada equipo tiene sus
// propios datos; cambiar de equipo recarga la app con los suyos.
export default function EquipoSelector({ nombreActual }) {
  const [abierto, setAbierto] = useState(false)
  const [, setVer] = useState(0)
  const lista = listaEspacios()
  const activo = espacioActivo()
  const nombre = (e) => (e.id === activo && nombreActual ? nombreActual : e.nombre)
  if (lista.length === 1 && !abierto) {
    return <button type="button" className="equipo-sel equipo-sel--min" onClick={() => setAbierto(true)} title="Perfiles por equipo: lleva varios equipos con datos separados"><Plus size={12} /> Otro equipo</button>
  }
  return (
    <div className="equipo-sel-wrap">
      <button type="button" className="equipo-sel" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>
        <span>{nombre(lista.find((e) => e.id === activo) || lista[0])}</span><ChevronsUpDown size={13} />
      </button>
      {abierto && (
        <div className="equipo-sel__menu" onMouseLeave={() => setAbierto(false)}>
          {lista.map((e) => (
            <div key={e.id} className="equipo-sel__fila">
              <button type="button" onClick={() => (e.id === activo ? setAbierto(false) : cambiarEspacio(e.id))}>{e.id === activo ? <Check size={13} /> : <span style={{ width: 13 }} />} {nombre(e)}</button>
              <button type="button" className="equipo-sel__mini" aria-label={`Renombrar ${e.nombre}`} onClick={() => { const n = window.prompt('Nombre del perfil', nombre(e)); if (n) { renombrarEspacio(e.id, n); setVer((v) => v + 1) } }}><Pencil size={11} /></button>
              {e.id !== PRINCIPAL && <button type="button" className="equipo-sel__mini" aria-label={`Borrar ${e.nombre}`} onClick={() => { if (window.confirm(`¿Borrar el perfil «${e.nombre}» y TODOS sus datos de este navegador? Haz antes una copia si los quieres conservar. No se puede deshacer.`)) { borrarEspacio(e.id); setVer((v) => v + 1) } }}><Trash2 size={11} /></button>}
            </div>
          ))}
          <button type="button" className="equipo-sel__nuevo" onClick={() => { const n = window.prompt('Nombre del nuevo equipo (p. ej. Primer equipo, Juvenil B)'); if (n) cambiarEspacio(crearEspacio(n)) }}><Plus size={13} /> Nuevo equipo</button>
          <button type="button" className="equipo-sel__nuevo" onClick={() => { const n = window.prompt('Nombre de la selección (p. ej. Selección gallega sub-16)'); if (n) cambiarEspacio(crearEspacio(n, 'seleccion')) }}><Plus size={13} /> Nueva selección</button>
          <p className="equipo-sel__nota">Cada equipo con sus datos. Preferencias, IA y archivos se comparten.</p>
        </div>
      )}
    </div>
  )
}
