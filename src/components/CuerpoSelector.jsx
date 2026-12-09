import { useState } from 'react'
import { Figura, nombreRegion } from './CuerpoLesiones.jsx'
import { FRENTE, ESPALDA } from '../cuerpoGeometria.js'

// Selector de zona sobre el cuerpo para el formulario de lesión: pulsas el
// punto exacto y se rellenan zona, lado y marca. El desplegable de zona sigue
// disponible, y al escribir el nombre de la lesión la marca se coloca sola.
export default function CuerpoSelector({ zona, lado, punto, onPick }) {
  const [hover, setHover] = useState('')
  const sel = zona && zona !== 'Otra' ? { zona, lado: lado || null } : null
  return (
    <div>
      <div className="cl-selector">
        <Figura titulo="Frente" vista="F" regiones={FRENTE} injuries={[]} sel={sel} punto={punto} soloActuales onPick={onPick} onHover={setHover} />
        <Figura titulo="Espalda" vista="E" regiones={ESPALDA} injuries={[]} sel={sel} punto={punto} soloActuales onPick={onPick} onHover={setHover} />
      </div>
      <p className="cl-selector__pie muted">{hover || (sel ? `Elegido: ${nombreRegion(sel.zona, sel.lado)}` : 'Toca el punto exacto de la lesión')}</p>
    </div>
  )
}
