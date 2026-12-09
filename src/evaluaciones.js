// Tests físicos y evaluaciones: lógica pura (catálogo por defecto y cálculos
// de evolución) para probarla sin navegador. El almacenamiento está en db.js.

// `mejor`: 'mayor' si un valor más alto es mejor (salto), 'menor' si es
// mejor más bajo (tiempo de sprint). `naturaleza` distingue lo medido con
// instrumento, lo estimado por fórmula y lo valorado subjetivamente, para no
// mezclar en un mismo gráfico cosas que no tienen la misma fiabilidad.
export const TESTS_POR_DEFECTO = [
  { id: 'cmj', nombre: 'Salto CMJ', unidad: 'cm', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Fuerza / potencia' },
  { id: 'sprint10', nombre: 'Sprint 10 m', unidad: 's', mejor: 'menor', naturaleza: 'medido', capacidad: 'Velocidad' },
  { id: 'sprint20', nombre: 'Sprint 20 m', unidad: 's', mejor: 'menor', naturaleza: 'medido', capacidad: 'Velocidad' },
  { id: 't505', nombre: 'Test 505 (cambio de dirección)', unidad: 's', mejor: 'menor', naturaleza: 'medido', capacidad: 'Agilidad' },
  { id: 'yoyo', nombre: 'Yo-Yo IR1', unidad: 'm', mejor: 'mayor', naturaleza: 'medido', capacidad: 'Resistencia intermitente' },
  { id: 'vo2', nombre: 'VO2máx estimado', unidad: 'ml/kg/min', mejor: 'mayor', naturaleza: 'estimado', capacidad: 'Resistencia' },
  { id: 'peso', nombre: 'Peso corporal', unidad: 'kg', mejor: 'neutro', naturaleza: 'medido', capacidad: 'Composición corporal' },
  { id: 'movilidad', nombre: 'Movilidad (valoración)', unidad: '1-5', mejor: 'mayor', naturaleza: 'subjetivo', capacidad: 'Movilidad' },
]

export const NATURALEZAS = {
  medido: 'Medido',
  estimado: 'Estimado',
  subjetivo: 'Valoración subjetiva',
}

// Historial de un jugador en un test, de más antiguo a más reciente.
export function historialJugador(sesiones, testId, playerId) {
  return sesiones
    .filter((s) => s.testId === testId && s.resultados?.[playerId] != null && s.resultados[playerId] !== '')
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .map((s) => ({ fecha: s.fecha, valor: Number(s.resultados[playerId]) }))
    .filter((r) => Number.isFinite(r.valor))
}

// Si el cambio entre dos valores es una mejora, un empeoramiento o neutro,
// según el sentido del test.
export function sentidoCambio(test, delta) {
  if (!delta || test.mejor === 'neutro') return 'neutro'
  const mejora = test.mejor === 'mayor' ? delta > 0 : delta < 0
  return mejora ? 'mejora' : 'empeora'
}

// Tabla del equipo para un test: último valor, anterior, diferencia, mejor
// marca personal y posición en el último registro. Sin datos, sin fila.
export function tablaEquipo(sesiones, test, players) {
  const filas = players
    .map((p) => {
      const h = historialJugador(sesiones, test.id, p.id)
      if (h.length === 0) return null
      const ultimo = h[h.length - 1]
      const anterior = h.length > 1 ? h[h.length - 2] : null
      const valores = h.map((r) => r.valor)
      const mejorMarca = test.mejor === 'menor' ? Math.min(...valores) : Math.max(...valores)
      const delta = anterior ? +(ultimo.valor - anterior.valor).toFixed(3) : null
      return { player: p, ultimo, anterior, delta, sentido: sentidoCambio(test, delta), mejorMarca, historial: h }
    })
    .filter(Boolean)
  const orden = [...filas].sort((a, b) => (test.mejor === 'menor' ? a.ultimo.valor - b.ultimo.valor : b.ultimo.valor - a.ultimo.valor))
  if (test.mejor !== 'neutro') {
    orden.forEach((f, i) => { f.posicion = i + 1 })
    // Percentil dentro del grupo y objetivo orientativo: el valor del cuartil
    // superior del equipo, o mejorar un 2% si ya está ahí.
    const n = orden.length
    const q = orden[Math.max(0, Math.floor((n - 1) * 0.25))]?.ultimo.valor
    orden.forEach((f, i) => {
      f.percentil = n > 1 ? Math.round(((n - 1 - i) / (n - 1)) * 100) : null
      const yaArriba = test.mejor === 'menor' ? f.ultimo.valor <= q : f.ultimo.valor >= q
      f.objetivo = n >= 4 ? (yaArriba ? +(f.ultimo.valor * (test.mejor === 'menor' ? 0.98 : 1.02)).toFixed(2) : q) : null
    })
  }
  return orden
}

export function mediaEquipo(filas) {
  if (filas.length === 0) return null
  return filas.reduce((s, f) => s + f.ultimo.valor, 0) / filas.length
}
