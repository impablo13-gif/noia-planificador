// Cálculos de la ficha integral del jugador. Lógica pura (recibe los datos,
// no los lee) para poder probarla sin navegador.

// Estados de asistencia que significan "no estaba con nosotros por otro
// motivo deportivo": no cuentan ni a favor ni en contra de su presencia.
const CON_OTRO_EQUIPO = new Set(['filial', 'primer_equipo', 'juvenil_b', 'no_convocado'])
const PRESENTE = new Set(['presente', 'lesion_presente'])

export function resumenAsistencia(asistencia, playerId) {
  const r = { registradas: 0, presente: 0, faltas: 0, lesionAusente: 0, otroEquipo: 0, porcentaje: null, ultimas: [] }
  Object.entries(asistencia || {})
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .forEach(([fecha, dia]) => {
      const estado = dia?.estados?.[playerId]
      if (!estado) return
      r.registradas++
      if (PRESENTE.has(estado)) r.presente++
      else if (estado === 'falta') r.faltas++
      else if (estado === 'lesion_ausente') r.lesionAusente++
      else if (CON_OTRO_EQUIPO.has(estado)) r.otroEquipo++
      if (r.ultimas.length < 10) r.ultimas.push({ fecha, estado })
    })
  const base = r.registradas - r.otroEquipo
  r.porcentaje = base > 0 ? Math.round((r.presente / base) * 100) : null
  return r
}

export const VISIBILIDADES = [
  { id: 'cuerpo_tecnico', label: 'Todo el cuerpo técnico' },
  { id: 'sanitaria', label: 'Solo área sanitaria' },
  { id: 'privada', label: 'Solo yo' },
]

// Quién puede leer una observación: las de todo el cuerpo técnico, todos;
// las sanitarias, los roles sanitarios; las privadas, solo su autor (por
// integrante del cuerpo técnico o, si no se identificó, por rol).
export function puedeVer(obs, perfil, rolesSanitarios) {
  if (obs.visibilidad === 'sanitaria') return (perfil.roles || [perfil.rol]).some((r) => rolesSanitarios.includes(r))
  if (obs.visibilidad === 'privada') {
    if (obs.autorStaffId) return obs.autorStaffId === perfil.staffId
    return obs.autorRol === perfil.rol && !perfil.staffId
  }
  return true
}

export const AREAS_SEGUIMIENTO = ['Entrevista individual', 'Técnica', 'Táctica', 'Física', 'Psicológica / conducta', 'Salud', 'Portero', 'Académica / personal', 'General']

export const ESTADOS_OBJETIVO = [
  { id: 'en_curso', label: 'En curso' },
  { id: 'conseguido', label: 'Conseguido' },
  { id: 'revisar', label: 'A revisar' },
  { id: 'descartado', label: 'Descartado' },
]

export function minutosJugados(segundos) {
  return Math.round((segundos || 0) / 60)
}
