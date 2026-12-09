// Ayudas en directo para el banquillo: faltas acumuladas, tiempo muerto y
// portero-jugador. Son sugerencias que se pueden ocultar; nunca bloquean nada.
// Lógica pura.
//
// estado = { parte: 1|2, seg: segundos jugados de la parte, duracion: minutos
//   por parte, nos, ellos (goles), faltasNos, faltasEllos (de esta parte),
//   tmNos (tiempo muerto ya pedido en esta parte), goles: [{ quien: 'nos'|'ellos', parte, seg }] }
export function consejosPartido(e) {
  const out = []
  const duracion = (Number(e.duracion) || 20) * 60
  const quedan = Math.max(0, duracion - (e.seg || 0))
  const dif = (e.nos || 0) - (e.ellos || 0)
  const fn = e.faltasNos || 0
  const fe = e.faltasEllos || 0
  if (fn === 4) out.push({ id: 'faltas-4', nivel: 'aviso', texto: '4 faltas: la próxima es la 5.ª y desde la 6.ª cada falta es doble penalti (10 m). Cuidado con las ayudas y los tirones.' })
  if (fn >= 5) out.push({ id: 'faltas-5', nivel: 'alto', texto: `${fn} faltas: cada falta más es doble penalti. Defensa sin contacto: mejor temporizar que entrar.` })
  if (fe >= 5) out.push({ id: 'faltas-rival', nivel: 'oportunidad', texto: `El rival lleva ${fe} faltas: busca el 1x1 y la conducción hacia dentro; cada falta suya es doble penalti.` })
  else if (fe === 4) out.push({ id: 'faltas-rival-4', nivel: 'oportunidad', texto: 'El rival lleva 4 faltas: atacarle en 1x1 puede llevarle a la 5.ª y 6.ª.' })
  const recientes = (e.goles || []).filter((g) => g.parte === e.parte && g.quien === 'ellos' && (e.seg || 0) - g.seg <= 300)
  if (!e.tmNos && recientes.length >= 2) out.push({ id: 'tm-racha', nivel: 'alto', texto: `El rival os ha marcado ${recientes.length} en menos de 5': un tiempo muerto corta la racha.` })
  if (!e.tmNos && quedan <= 90 && quedan > 0 && Math.abs(dif) <= 1) out.push({ id: 'tm-final', nivel: 'aviso', texto: 'Último minuto y medio con el partido igualado: el tiempo muerto sirve para preparar la última acción (o ABP).' })
  if (e.parte === 2 && dif < 0 && dif >= -2 && quedan > 0 && quedan <= (dif === -1 ? 180 : 300)) out.push({ id: '5x4', nivel: 'alto', texto: `Perdiendo de ${-dif} y quedan ${Math.ceil(quedan / 60)}': es el momento habitual del portero-jugador (5x4).` })
  if (e.parte === 2 && dif > 0 && dif <= 2 && quedan > 0 && quedan <= 300) out.push({ id: 'defender-5x4', nivel: 'aviso', texto: 'Ganando en los últimos minutos: preparad la defensa del 5x4 rival (rombo o 1-2-1 y vigilar el segundo palo).' })
  return out
}
