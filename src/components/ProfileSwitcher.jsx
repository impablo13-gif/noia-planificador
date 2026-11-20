import { UserCircle2 } from 'lucide-react'
import { ROLES } from '../db.js'

// Quién está usando la app en este dispositivo. Ajusta el Centro de
// operaciones a su trabajo y firma el registro de actividad. No es un login:
// sin servidor no hay cuentas, así que no protege datos de nadie (lo dice
// Ajustes); solo ordena la información según el perfil.
export default function ProfileSwitcher({ perfil, staff, onChange }) {
  const value = perfil.staffId ? `staff:${perfil.staffId}` : `rol:${perfil.rol}`
  function handle(e) {
    const [kind, id] = e.target.value.split(':')
    if (kind === 'staff') {
      const m = staff.find((s) => s.id === id)
      onChange({ rol: m?.rol || 'entrenador', staffId: id })
    } else {
      onChange({ rol: id, staffId: null })
    }
  }
  return (
    <label className="profile-switcher" title="Perfil activo en este dispositivo">
      <UserCircle2 size={16} />
      <select value={value} onChange={handle} aria-label="Perfil activo">
        {staff.length > 0 && (
          <optgroup label="Cuerpo técnico">
            {staff.map((m) => (
              <option key={m.id} value={`staff:${m.id}`}>
                {m.nombre || 'Sin nombre'} · {ROLES.find((r) => r.id === m.rol)?.label}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Perfil genérico">
          {ROLES.map((r) => (
            <option key={r.id} value={`rol:${r.id}`}>{r.label}</option>
          ))}
        </optgroup>
      </select>
    </label>
  )
}
