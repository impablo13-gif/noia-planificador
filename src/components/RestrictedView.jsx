import { Lock } from 'lucide-react'
import { ROLES_SANITARIOS, rolLabel } from '../db.js'

// Pantalla de Lesiones para perfiles no sanitarios: el historial clínico no
// se muestra, pero se remite a la disponibilidad, que es lo que necesitan
// para planificar. Filtro de interfaz (ver Ajustes > Privacidad).
export default function RestrictedView({ onNavigate }) {
  return (
    <div className="card" style={{ maxWidth: 620, margin: '40px auto', textAlign: 'center' }}>
      <div className="tool-card__icon tool-card__icon--soft" style={{ margin: '0 auto 12px' }}><Lock size={20} /></div>
      <h2 className="section-title">Información sanitaria restringida</h2>
      <p className="section-hint" style={{ margin: '8px 0 16px' }}>
        El historial de lesiones solo lo ven {ROLES_SANITARIOS.map(rolLabel).join(', ')}. Para organizar el entrenamiento tienes el estado de
        disponibilidad de cada jugador y su restricción funcional en el Centro de operaciones.
      </p>
      <button type="button" className="btn btn-primary" onClick={() => onNavigate('hoy')}>Ver disponibilidad</button>
    </div>
  )
}
