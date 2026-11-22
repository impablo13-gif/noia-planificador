import { getOrganizacion } from './db.js'

// Cómo se llama «nuestro equipo» en marcadores y textos («Noia 3 - 2 Rival»).
// Sale de la organización (siglas o nombre corto); si no hay, «Nosotros».
export function nombreNuestro() {
  const org = getOrganizacion()
  if (org.nombreMarcador) return org.nombreMarcador
  if (!import.meta.env.NEXO_PUBLICO && /noia/i.test(org.clubNombre || '')) return 'Noia'
  return org.clubCorto || org.equipoCorto || 'Nosotros'
}
