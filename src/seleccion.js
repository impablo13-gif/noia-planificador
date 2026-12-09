// Modo selección (nacional o autonómica): un único seleccionador sin cuerpo
// técnico. Unidad de trabajo = la ventana (concentración) o el ciclo de
// sesiones semanales hacia una competición con fecha fija. Lógica pura.

export const MODOS = [
  { id: 'nacional', label: 'Selección nacional', texto: 'Ventanas de 3-5 días repartidas durante el año.' },
  { id: 'autonomica', label: 'Selección autonómica', texto: 'Unas 8 sesiones semanales (≈2 meses) hacia una competición con fecha fija.' },
]
export const CATEGORIAS = ['Sub-12', 'Sub-14', 'Sub-16', 'Sub-19', 'Sub-21', 'Absoluta']
export const PUESTOS = ['Portero', 'Cierre', 'Ala', 'Pívot']
// Mínimos por puesto para una convocatoria equilibrada (14 = máximo habitual).
const MINIMOS = { Portero: 2, Cierre: 2, Ala: 4, Pívot: 2 }
export const CONFIG_INICIAL = { modo: 'nacional', categoria: 'Absoluta', maxConvocados: 14, limiteAmarillas: 3, sesiones: 8 }

export function siguienteCategoria(cat) {
  const i = CATEGORIAS.indexOf(cat)
  return i >= 0 && i < CATEGORIAS.length - 1 ? CATEGORIAS[i + 1] : null
}

export function sumaDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

// ---- 1. Cuenta atrás -------------------------------------------------------
// Nacional: de T-30 a T+3 alrededor de la concentración (inicio…fin).
// Autonómica: n sesiones semanales terminando la semana antes de la competición.
export function cuentaAtras({ modo, inicio, fin, competicion, sesiones = 8 }) {
  if (modo === 'autonomica') {
    if (!competicion) return []
    const primera = sumaDias(competicion, -7 * sesiones)
    const t = [
      { titulo: 'Cerrar lista larga y avisar a los clubes del calendario', fecha: sumaDias(primera, -14) },
      { titulo: 'Pedir a los clubes estado físico y minutos recientes', fecha: sumaDias(primera, -7) },
    ]
    for (let i = 1; i <= sesiones; i++) t.push({ titulo: `Sesión ${i}/${sesiones} de la selección`, fecha: sumaDias(competicion, -7 * (sesiones - i + 1)) })
    t.push(
      { titulo: 'Preparar el vídeo del primer rival', fecha: sumaDias(competicion, -14) },
      { titulo: 'Cerrar convocatoria final y avisar a clubes y familias', fecha: sumaDias(competicion, -5) },
      { titulo: 'Logística: viaje, alojamiento, material', fecha: sumaDias(competicion, -4) },
      { titulo: 'Devolución a los clubes', fecha: sumaDias(competicion, 2) },
      { titulo: 'Traspaso de los jugadores que cambian de categoría', fecha: sumaDias(competicion, 5) },
    )
    return t.sort((a, b) => a.fecha.localeCompare(b.fecha))
  }
  if (!inicio) return []
  const f = fin || inicio
  return [
    { titulo: 'Cerrar el ojeo y la lista larga', fecha: sumaDias(inicio, -30) },
    { titulo: 'Pedir a los clubes minutos y estado físico', fecha: sumaDias(inicio, -21) },
    { titulo: 'Ver el vídeo del rival', fecha: sumaDias(inicio, -14) },
    { titulo: 'Pedir revisión médica a los clubes de los dudosos', fecha: sumaDias(inicio, -10) },
    { titulo: 'Cerrar convocatoria y avisar a clubes', fecha: sumaDias(inicio, -7) },
    { titulo: 'Logística: viaje, hotel, material', fecha: sumaDias(inicio, -5) },
    { titulo: 'Guion de sesiones con las ideas innegociables', fecha: sumaDias(inicio, -3) },
    { titulo: 'Devolución a los clubes', fecha: sumaDias(f, 2) },
    { titulo: 'Informe de la ventana y descartes con motivo', fecha: sumaDias(f, 3) },
  ]
}

// ---- 2. Semáforo del pool -------------------------------------------------
export function suspendido(j, limiteAmarillas = 3) {
  return !!j.sancionado || (Number(j.amarillas) || 0) >= limiteAmarillas
}

export function semaforo(j, cfg = CONFIG_INICIAL) {
  if (j.estado === 'lesion' || suspendido(j, cfg.limiteAmarillas)) return 'rojo'
  if (j.estado === 'duda' || (j.minutos != null && j.minutos !== '' && Number(j.minutos) < 100)) return 'ambar'
  return 'verde'
}

// ---- 3. Convocatoria con razones -------------------------------------------
export function cobertura(ids, pool, cfg = CONFIG_INICIAL) {
  const sel = ids.map((id) => pool.find((p) => p.id === id)).filter(Boolean)
  const porPuesto = Object.fromEntries(PUESTOS.map((p) => [p, sel.filter((j) => j.posicion === p).length]))
  const avisos = []
  if (sel.length > cfg.maxConvocados) avisos.push(`Hay ${sel.length} convocados; el máximo es ${cfg.maxConvocados}.`)
  PUESTOS.forEach((p) => { if (porPuesto[p] < MINIMOS[p]) avisos.push(`Faltan ${p.toLowerCase()}s: ${porPuesto[p]} de ${MINIMOS[p]} mínimos.`) })
  sel.forEach((j) => {
    if (suspendido(j, cfg.limiteAmarillas)) avisos.push(`${j.nombre}: sancionado o con ciclo de amarillas completo.`)
    else if (j.estado === 'lesion') avisos.push(`${j.nombre}: lesionado según su club.`)
    else if (semaforo(j, cfg) === 'ambar') avisos.push(`${j.nombre}: duda o pocos minutos recientes.`)
  })
  return { total: sel.length, porPuesto, avisos }
}

export function propuestaConvocatoria(pool, cfg = CONFIG_INICIAL) {
  const aptos = pool.filter((j) => semaforo(j, cfg) !== 'rojo')
  const val = (j) => (Number(j.valoracion) || 0) * 1000 + (Number(j.minutos) || 0)
  const orden = [...aptos].sort((a, b) => val(b) - val(a))
  const elegidos = []
  PUESTOS.forEach((p) => orden.filter((j) => j.posicion === p).slice(0, MINIMOS[p]).forEach((j) => elegidos.push(j)))
  orden.filter((j) => !elegidos.includes(j)).slice(0, Math.max(0, cfg.maxConvocados - elegidos.length)).forEach((j) => elegidos.push(j))
  return elegidos.map((j) => ({ id: j.id, motivo: `${j.posicion || 'Sin puesto'} · valoración ${j.valoracion || '–'} · ${j.minutos ?? '?'} min recientes` }))
}

// ---- 5. Afinidades (mismo club o ya coincidieron en una ventana) ----------
export function afinidades(ids, pool, ventanas = []) {
  const sel = ids.map((id) => pool.find((p) => p.id === id)).filter(Boolean)
  const out = []
  for (let i = 0; i < sel.length; i++) {
    for (let k = i + 1; k < sel.length; k++) {
      const a = sel[i]; const b = sel[k]
      const juntos = ventanas.filter((v) => (v.convocatoria || []).some((c) => c.id === a.id) && (v.convocatoria || []).some((c) => c.id === b.id)).length
      const mismoClub = !!a.club && a.club === b.club
      if (mismoClub || juntos) out.push({ a: a.nombre, b: b.nombre, motivo: [mismoClub ? `mismo club (${a.club})` : '', juntos ? `${juntos} ventana${juntos === 1 ? '' : 's'} juntos` : ''].filter(Boolean).join(' · ') })
    }
  }
  return out
}

// ---- 4. Ideas innegociables: lo que se vio y lo que no ---------------------
export function ideasVistas(ideas = []) {
  const valoradas = ideas.filter((i) => i.visto === true || i.visto === false)
  return { total: ideas.length, vistas: valoradas.filter((i) => i.visto).length, pendientes: ideas.length - valoradas.length }
}

// ---- 6. Torneo: carga acumulada y descanso ---------------------------------
export function cargaTorneo(registro = {}, pool = []) {
  const filas = pool.filter((j) => registro[j.id]).map((j) => ({ id: j.id, nombre: j.nombre, minutos: Number(registro[j.id].minutos) || 0, amarillas: Number(registro[j.id].amarillas) || 0 }))
  const media = filas.length ? filas.reduce((s, f) => s + f.minutos, 0) / filas.length : 0
  return filas.map((f) => ({ ...f, alta: media > 0 && f.minutos > media * 1.4 })).sort((a, b) => b.minutos - a.minutos)
}

// ---- 7. Banquillo en solitario: resumen de eventos rápidos -----------------
export function resumenPartido(eventos = []) {
  const n = (tipo, parte) => eventos.filter((e) => e.tipo === tipo && (parte == null || e.parte === parte)).length
  return { faltas1: n('falta', 1), faltas2: n('falta', 2), tiemposMuertos: n('tiempo'), rotaciones: n('rotacion'), notas: eventos.filter((e) => e.tipo === 'nota').map((e) => e.texto) }
}

// ---- 9. Trayectoria de un jugador a lo largo de las ventanas ---------------
export function trayectoria(id, ventanas = []) {
  return ventanas.map((v) => {
    const c = (v.convocatoria || []).find((x) => x.id === id)
    const d = (v.descartes || []).find((x) => x.id === id)
    return c ? { ventana: v.nombre, fecha: v.inicio || v.competicion || '', estado: 'convocado', texto: c.motivo || '' } : d ? { ventana: v.nombre, fecha: v.inicio || v.competicion || '', estado: 'descartado', texto: `${d.motivo || ''}${d.reentrada ? ` · volvería si: ${d.reentrada}` : ''}` } : null
  }).filter(Boolean)
}

// ---- 8. Devolución a los clubes -------------------------------------------
export function devolucionPorClub(ventana, pool = []) {
  const informe = ventana.informe || {}
  const porClub = {}
  ;(ventana.convocatoria || []).forEach((c) => {
    const j = pool.find((p) => p.id === c.id)
    if (!j) return
    const r = informe[j.id] || {}
    const club = j.club || 'Sin club'
    const linea = [`• ${j.nombre}`, r.minutos ? `${r.minutos} min` : '', r.rol ? `rol: ${r.rol}` : '', r.bien ? `Bien: ${r.bien}` : '', r.mejorar ? `A mejorar: ${r.mejorar}` : ''].filter(Boolean).join(' · ')
    ;(porClub[club] = porClub[club] || []).push(linea)
  })
  return Object.entries(porClub).map(([club, lineas]) => ({
    club,
    texto: `Hola, gracias por ceder a tus jugadores en «${ventana.nombre}». Resumen:\n${lineas.join('\n')}\n\nQuedo a tu disposición. Un saludo.`,
  }))
}

// ---- 11. Continuidad: traspaso al seleccionador de la categoría siguiente ---
export function traspasoSiguienteCategoria({ jugador, categoria, ventanas = [] }) {
  const destino = siguienteCategoria(categoria)
  if (!destino) return null
  const tray = trayectoria(jugador.id, ventanas)
  const hist = tray.length ? tray.map((t) => `- ${t.ventana} (${t.fecha || 's/f'}): ${t.estado}${t.texto ? ` — ${t.texto}` : ''}`).join('\n') : '- Sin ventanas registradas.'
  return {
    destino,
    texto: `Traspaso ${categoria} → ${destino}\nJugador: ${jugador.nombre}${jugador.club ? ` (${jugador.club})` : ''}\nPuesto: ${jugador.posicion || 's/d'} · Valoración: ${jugador.valoracion || 's/d'}\nNotas del seleccionador: ${jugador.nota || '—'}\nHistorial en ${categoria}:\n${hist}`,
  }
}
