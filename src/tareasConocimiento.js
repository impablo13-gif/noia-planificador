// Motor de conocimiento del banco de tareas (fútbol sala). Lee lo que está
// escrito en cada tarea y lo interpreta desde los fundamentos: qué
// condicionantes tiene (espacio, número, reglas, porterías…), qué
// comportamientos provocan esos condicionantes y por qué, y si lo que la
// tarea dice que trabaja coincide con lo que realmente provoca.
// Todo es derivado (no modifica la tarea), trazable (cada conclusión dice de
// qué texto sale) y gratuito (funciona en el navegador, sin IA de pago).
// Lo que no consta en la tarea se marca como «no consta»: nunca se inventa.

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// ---------- Taxonomía: conceptos y sus fundamentos ----------
export const CONCEPTOS = [
  { id: 'conservacion', dim: 'ataque', label: 'Conservación / posesión', claves: ['posesion', 'conservar', 'conservacion', 'mantener el balon', 'rondo'], fundamentos: ['apoyos', 'perfil corporal', 'exploración visual', 'pase', 'control orientado'] },
  { id: 'salida-presion', dim: 'ataque', label: 'Salida de balón ante presión', claves: ['salida de presion', 'salidas de presion', 'salir de presion', 'salida de balon', 'salir de la presion', 'superar la presion', 'iniciacion', 'ante presion', 'contra presion'], fundamentos: ['superioridad con el portero', 'apoyos por detrás del balón', 'fijar al presionante', 'pase al jugador libre', 'atacar la espalda de la primera línea'] },
  { id: 'progresion', dim: 'ataque', label: 'Progresión', claves: ['progresion', 'progresar', 'avanzar', 'superar linea', 'pase hacia delante', 'no se puede dar pase hacia atras'], fundamentos: ['orientación hacia portería', 'pase interior', 'conducción', 'fijación'] },
  { id: 'finalizacion', dim: 'ataque', label: 'Finalización', claves: ['finaliz', 'tiro', 'disparo', 'remate', 'definicion', 'segundo palo'], fundamentos: ['golpeo', 'perfil de tiro', 'llegada al segundo palo', 'decisión rápida'] },
  { id: 'amplitud', dim: 'ataque', label: 'Amplitud y profundidad', claves: ['amplitud', 'profundidad', 'abrir el campo', 'estirar'], fundamentos: ['ocupación de espacios', 'distancias entre jugadores', 'fijar al defensor'] },
  { id: 'movilidad', dim: 'ataque', label: 'Movilidad y desmarques', claves: ['movilidad', 'desmarque', 'desmarcarse', 'ruptura', 'movimiento sin balon', 'puertas atras', 'arrastre'], fundamentos: ['lectura del defensor', 'cambio de ritmo', 'timing del desmarque'] },
  { id: 'paredes', dim: 'ataque', label: 'Paredes, tercer hombre y triangulaciones', claves: ['pared', 'tercer hombre', 'triangul', 'sin devolucion', 'apoyo y ruptura'], fundamentos: ['apoyo-ruptura', 'pase de primeras', 'percepción del compañero libre'] },
  { id: 'rotaciones', dim: 'ataque', label: 'Rotaciones, bloqueos y dualidades', claves: ['rotacion', 'paralela', 'diagonal', 'permuta', 'circulacion', 'cruce', 'bloqueo', 'pantalla', 'dualidad'], fundamentos: ['sincronización', 'ocupación tras el pase', 'equilibrio en la rotación'] },
  { id: 'pivot', dim: 'ataque', label: 'Juego con pívot', claves: ['pivot', 'pivote', 'de espaldas', 'descarga', 'giro del pivot'], fundamentos: ['protección del balón', 'juego de espaldas', 'descarga y llegada', 'pase al pívot'] },
  { id: 'sistemas', dim: 'ataque', label: 'Sistemas (3-1, 4-0, 2-2)', claves: ['3-1', '4-0', '2-2', 'sistema'], fundamentos: ['ocupación racional', 'distancias', 'automatismos colectivos'] },
  { id: 'superioridad', dim: 'ataque', label: 'Superioridades e inferioridades', claves: ['superioridad', 'inferioridad', '2x1', '3x2', '2 vs 1', '3 vs 2', '4 vs 3', 'comodin'], fundamentos: ['fijar y pasar', 'identificar al jugador libre', 'atacar el espacio'] },
  { id: 'portero-jugador', dim: 'ataque', label: 'Portero-jugador (5x4) e incorporación del portero', claves: ['5x4', '5 vs 4', 'portero-jugador', 'portero jugador', '4x5', '4 vs 5'], fundamentos: ['circulación rápida', 'ocupación en 3-2 o 2-1-2', 'vigilancia del segundo palo'] },
  { id: 'presion', dim: 'defensa', label: 'Presión', claves: ['presion', 'presionar', 'pressing', 'recuperacion tras perdida', 'robo'], fundamentos: ['distancia defensor-poseedor', 'velocidad y trayectoria de aproximación', 'perfil defensivo', 'momento de activación', 'cierre de líneas de pase', 'coberturas'] },
  { id: 'defensa-zonal', dim: 'defensa', label: 'Defensa zonal y basculaciones', claves: ['zonal', 'bascul', 'rombo', '1-2-1', '1-1-2', 'media pista', 'bloque bajo'], fundamentos: ['orientación al balón', 'distancias entre líneas', 'comunicación', 'entregas y recibimientos'] },
  { id: 'defensa-individual', dim: 'defensa', label: 'Defensa individual y duelos', claves: ['individual', 'marcaje', '1 vs 1', '1x1', 'duelo'], fundamentos: ['posición entre par y portería', 'visión de balón y par', 'desplazamiento defensivo'] },
  { id: 'coberturas', dim: 'defensa', label: 'Coberturas, ayudas y permutas', claves: ['cobertura', 'ayuda', 'permuta defensiva', 'vigilancia', 'cambio defensivo', 'temporizar'], fundamentos: ['segunda línea', 'distancia de ayuda', 'comunicación', 'recuperar la posición'] },
  { id: 'anticipacion', dim: 'defensa', label: 'Anticipación e interceptación', claves: ['anticip', 'intercept', 'cortar el pase', 'linea de pase'], fundamentos: ['lectura del pasador', 'posición de partida', 'velocidad de reacción'] },
  { id: 'defensa-pivot', dim: 'defensa', label: 'Defensa del pívot', claves: ['defensa del pivot', 'defender al pivot', 'defender el pivot'], fundamentos: ['anticipación por delante o lateral', 'ayuda del ala', 'contacto legal'] },
  { id: 'transicion-of', dim: 'transicion', label: 'Transición ofensiva', claves: ['transicion ofensiva', 'contraataque', 'contragolpe', 'al robar', 'tras robo', 'oleada', 'salir rapido'], fundamentos: ['primer pase tras robo', 'ocupar carriles', 'atacar en superioridad'] },
  { id: 'transicion-def', dim: 'transicion', label: 'Transición defensiva y repliegue', claves: ['transicion defensiva', 'repliegue', 'replegar', 'tras perdida', 'balance defensivo', 'equilibrio defensivo', 'regresion'], fundamentos: ['reacción a la pérdida', 'temporizar', 'cerrar el centro', 'vuelta a la posición'] },
  { id: 'abp-esquina', dim: 'abp', label: 'Saque de esquina (SE)', claves: ['corner', 'saque de esquina', 'se ofensivo', 'se defensivo', '(se)'], fundamentos: ['bloqueos', 'timing de la llegada', 'roles de vigilancia'] },
  { id: 'abp-banda', dim: 'abp', label: 'Saque de banda (SBC, B.L., B.M.)', claves: ['saque de banda', 'banda corta', 'sbc', 'b.l.', 'b.m.'], fundamentos: ['pantallas', 'apoyo de seguridad', '4 segundos'] },
  { id: 'abp-faltas', dim: 'abp', label: 'Faltas, saque de centro y estrategias', claves: ['falta', 'saque de centro', 'estrategia', 'abp', 'doble penalti', 'penalti'], fundamentos: ['roles ensayados', 'variantes ante cambios defensivos'] },
  { id: 'pase', dim: 'tecnico', label: 'Pase', claves: ['pase', 'un toque', 'dos toques', 'primeras'], fundamentos: ['superficie de contacto', 'tensión del pase', 'perfil'] },
  { id: 'control', dim: 'tecnico', label: 'Control y recepción orientada', claves: ['control', 'recepcion', 'controles orientados', 'orientado'], fundamentos: ['perfil corporal', 'orientación del primer toque'] },
  { id: 'conduccion', dim: 'tecnico', label: 'Conducción, regate y fintas', claves: ['conduc', 'regate', 'finta', 'dribling', 'desborde'], fundamentos: ['protección', 'cambio de dirección con balón', 'engaño'] },
  { id: 'lateralidad', dim: 'tecnico', label: 'Uso de ambas piernas', claves: ['lateralidad', 'ambas piernas', 'pierna no dominante', 'uno con cada pierna'], fundamentos: ['simetría técnica', 'adaptación al perfil'] },
  { id: 'porteros', dim: 'tecnico', label: 'Técnica de portero', claves: ['blocaje', 'parada', 'saque del portero', 'manos', 'portero:'], fundamentos: ['posición de base', 'desplazamientos del portero', 'blocajes y desvíos'] },
  { id: 'decision', dim: 'cognitivo', label: 'Toma de decisiones', claves: ['toma de decisiones', 'decision', 'decidir', 'lectura', 'juego rapido'], fundamentos: ['percepción de opciones', 'selección de respuesta', 'velocidad de procesamiento'] },
  { id: 'percepcion', dim: 'cognitivo', label: 'Percepción y exploración visual', claves: ['percepcion', 'exploracion', 'campo visual', 'perfilarse', 'mirar antes'], fundamentos: ['escaneo antes de recibir', 'atención dividida', 'reconocimiento de señales'] },
  { id: 'atencion', dim: 'cognitivo', label: 'Atención y activación mental', claves: ['atencion', 'concentracion', 'activacion mental', 'reaccion', 'memoria'], fundamentos: ['atención selectiva', 'cambios de regla'] },
  { id: 'aceleracion', dim: 'fisico', label: 'Aceleraciones y velocidad', claves: ['velocidad', 'aceleracion', 'sprint', 'arrancada', 'explosiv'], fundamentos: ['espacio para acelerar', 'pausas suficientes', 'esfuerzos máximos cortos'] },
  { id: 'cambios-direccion', dim: 'fisico', label: 'Cambios de dirección y frenadas', claves: ['cambio de direccion', 'cambios de direccion', 'agilidad', 'frenar', 'desaceleracion'], fundamentos: ['espacio reducido', 'densidad de jugadores', 'duelos'] },
  { id: 'resistencia', dim: 'fisico', label: 'Resistencia intermitente', claves: ['resistencia', 'intermitente', 'repetir esfuerzos', 'aerobico'], fundamentos: ['duración del trabajo', 'relación trabajo-pausa', 'continuidad del juego'] },
  { id: 'fuerza', dim: 'fisico', label: 'Fuerza, contactos y saltos', claves: ['fuerza', 'potencia', 'salto', 'pliometr', 'contacto'], fundamentos: ['contactos y duelos', 'saltos y frenadas'] },
  { id: 'coordinacion', dim: 'fisico', label: 'Coordinación y activación', claves: ['coordinacion', 'escalera', 'flexibilidad articular', 'movilidad articular', 'activacion', 'estiramiento'], fundamentos: ['patrones motores', 'activación neuromuscular'] },
]

const POR_ID = Object.fromEntries(CONCEPTOS.map((c) => [c.id, c]))
export const conceptoPorId = (id) => POR_ID[id]
export const DIMENSIONES = [
  { id: 'ataque', label: 'Ataque' }, { id: 'defensa', label: 'Defensa' }, { id: 'transicion', label: 'Transiciones' }, { id: 'abp', label: 'ABP' },
  { id: 'tecnico', label: 'Técnica' }, { id: 'cognitivo', label: 'Percepción y decisión' }, { id: 'fisico', label: 'Físico' },
]

// Contenido declarado (código de Nexo) → conceptos que implica.
const CONTENIDO_CONCEPTOS = { AP: ['conservacion', 'progresion'], DP: ['defensa-zonal', 'coberturas'], TO: ['transicion-of'], TD: ['transicion-def'], ABP: ['abp-faltas'], '5x4': ['portero-jugador'], POR: ['porteros'] }

export function textoDe(t) {
  return [t.nombre, t.titulo, t.objetivo, t.objetivosTexto, t.descripcion, Array.isArray(t.pautas) ? t.pautas.join('\n') : t.pautas, t.accionTactica, t.habilidades, t.estrategia, t.situacion, t.coordinacion, t.observaciones, t.consigna].filter(Boolean).join('\n')
}

// ---------- Fase 1: extracción (sin inventar) ----------
export function extraer(t) {
  const txt = textoDe(t)
  const n = norm(txt)
  // En fútbol sala nunca hay más de 12 por equipo: «40x20» son medidas, no jugadores.
  const enf = [...n.matchAll(/(\d{1,2})\s*(?:vs|v|x|contra)\s*(\d{1,2})(?!\s*m)/g)].find((m) => Number(m[1]) <= 12 && Number(m[2]) <= 12)
    // «2 equipos de 5 jugadores» = 5 contra 5; «partido real» = 5 contra 5 con porteros.
    || (() => { const m = n.match(/2 equipos de (\d)\b/); return m ? [null, m[1], m[1]] : null })()
    || (/partido real|^(at |tj )?partido (en|real)/.test(norm(t.nombre || t.titulo)) ? [null, '5', '5'] : null)
  const comodines = (() => {
    const m = n.match(/\+\s*(\d)\s*(?:c\b|comod)/) || n.match(/(\d)\s*comodin/)
    if (m) return Number(m[1])
    return /comodin|\+\s*c\b/.test(n) ? 1 : 0
  })()
  // La organización se lee de la descripción, no del objetivo declarado.
  const org = norm(textoDe({ ...t, objetivo: '', objetivosTexto: '' }))
  const dim = n.match(/(\d{1,2})\s*x\s*(\d{1,2})\s*(?:m\b|metros)/) || n.match(/(\d{2})\s*x\s*(\d{2})/) || String(t.espacio || '').match(/(\d{1,2})\s*x\s*(\d{1,2})/)
  const espacio = dim ? { largo: Math.max(Number(dim[1]), Number(dim[2])), ancho: Math.min(Number(dim[1]), Number(dim[2])) } : null
  const porteros = (/\bporteros?\b|\bgk\b|\+\s*p\b|partido real/.test(org) && !/sin portero/.test(org)) || /^manos\b/.test(norm(t.nombre))
  const porterias = porteros || (/porteri|\bgol\b|finaliz|tiro|miniporter/.test(org) && !/sin porteri/.test(org))
  const dur = n.match(/(\d{1,2})\s*(?:'|’|´|min\b|minutos)/) || String(t.duracion || '').match(/(\d+)/)
  const series = n.match(/(\d{1,2})\s*(?:series de|x)\s*(\d{1,2})\s*(?:'|min)/)
  const material = ['conos', 'petos', 'picas', 'vallas', 'aros', 'escalera', 'miniporterias', 'porterias pequenas', 'balones', 'peanas', 'gomas'].filter((m) => n.includes(m))
  const a = enf ? Number(enf[1]) : null
  const b = enf ? Number(enf[2]) : null
  return {
    nombre: t.nombre || t.titulo || 'Sin nombre',
    objetivoDeclarado: t.objetivo || t.objetivosTexto || '',
    enfrentamiento: enf ? { a, b } : null,
    comodines,
    jugadores: enf ? a + b + comodines : Number(t.jugadores) || null,
    porteros,
    porterias,
    espacio,
    duracionMin: dur ? Number(dur[1]) : null,
    series: series ? { n: Number(series[1]), min: Number(series[2]) } : null,
    material,
    reglas: txt.split(/\n|\.\s/).map((l) => l.trim()).filter((l) => /(m[aá]ximo|s[oó]lo|obligatori|no se puede|no puede|prohibid|vale doble|gol vale|si hay gol|toques?)/i.test(l)).slice(0, 8),
    variantes: txt.split(/\n/).map((l) => l.trim()).filter((l) => /variante|progresi[oó]n|a la se[nñ]al|ampliamos|reducimos/i.test(l)).slice(0, 5),
    momento: t.momento || '',
    noConsta: [
      !enf && !t.jugadores && 'número de jugadores',
      !espacio && 'dimensiones del espacio',
      !dur && 'duración',
      !(t.objetivo || t.objetivosTexto) && 'objetivo declarado',
    ].filter(Boolean),
  }
}

// ---------- Fases 2 y 3: condicionantes → comportamientos (mecanismo) ----------
function condicionantes(t, e) {
  const n = norm(textoDe(t))
  const out = []
  const add = (id, label, mecanismo, favorece, fisico = [], cognitivo = []) => out.push({ id, label, mecanismo, favorece, fisico, cognitivo })
  const m2 = e.espacio && e.jugadores ? (e.espacio.largo * e.espacio.ancho) / e.jugadores : null
  if (e.enfrentamiento) {
    const { a, b } = e.enfrentamiento
    const ataque = a + e.comodines
    if (b === 0) add('sin-oposicion', 'Sin oposición', 'Sin defensores el jugador repite el gesto sin leer a un rival: mucha repetición, poca incertidumbre.', ['pase', 'control'], ['coordinacion'])
    else if (ataque > b) add('superioridad', `Superioridad ${ataque} contra ${b}${e.comodines ? ` (con ${e.comodines} comodín${e.comodines > 1 ? 'es' : ''})` : ''}`, 'El equipo con balón siempre tiene un jugador libre: se favorece encontrarlo (fijar y pasar, apoyos). El que defiende en inferioridad está obligado a bascular, temporizar y cerrar líneas de pase.', ['conservacion', 'superioridad', 'defensa-zonal', 'coberturas'], [], ['decision', 'percepcion'])
    else if (ataque === b) add('igualdad', `Igualdad ${a} contra ${b}`, 'Sin jugador libre de partida: hay que generarlo con movilidad o ganando duelos. Es lo más parecido a la competición.', ['movilidad', 'defensa-individual'], ['cambios-direccion'], ['decision'])
    else add('inferioridad', `Inferioridad ${ataque} contra ${b}`, 'El equipo con balón está en desventaja: se favorece proteger, temporizar y conducir para fijar; quien defiende puede presionar con ventaja.', ['presion', 'conduccion'], [], ['decision'])
  }
  if (m2 != null) {
    // Referencia: en el partido hay unos 80 m² por jugador de campo (800 m² / 10).
    if (m2 < 35) add('espacio-reducido', `Espacio reducido (${Math.round(m2)} m² por jugador; el partido ronda 80)`, 'Poco espacio por jugador: menos tiempo para decidir, rival siempre cerca, más contactos, frenadas y cambios de dirección. Favorece presión, protección y juego a pocos toques.', ['presion', 'conservacion'], ['cambios-direccion', 'fuerza'], ['decision', 'percepcion'])
    else if (m2 > 95) add('espacio-amplio', `Espacio amplio (${Math.round(m2)} m² por jugador; más que en el partido)`, 'Más espacio por jugador que en el partido: más carrera, aceleraciones largas, transiciones y profundidad; menos presión sobre el balón.', ['amplitud', 'transicion-of', 'transicion-def'], ['aceleracion', 'resistencia'])
    else if (m2 >= 65) add('espacio-partido', `Espacio de partido (${Math.round(m2)} m² por jugador)`, 'Espacio por jugador parecido al del partido: los tiempos de decisión y las distancias se parecen a la competición.', [])
    else add('espacio-medio', `Espacio intermedio (${Math.round(m2)} m² por jugador)`, 'Algo menos espacio que en el partido: un poco más de presión y de duelos sin perder el sentido del juego.', [], ['cambios-direccion'])
  }
  const toques = n.match(/(?:a|maximo|max\.?)\s*(\d)\s*toques?/) || n.match(/(\d)\s*toques?\s*(?:obligatorios|maximo)/) || (/un toque|de primeras|a 1 toque/.test(n) ? [null, '1'] : null)
  if (toques) add('toques', `Limitación a ${toques[1]} toque${toques[1] === '1' ? '' : 's'}`, 'Con los toques limitados hay que mirar y decidir antes de recibir y ofrecer apoyos constantes: sube la velocidad de juego y baja la conducción.', ['pase', 'control', 'paredes', 'conservacion'], [], ['percepcion', 'decision'])
  if (/obligatori/.test(n) && /toques/.test(n)) add('toques-obligatorios', 'Toques obligatorios', 'Obliga a controlar y después jugar: control orientado y perfil; puede ralentizar el juego si no se ajusta.', ['control', 'lateralidad'])
  if (/sin devolucion|no se la puedo devolver|no se puede devolver/.test(n)) add('sin-devolucion', 'Prohibida la devolución', 'Sin devolver al que pasa, la circulación necesita un tercer hombre: obliga a moverse al resto y a mirar más allá del pasador.', ['paredes', 'movilidad'], [], ['percepcion'])
  if (/pase hacia atras|pase atras|solo hacia delante/.test(n) && /no se puede|prohib|sin/.test(n)) add('sin-pase-atras', 'Prohibido el pase hacia atrás', 'Obliga a progresar o conducir: más intención vertical, más pérdidas y por tanto más transiciones.', ['progresion', 'conduccion', 'transicion-def'], [], ['decision'])
  if (e.porterias) add('porterias', e.porteros ? 'Porterías con porteros' : 'Porterías o finalización', 'Hay dónde marcar: el juego tiene dirección y objetivo, como el partido. Aparecen progresión, finalización y defensa de la portería.', ['finalizacion', 'progresion'])
  else if (e.enfrentamiento && e.enfrentamiento.b > 0) add('sin-direccion', 'Sin portería (posesión)', 'Sin portería a la que atacar: trabaja conservar y presionar, pero no progresar ni finalizar.', ['conservacion', 'presion'])
  if (/conos|derrib|zona de gol|linea de fondo|pasar la linea/.test(n) && !e.porteros) add('objetivo-alternativo', 'Gol alternativo (conos, línea…)', 'Cambiar la forma de marcar orienta el comportamiento: gol en línea favorece conducir y progresar; derribar conos, precisión y amplitud.', ['progresion'])
  if (/al robar|tras robo|al recuperar|transicion|oleada|contraataque|cambio de rol|si pierde|regresion/.test(n)) add('transiciones', 'Cambio inmediato de rol (transiciones)', 'Recuperar o perder tiene consecuencia inmediata: se entrenan la reacción tras pérdida (presión inmediata o repliegue) y el primer pase tras robo.', ['transicion-of', 'transicion-def', 'presion'], ['aceleracion'], ['decision'])
  if (/pivot|pivote/.test(n)) add('pivot', 'Pívot o apoyos fijos', 'Un apoyo de espaldas o en los fondos ofrece pase interior y descarga: se trabaja el juego con pívot (o su defensa).', ['pivot', 'paredes'], ['fuerza'])
  if (/vale doble|vale 2|punto extra|gol premio|bonus/.test(n)) {
    const robo = /robar|robo|recuper/.test(n)
    add('premio', robo ? 'Premio por robar (en campo rival)' : 'Puntuación con premio', robo ? 'Premiar el robo hace que merezca la pena salir a presionar: aparecen la presión adelantada y el ataque rápido tras recuperar.' : 'Premiar una acción la hace más frecuente sin dar la solución: refuerza un comportamiento concreto.', robo ? ['presion', 'transicion-of'] : [], robo ? ['aceleracion'] : [], ['decision'])
  }
  if (/a la senal|a la voz|segun el color|numero que|estimulo|reaccion/.test(n)) add('senales', 'Señales o estímulos externos', 'Responder a una señal añade percepción y reacción.', [], ['aceleracion'], ['atencion', 'percepcion'])
  if (/contrarreloj|tiempo limitado|en menos de|segundos para/.test(n)) add('tiempo', 'Tiempo limitado', 'La presión del tiempo acelera las decisiones y sube la intensidad.', [], ['resistencia'], ['decision'])
  return out
}

// Las claves cuentan al principio de una palabra («tiro» no vale dentro de «retiro»).
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const REGEX_CLAVE = new Map()
const contiene = (n, k) => {
  if (!REGEX_CLAVE.has(k)) REGEX_CLAVE.set(k, new RegExp(`(^|[^a-z0-9])${escapar(norm(k).trim())}`))
  return REGEX_CLAVE.get(k).test(n)
}
const conceptosEn = (texto) => {
  // «movilidad articular» es físico, no movilidad táctica.
  const n = ` ${norm(texto).replace(/movilidad articular/g, 'flexibilidad articular')} `
  const ids = CONCEPTOS.filter((c) => c.claves.some((k) => contiene(n, k))).map((c) => c.id)
  // «Salida de presión» es atacar la presión: solo cuenta como presionar si se nombra aparte.
  if (ids.includes('salida-presion') && ids.includes('presion') && !POR_ID.presion.claves.some((k) => contiene(n.replace(SALIDA_PRESION, ' '), k))) return ids.filter((id) => id !== 'presion')
  return ids
}
const SALIDA_PRESION = /sal(ir|ida|idas|imos)( de)?( la)? presion|superar la presion|ante (la )?presion|contra (la )?presion/g

// Prefijos con los que el club nombra las tareas («FIN Oleadas…», «PJ 5x4»…).
const PREFIJOS = { FIN: ['finalizacion'], TRA: ['transicion-of', 'transicion-def'], PJ: ['portero-jugador'], ABP: ['abp-faltas'], MANOS: ['porteros'], SP: ['salida-presion'], SBC: ['abp-banda'], SBM: ['abp-banda'], SBL: ['abp-banda'] }
export const prefijoDe = (t) => String(t.nombre || t.titulo || '').trim().match(/^([A-Za-z]{2,5})\b/)?.[1].toUpperCase() || ''

function conceptosDeclarados(t) {
  const ids = new Set(conceptosEn([t.nombre, t.titulo, t.objetivo, t.objetivosTexto, t.accionTactica, t.estrategia].filter(Boolean).join(' ')))
  ;(CONTENIDO_CONCEPTOS[t.contenido] || []).forEach((id) => ids.add(id))
  String(t.nombre || '').split(/\s+/).slice(0, 2).forEach((w) => (PREFIJOS[w.toUpperCase()] && w === w.toUpperCase() ? PREFIJOS[w.toUpperCase()] : []).forEach((id) => ids.add(id)))
  return [...ids]
}

// ---------- Fase 4: metodología ----------
function metodologia(e, conds) {
  const tiene = (id) => conds.some((c) => c.id === id)
  const oposicion = e.enfrentamiento ? e.enfrentamiento.b > 0 : null
  let rep = 0
  if (oposicion) rep++
  if (tiene('porterias')) rep++
  if (e.enfrentamiento && e.enfrentamiento.a >= 3 && e.enfrentamiento.b >= 3) rep++
  if (tiene('transiciones') || tiene('igualdad')) rep++
  rep = Math.min(3, rep)
  const tipo = oposicion === false ? 'Analítica (sin oposición)'
    : !e.enfrentamiento ? 'No consta la organización'
      : e.enfrentamiento.a + e.enfrentamiento.b >= 8 && tiene('porterias') ? 'Juego real o global'
        : tiene('porterias') ? 'Situación de juego (reducido con dirección)'
          : 'Juego de posición o posesión'
  return {
    tipo,
    representatividad: rep,
    incertidumbre: Math.min(3, (oposicion ? 1 : 0) + (tiene('igualdad') || tiene('transiciones') ? 1 : 0) + (tiene('senales') || tiene('superioridad') ? 1 : 0)),
    autonomia: tiene('toques') || tiene('sin-pase-atras') || tiene('sin-devolucion') ? 'Guiada: las reglas condicionan la solución' : oposicion ? 'Alta: el jugador elige la solución' : 'Baja: el ejercicio marca el gesto',
    transferencia: rep >= 3 ? 'Alta' : rep === 2 ? 'Media' : 'Baja',
  }
}

// ---------- Exigencia física (teórica) ----------
function exigenciaFisica(e, conds) {
  const fisicos = new Set(conds.flatMap((c) => c.fisico))
  let p = 0
  if (fisicos.has('cambios-direccion')) p++
  if (fisicos.has('aceleracion')) p++
  if (conds.some((c) => c.id === 'igualdad' || c.id === 'transiciones')) p++
  if (e.duracionMin && e.duracionMin >= 12 && !e.series) p++
  if (conds.some((c) => c.id === 'sin-oposicion')) p = Math.max(0, p - 1)
  return {
    nivel: p >= 3 ? 'alta' : p === 2 ? 'media' : 'baja',
    estimulos: [...fisicos].map((id) => POR_ID[id]?.label).filter(Boolean),
    nota: 'Exigencia teórica según la organización. La carga real depende de cómo se juegue: contrástala con el RPE de la sesión.',
  }
}

// ---------- Fase 5: evaluación (pretende frente a provoca) ----------
function evaluacion(e, conds, declarados, provocados, met) {
  const fuertes = []
  const limitaciones = []
  const riesgos = []
  const tacticos = (id) => POR_ID[id] && !['tecnico', 'fisico', 'cognitivo'].includes(POR_ID[id].dim)
  const favorecidos = declarados.filter((id) => provocados.includes(id))
  const sinApoyo = declarados.filter((id) => tacticos(id) && !provocados.includes(id))
  if (favorecidos.length) fuertes.push(`Las reglas favorecen lo que la tarea dice trabajar: ${favorecidos.map((id) => POR_ID[id].label.toLowerCase()).join(', ')}.`)
  if (sinApoyo.length) riesgos.push(`Dice trabajar ${sinApoyo.map((id) => POR_ID[id].label.toLowerCase()).join(', ')}, pero ningún condicionante escrito lo provoca: dependerá de tus consignas y correcciones.`)
  if (met.transferencia === 'Alta') fuertes.push('Muy parecida al partido (oposición, dirección y número): buena transferencia.')
  if (met.transferencia === 'Baja' && e.enfrentamiento) limitaciones.push('Poco parecida al partido: útil para aprender, pero conviene progresar a una situación con oposición y portería.')
  if (conds.some((c) => c.id === 'sin-direccion')) limitaciones.push('Sin portería: no entrena progresar ni finalizar.')
  if (e.noConsta.length) limitaciones.push(`No consta: ${e.noConsta.join(', ')}.`)
  if (conds.some((c) => c.id === 'espacio-reducido') && conds.some((c) => c.id === 'toques') && e.enfrentamiento && e.enfrentamiento.a + e.comodines <= e.enfrentamiento.b) riesgos.push('Espacio reducido, pocos toques y sin superioridad: puede romperse el juego; ajusta con un comodín o más espacio.')
  return {
    fuertes,
    limitaciones,
    riesgos,
    dificultad: Math.min(3, (conds.some((c) => c.id === 'espacio-reducido') ? 1 : 0) + (conds.some((c) => c.id === 'toques') ? 1 : 0) + (conds.some((c) => c.id === 'igualdad' || c.id === 'inferioridad') ? 1 : 0)),
    exigenciaCognitiva: Math.min(3, new Set(conds.flatMap((c) => c.cognitivo)).size),
  }
}

// ---------- Variantes con qué cambia ----------
export function variantesDe(e, conds) {
  const tiene = (id) => conds.some((c) => c.id === id)
  const out = []
  if (e.espacio) {
    out.push({ tipo: 'Menos espacio', cambio: `Reducir a ${Math.round(e.espacio.largo * 0.8)}x${Math.round(e.espacio.ancho * 0.8)} m`, efecto: 'Menos tiempo de decisión y más presión; más cambios de dirección y duelos.' })
    out.push({ tipo: 'Más espacio', cambio: `Ampliar a ${Math.round(e.espacio.largo * 1.2)}x${Math.round(e.espacio.ancho * 1.2)} m`, efecto: 'Más tiempo con balón y más carrera; más sencilla y con aceleraciones largas.' })
  }
  if (tiene('superioridad')) out.push({ tipo: 'Más compleja', cambio: 'Quitar el comodín (igualdad)', efecto: 'Hay que generar el jugador libre: más movilidad y duelos, más parecido al partido.' })
  else out.push({ tipo: 'Más sencilla', cambio: 'Añadir un comodín para el equipo con balón', efecto: 'Siempre hay un jugador libre: más éxito en la posesión y menos presión efectiva.' })
  if (tiene('toques')) out.push({ tipo: 'Más libertad', cambio: 'Liberar los toques', efecto: 'Aparecen conducción y 1x1; baja la exigencia perceptiva.' })
  else out.push({ tipo: 'Más velocidad de decisión', cambio: 'Limitar a 2 toques (1 en zona de finalización)', efecto: 'Obliga a explorar antes de recibir; menos conducción.' })
  if (!tiene('transiciones')) out.push({ tipo: 'Más intensidad', cambio: 'Al robar, atacar de inmediato otra portería u oleada', efecto: 'Introduce transiciones: reacción tras pérdida, primer pase tras robo y aceleraciones repetidas.' })
  if (!tiene('senales')) out.push({ tipo: 'Más incertidumbre', cambio: 'A la señal cambia la portería o el equipo que ataca', efecto: 'Más percepción y reacción; menos previsible.' })
  if (!tiene('porterias')) out.push({ tipo: 'Más transferencia', cambio: 'Añadir porterías o porteros', efecto: 'Da dirección: aparecen progresión, finalización y defensa de portería.' })
  if (!tiene('premio')) out.push({ tipo: 'Reforzar un comportamiento', cambio: 'Gol vale doble tras tercer hombre (o tras robo en campo rival)', efecto: 'El comportamiento premiado aparece más sin dictar la solución.' })
  if (e.jugadores && e.jugadores >= 8) out.push({ tipo: 'Menos jugadores', cambio: 'Pasar a dos campos con la mitad de jugadores', efecto: 'Más participación por jugador y más duelos; sube la densidad de acciones.' })
  return out
}

// ---------- Ficha completa ----------
export function analizarTarea(t) {
  const e = extraer(t)
  const conds = condicionantes(t, e)
  const declarados = conceptosDeclarados(t)
  const provocados = [...new Set(conds.flatMap((c) => c.favorece))]
  const conceptos = [...new Set([...declarados, ...provocados, ...conceptosEn(textoDe(t)), ...conds.flatMap((c) => [...c.fisico, ...c.cognitivo])])].filter((id) => POR_ID[id])
  const met = metodologia(e, conds)
  return {
    id: t.id,
    extraccion: e,
    condicionantes: conds,
    declarados,
    provocados,
    conceptos,
    porDimension: Object.fromEntries(DIMENSIONES.map((d) => [d.id, conceptos.filter((id) => POR_ID[id].dim === d.id)])),
    mecanismos: conceptos.filter((id) => provocados.includes(id) || declarados.includes(id)).map((id) => ({
      id,
      concepto: POR_ID[id].label,
      fundamentos: POR_ID[id].fundamentos,
      porque: conds.filter((c) => c.favorece.includes(id) || c.fisico.includes(id) || c.cognitivo.includes(id)).map((c) => c.label),
    })),
    metodologia: met,
    fisico: exigenciaFisica(e, conds),
    evaluacion: evaluacion(e, conds, declarados, provocados, met),
    variantes: variantesDe(e, conds),
  }
}

export function analizarBanco(tareas) {
  return new Map(tareas.map((t) => [t.id, analizarTarea(t)]))
}

// ---------- Búsqueda por conceptos ----------
const SINONIMOS = [
  [/agresiv|intensidad defensiva|apretar|llegar antes|acortar|aproximacion/, ['presion', 'anticipacion', 'defensa-individual']],
  [/salir|salida de balon|iniciacion|sacar el balon/, ['conservacion', 'progresion', 'superioridad']],
  [/llegar tarde|distancia del poseedor|trayectoria/, ['presion', 'coberturas']],
  [/pivot rival|defender al pivot/, ['defensa-pivot', 'anticipacion']],
  [/marcar goles|no marcamos|pegada|puerta/, ['finalizacion']],
  [/perdemos el balon|perdidas|nos contraatacan/, ['transicion-def']],
  [/correr|condicion fisica|intensa|cansar/, ['resistencia', 'aceleracion', 'cambios-direccion']],
  [/pensar|leer el juego|inteligencia|cabeza/, ['decision', 'percepcion']],
  [/esquina|corner/, ['abp-esquina']], [/banda/, ['abp-banda']],
]

// Conceptos de la consulta con su peso: lo dicho directamente pesa 1; lo
// deducido por sinónimos, 0,5.
function conceptosConPeso(texto) {
  const n = ` ${norm(texto)} `
  const pesos = new Map()
  const poner = (id, p) => pesos.set(id, Math.max(pesos.get(id) || 0, p))
  CONCEPTOS.filter((c) => c.claves.some((k) => contiene(n, k)) || n.includes(norm(c.label))).forEach((c) => poner(c.id, 1))
  SINONIMOS.filter(([re]) => re.test(n)).forEach(([, ids]) => ids.forEach((id) => poner(id, 0.5)))
  // «Salir ante (la) presión» es atacar contra la presión, no presionar.
  if (/sal(ir|ida|imos).{0,25}presion|superar la presion|contra la presion|ante (la )?presion/.test(n)) {
    pesos.delete('presion')
    poner('salida-presion', 1)
  }
  return pesos
}

export const conceptosDeConsulta = (texto) => [...conceptosConPeso(texto).keys()]

const VACIAS = new Set(['tareas', 'tarea', 'para', 'mejorar', 'trabajar', 'ejercicio', 'ejercicios', 'quiero', 'equipo', 'nuestro', 'nuestra', 'como', 'donde', 'cuando', 'sobre', 'con', 'sin', 'los', 'las', 'del', 'una', 'que', 'por'])
const limpio = (s) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim()

// Dos tareas son la misma si coinciden nombre (sin prefijo) y comienzo de la descripción.
export const claveDuplicado = (t) => `${limpio(t.nombre || t.titulo).replace(/^(tj|at|df|tarea jugada) /, '')}|${limpio(t.descripcion || textoDe(t)).slice(0, 80)}`

export function quitarDuplicados(lista, tareaDe = (x) => x) {
  const vistos = new Map()
  const out = []
  lista.forEach((x) => {
    const k = claveDuplicado(tareaDe(x))
    if (vistos.has(k)) { vistos.get(k).duplicados++; return }
    const y = { ...x, duplicados: 0 }
    vistos.set(k, y)
    out.push(y)
  })
  return out
}

export function buscarTareas(tareas, consulta, { analisis = null, max = 30 } = {}) {
  const pesos = conceptosConPeso(consulta)
  const q = norm(consulta)
  const frase = limpio(consulta)
  const palabras = frase.split(' ').filter((w) => w.length > 2 && !VACIAS.has(w))
  const enfQ = q.match(/(\d{1,2})\s*(?:vs|v|x|contra)\s*(\d{1,2})/)
  const quiere = {
    calentamiento: /calenta|activacion/.test(q),
    calma: /vuelta a la calma/.test(q),
    porteros: /\bporter|\bgk\b/.test(q) && !/portero.jugador|5x4|4x5/.test(q),
  }
  const lista = tareas.map((t) => {
    const a = analisis?.get(t.id) || analizarTarea(t)
    let puntos = 0
    const razones = []
    const nombre = limpio(t.nombre || t.titulo)
    const objetivo = limpio(t.objetivo || t.objetivosTexto)
    const texto = limpio(textoDe(t))
    // Lo que el entrenador escribió manda: la frase buscada en el nombre o en el objetivo.
    if (frase.length >= 3 && nombre.includes(frase)) { puntos += 6; razones.push('el nombre coincide con lo que buscas') } else if (frase.length >= 3 && objetivo.includes(frase)) { puntos += 4; razones.push('su objetivo lo dice') } else if (frase.length >= 4 && texto.includes(frase)) puntos += 2
    pesos.forEach((p, id) => {
      if (a.declarados.includes(id)) { puntos += 4 * p; razones.push(`dice trabajar ${POR_ID[id].label.toLowerCase()}`) } else if (a.provocados.includes(id)) { puntos += 2 * p; if (p === 1) razones.push(`sus reglas provocan ${POR_ID[id].label.toLowerCase()}`) } else if (a.conceptos.includes(id)) puntos += 1 * p
    })
    if (enfQ && a.extraccion.enfrentamiento && String(a.extraccion.enfrentamiento.a) === enfQ[1] && String(a.extraccion.enfrentamiento.b) === enfQ[2]) { puntos += 5; razones.push(`${enfQ[1]} contra ${enfQ[2]}`) }
    if (quiere.calentamiento && (t.momento === 'Calentamiento' || /calenta/.test(nombre))) { puntos += 4; razones.push('es de calentamiento') }
    if (quiere.calma && t.momento === 'Vuelta a la calma') { puntos += 4; razones.push('es de vuelta a la calma') }
    if (quiere.porteros && a.declarados.includes('porteros')) { puntos += 5; razones.push('trabajo específico de porteros') } else if (quiere.porteros && a.extraccion.porteros) puntos += 1
    puntos += palabras.filter((w) => nombre.includes(w)).length + palabras.filter((w) => texto.includes(w)).length * 0.3
    return { tarea: t, analisis: a, puntos: Math.round(puntos * 10) / 10, razones }
  }).filter((x) => x.puntos >= 2).sort((a, b) => b.puntos - a.puntos)
  // Solo las claramente relevantes (cerca de la mejor), sin repetidas; si quedan
  // muy pocas, se abre un poco el margen.
  const mejor = lista[0]?.puntos || 0
  const cerca = lista.filter((x) => x.puntos >= mejor * 0.6)
  return quitarDuplicados(cerca.length >= 8 ? cerca : lista.filter((x) => x.puntos >= mejor * 0.4), (x) => x.tarea).slice(0, max)
}

// ---------- Relaciones ----------
export function similitud(a, b) {
  const B = new Set(b.conceptos)
  const inter = a.conceptos.filter((x) => B.has(x)).length
  return inter / Math.max(1, Math.sqrt(a.conceptos.length * b.conceptos.length))
}

export function progresionDe(conceptoId, todas) {
  return todas.filter((a) => a.provocados.includes(conceptoId) || a.declarados.includes(conceptoId))
    .sort((a, b) => a.metodologia.representatividad - b.metodologia.representatividad || a.evaluacion.dificultad - b.evaluacion.dificultad)
}

export function relacionadas(objetivo, todas, { max = 5 } = {}) {
  const otras = todas.filter((a) => a.id !== objetivo.id).map((a) => ({ a, s: similitud(objetivo, a) })).filter((x) => x.s > 0)
  // Contenido principal: el táctico que declara y que sus reglas provocan; si no, el declarado.
  const tactico = (id) => !['tecnico', 'fisico', 'cognitivo'].includes(POR_ID[id]?.dim)
  const principal = objetivo.declarados.find((id) => tactico(id) && objetivo.provocados.includes(id)) || objetivo.declarados.find(tactico) || objetivo.provocados.find(tactico) || objetivo.provocados[0]
  return {
    principal,
    similares: otras.filter((x) => x.s >= 0.5).sort((x, y) => y.s - x.s).slice(0, max).map((x) => x.a),
    complementarias: otras.filter((x) => principal && x.a.conceptos.includes(principal) && x.a.fisico.nivel !== objetivo.fisico.nivel).sort((x, y) => y.s - x.s).slice(0, max).map((x) => x.a),
    // Escalera: hasta 2 tareas por nivel de parecido al partido (0 → 3).
    progresion: principal ? [0, 1, 2, 3].flatMap((nivel) => progresionDe(principal, todas).filter((x) => x.metodologia.representatividad === nivel).sort((x, y) => similitud(objetivo, y) - similitud(objetivo, x)).slice(0, 2)) : [],
  }
}

// ---------- Carencias del banco ----------
export function carenciasBanco(todas) {
  const total = todas.length || 1
  const cuenta = Object.fromEntries(CONCEPTOS.map((c) => [c.id, 0]))
  todas.forEach((a) => a.conceptos.forEach((id) => { cuenta[id]++ }))
  const pct = (n) => Math.round((n / total) * 100)
  const porDim = Object.fromEntries(DIMENSIONES.map((d) => [d.id, todas.filter((a) => a.porDimension[d.id].length).length]))
  const conPortero = todas.filter((a) => a.extraccion.porteros).length
  const transferenciaAlta = todas.filter((a) => a.metodologia.transferencia === 'Alta').length
  const avisos = []
  const pocos = CONCEPTOS.filter((c) => !['coordinacion', 'atencion', 'lateralidad', 'porteros'].includes(c.id) && cuenta[c.id] < Math.max(3, total * 0.03))
  if (pocos.length) avisos.push(`Contenidos poco representados: ${pocos.map((c) => c.label.toLowerCase()).join(', ')}.`)
  if (porDim.ataque > porDim.defensa * 2) avisos.push(`Desequilibrio: ${porDim.ataque} tareas con contenido de ataque frente a ${porDim.defensa} de defensa.`)
  if (porDim.defensa > porDim.ataque * 2) avisos.push(`Desequilibrio: ${porDim.defensa} tareas de defensa frente a ${porDim.ataque} de ataque.`)
  if (pct(transferenciaAlta) < 20) avisos.push(`Solo el ${pct(transferenciaAlta)} % de las tareas son muy parecidas al partido (oposición, portería y número).`)
  if (pct(conPortero) < 25) avisos.push(`Solo el ${pct(conPortero)} % de las tareas incluyen porteros.`)
  return { total: todas.length, cuenta, porDim, conPortero, transferenciaAlta, avisos }
}
