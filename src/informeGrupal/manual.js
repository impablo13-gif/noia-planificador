// Informe grupal · capa manual. Lógica pura: recibe el estado y devuelve el estado nuevo.
// Todo dato escrito por el staff lleva procedencia (fuente, fecha, validado) y, al editarlo, conserva el valor anterior.

export const FUENTES = ['staff', 'jugadores', 'oficial']
export const CUADRANTES = [
  { id: 'F', label: 'Fortalezas', ayuda: 'Interno: lo que el equipo hace bien' },
  { id: 'D', label: 'Debilidades', ayuda: 'Interno: lo que nos limita' },
  { id: 'O', label: 'Oportunidades', ayuda: 'Externo: circunstancias aprovechables' },
  { id: 'A', label: 'Amenazas', ayuda: 'Externo: lo que puede comprometer el objetivo' },
]
export const PRIORIDADES = ['alta', 'media', 'baja']
export const TIPOS_OBJETIVO = ['competitivo', 'técnico-táctico', 'físico', 'colectivo']
export const MATRIZ = [
  { id: 'FO', label: 'FO · usar fortalezas para aprovechar oportunidades' },
  { id: 'DO', label: 'DO · corregir debilidades aprovechando oportunidades' },
  { id: 'FA', label: 'FA · usar fortalezas para reducir amenazas' },
  { id: 'DA', label: 'DA · minimizar debilidades y evitar amenazas' },
]
export const NIVELES_RUBRICA = ['consolidado', 'desarrollo', 'atencion', 'prioridad']

// Principios a valorar (los del modelo propio del equipo se pueden añadir a mano).
export const PRINCIPIOS = [
  { id: 'of-salida', fase: 'Ofensiva', label: 'Salida de balón' },
  { id: 'of-progresion', fase: 'Ofensiva', label: 'Construcción y progresión' },
  { id: 'of-final', fase: 'Ofensiva', label: 'Finalización' },
  { id: 'of-estructura', fase: 'Ofensiva', label: 'Estructuras (3-1, 4-0) y juego con pívot' },
  { id: 'of-portero', fase: 'Ofensiva', label: 'Participación del portero' },
  { id: 'df-presion', fase: 'Defensiva', label: 'Presión alta y sobre balón' },
  { id: 'df-propio', fase: 'Defensiva', label: 'Defensa en campo propio' },
  { id: 'df-coberturas', fase: 'Defensiva', label: 'Coberturas, permutas y vigilancias' },
  { id: 'df-pivot', fase: 'Defensiva', label: 'Defensa del pívot y de segunda línea' },
  { id: 'tr-perdida', fase: 'Transiciones', label: 'Reacción tras pérdida' },
  { id: 'tr-recuperacion', fase: 'Transiciones', label: 'Recuperación y progresión' },
  { id: 'tr-repliegue', fase: 'Transiciones', label: 'Repliegue' },
]

// Dimensión humana: lo que observa el staff y lo que perciben los jugadores se guardan por separado.
export const ITEMS_HUMANOS = [
  { id: 'comunicacion', label: 'Comunicación' }, { id: 'compromiso', label: 'Compromiso' },
  { id: 'confianza', label: 'Confianza' }, { id: 'apoyo', label: 'Apoyo entre compañeros' },
  { id: 'errores', label: 'Gestión de errores' }, { id: 'adversidad', label: 'Respuesta ante la adversidad' },
  { id: 'ambiente', label: 'Ambiente del grupo' }, { id: 'roles', label: 'Claridad de roles' },
]
export const N_MIN_CUESTIONARIO = 5

const hoyISO = () => new Date().toISOString().slice(0, 10)
export const nuevoId = () => `ig${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function estadoVacio() {
  return { version: 1, textos: {}, rubrica: {}, dafo: [], matriz: { FO: [], DO: [], FA: [], DA: [] }, plan: [], humano: { staff: {}, cuestionario: [] }, descartadas: [], clasif: [] }
}

// Completa un estado antiguo/parcial sin pisar lo existente.
export function normalizar(e) {
  const v = estadoVacio()
  return { ...v, ...(e || {}), matriz: { ...v.matriz, ...(e?.matriz || {}) }, humano: { ...v.humano, ...(e?.humano || {}) } }
}

// Procedencia: toda edición actualiza fecha, vuelve a «sin validar» y guarda el valor previo.
export function meta(fuente = 'staff', fecha = hoyISO()) {
  return { fuente: FUENTES.includes(fuente) ? fuente : 'staff', fecha, validado: false }
}

export function editarCampo(item, patch, { fuente, fecha = hoyISO() } = {}) {
  const cambia = Object.keys(patch).some((k) => patch[k] !== item[k])
  if (!cambia) return item
  const previo = Object.fromEntries(Object.keys(patch).map((k) => [k, item[k]]))
  return { ...item, ...patch, fuente: fuente || item.fuente || 'staff', fecha, validado: false, previo: { ...previo, fecha: item.fecha } }
}

export const validar = (item, v = true) => ({ ...item, validado: !!v })

// --- Textos libres (resumen, balance, conclusiones, mensaje final) ---
export function setTexto(estado, clave, valor, opts) {
  const actual = estado.textos[clave] || { valor: '', ...meta(opts?.fuente, opts?.fecha) }
  return { ...estado, textos: { ...estado.textos, [clave]: editarCampo(actual, { valor }, opts) } }
}

// --- Rúbrica de principios ---
export function setRubrica(estado, principioId, patch, opts) {
  const actual = estado.rubrica[principioId] || { observado: '', evidencia: '', nivel: '', consecuencia: '', ...meta(opts?.fuente, opts?.fecha) }
  if (patch.nivel && !NIVELES_RUBRICA.includes(patch.nivel)) throw new Error(`nivel no válido: ${patch.nivel}`)
  return { ...estado, rubrica: { ...estado.rubrica, [principioId]: editarCampo(actual, patch, opts) } }
}

// Un principio solo cuenta como valorado con nivel Y comportamiento observado (no se aceptan casillas vacías).
export const principioValorado = (r) => !!(r && r.nivel && r.observado?.trim())

// --- Listas con id: DAFO y plan ---
function alta(lista, item, opts) { return [...lista, { id: nuevoId(), ...meta(opts?.fuente, opts?.fecha), ...item }] }
function edita(lista, id, patch, opts) { return lista.map((x) => (x.id === id ? editarCampo(x, patch, opts) : x)) }
const quita = (lista, id) => lista.filter((x) => x.id !== id)

export function addDafo(estado, item, opts) {
  if (!CUADRANTES.some((c) => c.id === item.cuadrante)) throw new Error('cuadrante no válido')
  return { ...estado, dafo: alta(estado.dafo, { descripcion: '', evidencia: '', repercusion: '', prioridad: 'media', actuacion: '', ...item }, opts) }
}
export const editDafo = (e, id, patch, opts) => ({ ...e, dafo: edita(e.dafo, id, patch, opts) })
export const removeDafo = (e, id) => ({ ...e, dafo: quita(e.dafo, id) })

export function addPlan(estado, item, opts) {
  return { ...estado, plan: alta(estado.plan, { tipo: 'colectivo', objetivo: '', indicadorId: '', responsable: '', revision: '', criterio: '', prioridad: 'media', ...item }, opts) }
}
export const editPlan = (e, id, patch, opts) => ({ ...e, plan: edita(e.plan, id, patch, opts) })
export const removePlan = (e, id) => ({ ...e, plan: quita(e.plan, id) })

export function addDecision(estado, cuadrante, texto) {
  if (!estado.matriz[cuadrante]) throw new Error('cuadrante de matriz no válido')
  const t = String(texto || '').trim()
  if (!t) return estado
  return { ...estado, matriz: { ...estado.matriz, [cuadrante]: [...estado.matriz[cuadrante], { id: nuevoId(), texto: t, ...meta() }] } }
}
export const removeDecision = (e, cuadrante, id) => ({ ...e, matriz: { ...e.matriz, [cuadrante]: quita(e.matriz[cuadrante], id) } })

// --- Dimensión humana ---
export function setObservacionStaff(estado, itemId, patch, opts) {
  const actual = estado.humano.staff[itemId] || { nivel: '', nota: '', ...meta(opts?.fuente || 'staff', opts?.fecha) }
  return { ...estado, humano: { ...estado.humano, staff: { ...estado.humano.staff, [itemId]: editarCampo(actual, patch, opts) } } }
}

// Respuesta anónima (sin jugador): { itemId: 1-5 }. Se ignoran valores fuera de escala.
export function addRespuesta(estado, respuestas, fecha = hoyISO()) {
  const limpia = {}
  ITEMS_HUMANOS.forEach((i) => { const n = Number(respuestas?.[i.id]); if (Number.isInteger(n) && n >= 1 && n <= 5) limpia[i.id] = n })
  if (!Object.keys(limpia).length) return estado
  return { ...estado, humano: { ...estado.humano, cuestionario: [...estado.humano.cuestionario, { id: nuevoId(), fecha, fuente: 'jugadores', respuestas: limpia }] } }
}
export const removeRespuesta = (e, id) => ({ ...e, humano: { ...e.humano, cuestionario: e.humano.cuestionario.filter((r) => r.id !== id) } })

// Media por ítem solo con n >= nMin: con menos respuestas el dato permitiría identificar a un jugador.
export function agregarCuestionario(cuestionario, nMin = N_MIN_CUESTIONARIO) {
  return ITEMS_HUMANOS.map((i) => {
    const v = cuestionario.map((r) => r.respuestas[i.id]).filter((x) => x != null)
    return { id: i.id, label: i.label, n: v.length, media: v.length >= nMin ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null }
  })
}

// --- Comprobaciones de calidad (avisos, no bloqueos) ---
export function revisarDafo(dafo) {
  const av = []
  dafo.forEach((d) => {
    if (!d.descripcion?.trim()) av.push({ id: d.id, aviso: 'Sin descripción' })
    else if (!d.evidencia?.trim()) av.push({ id: d.id, aviso: 'Sin evidencia: es una opinión, no un hecho' })
  })
  CUADRANTES.forEach((c) => { if (!dafo.some((d) => d.cuadrante === c.id)) av.push({ id: c.id, aviso: `${c.label}: vacío` }) })
  return av
}

export function revisarMatriz(matriz) {
  return MATRIZ.filter((m) => !(matriz[m.id] || []).length).map((m) => ({ id: m.id, aviso: `${m.id}: sin ninguna decisión concreta` }))
}

export function revisarPlan(plan, idsIndicadores = []) {
  const av = []
  if (plan.length < 3) av.push({ id: 'plan', aviso: `Hay ${plan.length} prioridades (recomendado 3-5)` })
  if (plan.length > 5) av.push({ id: 'plan', aviso: `Hay ${plan.length} prioridades: con tantas no se prioriza` })
  plan.forEach((p) => {
    const f = []
    if (!p.objetivo?.trim()) f.push('objetivo')
    if (!p.indicadorId) f.push('indicador de seguimiento')
    else if (idsIndicadores.length && !idsIndicadores.includes(p.indicadorId)) f.push('indicador existente')
    if (!p.responsable?.trim()) f.push('responsable')
    if (!p.revision) f.push('fecha de revisión')
    if (!p.criterio?.trim()) f.push('criterio de éxito')
    if (f.length) av.push({ id: p.id, aviso: `Falta: ${f.join(', ')}` })
  })
  return av
}

// --- Sugerencias derivadas (candidatas: nunca se guardan solas) ---
const DIM_TIPO = { 'Rendimiento competitivo': 'competitivo', 'Producción ofensiva': 'técnico-táctico', 'Rendimiento defensivo': 'técnico-táctico', Disponibilidad: 'físico' }
const DIM_IND = { 'Rendimiento competitivo': 'ptsPartido', 'Producción ofensiva': 'gf', 'Rendimiento defensivo': 'gc', Disponibilidad: 'asistencia' }

export function sugerencias(dimensiones = []) {
  const out = []
  dimensiones.forEach((d) => {
    const ev = d.criterios.filter((c) => c.nivel.id !== 'sin-muestra').map((c) => `${c.label}: ${c.valor} vs ${c.referencia}`).join('; ')
    if (d.nivel.id === 'consolidado') out.push({ clave: `ig-f-${d.dimension}`, tipo: 'dafo', cuadrante: 'F', descripcion: `${d.dimension}: nivel consolidado`, evidencia: ev })
    if (d.nivel.id === 'prioridad' || d.nivel.id === 'atencion') {
      out.push({ clave: `ig-d-${d.dimension}`, tipo: 'dafo', cuadrante: 'D', descripcion: `${d.dimension}: ${d.nivel.label.toLowerCase()}`, evidencia: ev })
      out.push({ clave: `ig-p-${d.dimension}`, tipo: 'plan', plan: { tipo: DIM_TIPO[d.dimension] || 'colectivo', objetivo: `Mejorar: ${d.dimension.toLowerCase()}`, indicadorId: DIM_IND[d.dimension] || '' }, evidencia: ev })
    }
  })
  return out
}
