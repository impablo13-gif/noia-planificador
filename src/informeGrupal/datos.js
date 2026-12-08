// Recopila datos de Nexo en SOLO LECTURA y los pasa al cálculo puro.
import { getMatches, getPartidosNpa, getOpponents, getPlayers, getAsistencia, getBienestar, getInjuries, getSesiones, getOrganizacion } from '../db.js'
import { resultadosPropios } from '../resultados.js'
import { wellnessScore } from '../bienestarStats.js'
import { minutosSesion } from '../sesionesEngine.js'
import { calcularIndicadores } from './indicadores.js'
import { evaluarDimensiones } from './evaluacion.js'

export function generarInformeGrupal({ desde, hasta } = {}) {
  const org = getOrganizacion()
  const partidosNpa = getPartidosNpa()
  const resultados = resultadosPropios({ matches: getMatches(), partidosNpa, opponents: getOpponents() })
  const competicionNpa = Object.fromEntries(getMatches().filter((m) => m.npaMatchId).map((m) => [m.npaMatchId, m.competition || '']))
  const indicadores = calcularIndicadores({
    resultados, partidosNpa, asistencia: getAsistencia(), bienestar: getBienestar(), injuries: getInjuries(), sesiones: getSesiones(),
    minutosSesion, scoreBienestar: wellnessScore, competicionNpa,
    objetivoPuntos: Number(org.objetivoPuntos) || 0, totalJornadas: Number(org.totalJornadas) || 0, desde, hasta,
  })
  return { org, plantilla: getPlayers().length, desde, hasta, indicadores, dimensiones: evaluarDimensiones(indicadores) }
}
