import { useState } from 'react'
import { Figura, nombreRegion } from './CuerpoLesiones.jsx'
import { FRENTE, ESPALDA } from '../cuerpoGeometria.js'

// Selector de zona sobre el cuerpo para el formulario de lesión: pulsas la
// parte y se rellenan zona y lado. El desplegable de zona sigue disponible.
export default function CuerpoSelector({ zona, lado, onPick }) {
  const [hover, setHover] = useState('')
  const sel = zona && zona !== 'Otra' ? { zona, lado: lado || null } : null
  return (
    <div>
      <div className="cl-selector">
        <Figura titulo="Frente" regiones={FRENTE} injuries={[]} sel={sel} soloActuales onPick={(z, l) => onPick(z, l)} onHover={setHover} />
        <Figura titulo="Espalda" regiones={ESPALDA} injuries={[]} sel={sel} soloActuales onPick={(z, l) => onPick(z, l)} onHover={setHover} />
      </div>
      <p className="cl-selector__pie muted">{hover || (sel ? `Elegido: ${nombreRegion(sel.zona, sel.lado)}` : 'Toca la zona lesionada')}</p>
    </div>
  )
}
