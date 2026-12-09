// Hojas de Nexo en Word editable: hoja de sesión y hoja de plan de partido.
// Modelo propio, a partir de las hojas reales del club (cabecera con
// disponibles y ausencias, bloques Calentamiento / Parte principal / Vuelta
// a la calma, cada tarea con campograma, tiempo, espacio, objetivo y
// pautas). Lógica pura: recibe datos e imágenes ya leídos.
import { crearDocumento, p, tabla, tamanoImagen } from './docxWriter.js'

const AZUL = '3355D1'
const AZUL_SUAVE = 'E8EDFB'
const GRIS = '667085'
const ANCHO = 10540 // twips útiles en A4 vertical con márgenes de 1,2 cm

export const MOMENTOS = ['Calentamiento', 'Principal', 'Vuelta a la calma']
const ETIQUETA_MOMENTO = { Calentamiento: 'CALENTAMIENTO', Principal: 'PARTE PRINCIPAL', 'Vuelta a la calma': 'VUELTA A LA CALMA' }

const celdaDato = (etq, valor, w) => ({ w, c: [p([{ t: etq, b: true, size: 7.5, color: GRIS, caps: true }], { after: 0 }), p([{ t: valor || '—', size: 10 }], { after: 20 })] })

function fechaLarga(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function imagenCelda(doc, bytes, anchoCm = 6.4) {
  if (!bytes) return p([{ t: 'Campograma', size: 8, color: GRIS, i: true }], { align: 'center' })
  const t = tamanoImagen(bytes) || { w: 4, h: 3, ext: 'jpeg' }
  const alto = Math.min(5.2, (anchoCm * t.h) / t.w)
  const ancho = (alto * t.w) / t.h
  return p([doc.imagen(bytes, t.ext, ancho, alto)], { align: 'center', after: 0 })
}

// sesion: { numero, titulo, fecha, hora, lugar, duracion, objetivo, contenidos (etiquetas), material,
//           faseCarga, disponibles [nombres], ausencias, gestionCargas, observaciones,
//           bloques: [{ id, nombre, minutos, momento, objetivo, espacio, equipos, pautas [], observaciones }] }
// ctx: { club, equipo, entrenador }   imagenes: { [bloqueId]: Uint8Array }
export function docxHojaSesion(sesion, ctx = {}, imagenes = {}) {
  const doc = crearDocumento()
  const x = []
  const total = sesion.duracion || sesion.bloques.reduce((a, b) => a + (Number(b.minutos) || 0), 0)
  x.push(tabla([[
    { w: 7340, fill: AZUL, vAlign: 'center', c: [p([{ t: [ctx.club, ctx.equipo].filter(Boolean).join(' · ') || 'Mi equipo', b: true, color: 'FFFFFF', size: 9 }], { after: 0 }), p([{ t: sesion.titulo || 'Sesión de entrenamiento', b: true, color: 'FFFFFF', size: 15 }], { after: 0 })] },
    { w: 3200, fill: AZUL, vAlign: 'center', c: [p([{ t: `SESIÓN ${sesion.numero || ''}`.trim(), b: true, color: 'FFFFFF', size: 13 }], { align: 'right', after: 0 }), p([{ t: fechaLarga(sesion.fecha), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 })] },
  ]], { anchos: [7340, 3200], ancho: ANCHO, borde: AZUL }))
  x.push(tabla([[
    celdaDato('Hora', sesion.hora, 1500), celdaDato('Lugar', sesion.lugar, 2600), celdaDato('Duración', total ? `${total}'` : '', 1400),
    celdaDato('Fase de carga', sesion.faseCarga, 2140), celdaDato('Entrenador', ctx.entrenador, 2900),
  ], [
    { span: 3, w: 5500, c: [p([{ t: 'OBJETIVOS DE LA SESIÓN', b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: sesion.objetivo || '—', size: 10.5, b: true }])] },
    { span: 2, w: 5040, c: [p([{ t: 'CONTENIDOS', b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: (sesion.contenidos || []).join(' · ') || '—', size: 10 }])] },
  ], [
    { span: 3, w: 5500, c: [p([{ t: `JUGADORES DISPONIBLES${sesion.disponibles?.length ? ` (${sesion.disponibles.length})` : ''}`, b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: (sesion.disponibles || []).join(' · ') || '—', size: 9.5 }])] },
    { span: 2, w: 5040, c: [p([{ t: 'AUSENCIAS / LESIONADOS', b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: sesion.ausencias || '—', size: 9.5 }]), p([{ t: 'GESTIÓN DE CARGAS', b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: sesion.gestionCargas || '—', size: 9.5 }])] },
  ], [
    { span: 5, w: ANCHO, c: [p([{ t: 'MATERIAL: ', b: true, size: 8, color: GRIS }, { t: sesion.material || '—', size: 9.5 }], { after: 0 })] },
  ]], { anchos: [1500, 2600, 1400, 2140, 2900], ancho: ANCHO }))

  let n = 0
  MOMENTOS.forEach((mom) => {
    const bloques = sesion.bloques.filter((b) => (b.momento || 'Principal') === mom)
    if (!bloques.length) return
    const min = bloques.reduce((a, b) => a + (Number(b.minutos) || 0), 0)
    x.push(p([{ t: `${ETIQUETA_MOMENTO[mom]}${min ? ` · ${min}'` : ''}`, b: true, color: AZUL, size: 11 }], { before: 160, after: 40 }))
    bloques.forEach((b) => {
      n++
      const datos = [b.minutos ? `${b.minutos}'` : '', b.espacio, b.equipos].filter(Boolean).join(' · ')
      const derecha = [
        p([{ t: `${n}. ${b.nombre || 'Tarea'}`, b: true, size: 11.5 }], { after: 20 }),
        datos ? p([{ t: datos, size: 9, color: GRIS }], { after: 40 }) : '',
        b.objetivo ? p([{ t: 'Objetivo: ', b: true, size: 9.5 }, { t: b.objetivo, size: 9.5 }], { after: 40 }) : '',
        ...(b.pautas || []).filter((t) => t && t.trim()).map((t) => p([{ t, size: 9.5 }], { bullet: true, after: 10 })),
        b.observaciones ? p([{ t: 'Observaciones: ', b: true, size: 9, color: GRIS }, { t: b.observaciones, size: 9, i: true }], { before: 40 }) : '',
      ]
      x.push(tabla([[
        { w: 3700, vAlign: 'center', fill: 'F7F8FA', c: [imagenCelda(doc, imagenes[b.id])] },
        { w: 6840, c: derecha },
      ]], { anchos: [3700, 6840], ancho: ANCHO }))
      x.push(p('', { after: 40 }))
    })
  })
  x.push(tabla([[
    { w: ANCHO, c: [p([{ t: 'VALORACIÓN Y OBSERVACIONES', b: true, size: 7.5, color: GRIS }], { after: 0 }), p([{ t: [sesion.valoracion, sesion.observaciones].filter(Boolean).join(' — ') || ' ', size: 10 }]), p(' '), p(' ')] },
  ]], { anchos: [ANCHO], ancho: ANCHO }))
  return doc.generar(x.join(''))
}

// plan: { rival, fecha, hora, lugar, competicion, jornada, sistemaOf, sistemaDef, clavesOf, clavesDef,
//         abpFavor [nombres], abpContra, rivalSistema, rivalClave, rivalFuertes, rivalDebiles,
//         inicial [nombres], convocados [nombres], inicio, finales, superioridad, inferioridad,
//         precedentes [texto], descanso }
export function docxPlanPartido(plan, ctx = {}) {
  const doc = crearDocumento()
  const x = []
  const lista = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).filter((t) => t && t.trim())
  const bloque = (titulo, contenido, fill) => ({ fill, c: [p([{ t: titulo, b: true, size: 8, color: fill ? AZUL : GRIS, caps: true }], { after: 20 }), ...(lista(contenido).length ? lista(contenido).map((t) => p([{ t, size: 10 }], { bullet: true, after: 10 })) : [p([{ t: ' ' }]), p([{ t: ' ' }])])] })
  x.push(tabla([[
    { w: 7340, fill: AZUL, vAlign: 'center', c: [p([{ t: 'PLAN DE PARTIDO', b: true, color: 'FFFFFF', size: 9 }], { after: 0 }), p([{ t: `${ctx.equipo || 'Nosotros'} vs ${plan.rival || 'Rival'}`, b: true, color: 'FFFFFF', size: 16 }], { after: 0 })] },
    { w: 3200, fill: AZUL, vAlign: 'center', c: [p([{ t: [plan.competicion, plan.jornada ? `J${plan.jornada}` : ''].filter(Boolean).join(' · '), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 }), p([{ t: [fechaLarga(plan.fecha), plan.hora].filter(Boolean).join(' · '), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 }), p([{ t: plan.lugar || '', color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 })] },
  ]], { anchos: [7340, 3200], ancho: ANCHO, borde: AZUL }))
  x.push(p([{ t: 'NOSOTROS', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([
    [celdaDato('Sistema ofensivo', plan.sistemaOf, 5270), celdaDato('Sistema defensivo', plan.sistemaDef, 5270)],
    [{ ...bloque('Claves en ataque', plan.clavesOf, AZUL_SUAVE), w: 5270 }, { ...bloque('Claves en defensa', plan.clavesDef, AZUL_SUAVE), w: 5270 }],
    [{ ...bloque('ABP a favor', plan.abpFavor), w: 5270 }, { ...bloque('ABP del rival (cómo defenderlas)', plan.abpContra), w: 5270 }],
  ], { anchos: [5270, 5270], ancho: ANCHO }))
  x.push(p([{ t: 'RIVAL', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([
    [celdaDato('Sistema', plan.rivalSistema, 5270), celdaDato('Jugadores clave', plan.rivalClave, 5270)],
    [{ ...bloque('Puntos fuertes', plan.rivalFuertes), w: 5270 }, { ...bloque('Puntos débiles (dónde atacarles)', plan.rivalDebiles), w: 5270 }],
  ], { anchos: [5270, 5270], ancho: ANCHO }))
  const zonas = Object.entries(plan.zonas || {}).filter(([, v]) => v && (v.rival?.trim() || v.nuestra?.trim()))
  if (zonas.length) {
    x.push(p([{ t: 'PLAN POR ZONAS', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
    x.push(tabla([
      [{ w: 2600, fill: AZUL_SUAVE, c: [p([{ t: 'ZONA', b: true, size: 8, color: AZUL }])] }, { w: 3970, fill: AZUL_SUAVE, c: [p([{ t: 'QUÉ HACE EL RIVAL', b: true, size: 8, color: AZUL }])] }, { w: 3970, fill: AZUL_SUAVE, c: [p([{ t: 'NUESTRA RESPUESTA', b: true, size: 8, color: AZUL }])] }],
      ...zonas.map(([z, v]) => [{ w: 2600, c: [p([{ t: z, b: true, size: 9.5 }])] }, { w: 3970, c: [p([{ t: v.rival || ' ', size: 9.5 }])] }, { w: 3970, c: [p([{ t: v.nuestra || ' ', size: 9.5 }])] }]),
    ], { anchos: [2600, 3970, 3970], ancho: ANCHO }))
  }
  x.push(p([{ t: 'MOMENTOS DEL PARTIDO', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([
    [{ ...bloque('Inicio de partido / de cada parte', plan.inicio), w: 5270 }, { ...bloque('Finales de parte (últimos 5\')', plan.finales), w: 5270 }],
    [{ ...bloque('Superioridad / 5x4 (portero-jugador)', plan.superioridad), w: 5270 }, { ...bloque('Inferioridad / defensa del 5x4', plan.inferioridad), w: 5270 }],
  ], { anchos: [5270, 5270], ancho: ANCHO }))
  if (lista(plan.situaciones).length) {
    x.push(p([{ t: 'QUINTETOS POR SITUACIÓN', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
    lista(plan.situaciones).forEach((t) => x.push(p([{ t, size: 10 }], { bullet: true, after: 10 })))
  }
  x.push(p([{ t: 'CONVOCATORIA', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([[
    { w: 3500, c: [p([{ t: 'CINCO INICIAL', b: true, size: 8, color: GRIS }], { after: 20 }), ...(lista(plan.inicial).length ? lista(plan.inicial).map((t) => p([{ t, size: 10 }], { bullet: true, after: 0 })) : [p(' ')])] },
    { w: 7040, c: [p([{ t: 'RESTO DE CONVOCADOS', b: true, size: 8, color: GRIS }], { after: 20 }), p([{ t: lista(plan.convocados).join(' · ') || ' ', size: 10 }])] },
  ]], { anchos: [3500, 7040], ancho: ANCHO }))
  if (lista(plan.precedentes).length) {
    x.push(p([{ t: 'PRECEDENTES', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
    lista(plan.precedentes).forEach((t) => x.push(p([{ t, size: 9.5 }], { bullet: true, after: 0 })))
  }
  x.push(p([{ t: 'DESCANSO', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([[{ w: ANCHO, c: [p([{ t: plan.descanso || ' ', size: 10 }]), p(' '), p(' '), p(' ')] }]], { anchos: [ANCHO], ancho: ANCHO }))
  return doc.generar(x.join(''))
}

// Informe de scouting del rival. info: { rival, fecha, sistema, salidaPresion,
// ataque, transiciones, defensa, abpFavor, abpContra, portero, jugadoresClave,
// conclusiones, precedentes [texto], fases [texto] }
export function docxScouting(info, ctx = {}) {
  const doc = crearDocumento()
  const x = []
  const lista = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).filter((t) => t && t.trim())
  const bloque = (titulo, v, w) => ({ w, c: [p([{ t: titulo, b: true, size: 8, color: AZUL, caps: true }], { after: 20 }), ...(lista(v).length ? lista(v).map((t) => p([{ t, size: 10 }], { bullet: true, after: 10 })) : [p(' '), p(' ')])] })
  x.push(tabla([[
    { w: 7340, fill: AZUL, vAlign: 'center', c: [p([{ t: 'INFORME DE SCOUTING', b: true, color: 'FFFFFF', size: 9 }], { after: 0 }), p([{ t: info.rival || 'Rival', b: true, color: 'FFFFFF', size: 16 }], { after: 0 })] },
    { w: 3200, fill: AZUL, vAlign: 'center', c: [p([{ t: [ctx.club, ctx.equipo].filter(Boolean).join(' · '), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 }), p([{ t: fechaLarga(info.fecha), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 })] },
  ]], { anchos: [7340, 3200], ancho: ANCHO, borde: AZUL }))
  x.push(p(' ', { after: 40 }))
  x.push(tabla([
    [celdaDato('Sistema habitual', info.sistema, 5270), celdaDato('Jugadores clave', info.jugadoresClave, 5270)],
    [bloque('Salida de presión', info.salidaPresion, 5270), bloque('Ataque posicional', info.ataque, 5270)],
    [bloque('Transiciones', info.transiciones, 5270), bloque('Defensa', info.defensa, 5270)],
    [bloque('ABP a favor (suyas)', info.abpFavor, 5270), bloque('ABP en contra (cómo defienden)', info.abpContra, 5270)],
    [bloque('Portero / portero-jugador', info.portero, 5270), bloque('Precedentes y datos', [...lista(info.precedentes), ...lista(info.fases)], 5270)],
  ], { anchos: [5270, 5270], ancho: ANCHO }))
  x.push(p([{ t: 'CONCLUSIONES PARA EL PLAN DE PARTIDO', b: true, color: AZUL, size: 11 }], { before: 140, after: 40 }))
  x.push(tabla([[{ w: ANCHO, c: lista(info.conclusiones).length ? lista(info.conclusiones).map((t) => p([{ t, size: 10 }], { bullet: true })) : [p(' '), p(' '), p(' ')] }]], { anchos: [ANCHO], ancho: ANCHO }))
  return doc.generar(x.join(''))
}

// Informe del partido en una página. info: { rival, fecha, marcador,
// competicion, kpis [[etq, valor]], goles [texto], zonas {zona: n},
// jugadores [[nombre, min, g, a, tiros, rec, perd, +/-]], claves [texto], notas }
export function docxInformePartido(info, ctx = {}) {
  const doc = crearDocumento()
  const x = []
  const lista = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).filter((t) => t && String(t).trim())
  x.push(tabla([[
    { w: 7340, fill: AZUL, vAlign: 'center', c: [p([{ t: 'INFORME DE PARTIDO', b: true, color: 'FFFFFF', size: 9 }], { after: 0 }), p([{ t: `${ctx.equipo || 'Nosotros'} ${info.marcador || ''} ${info.rival || ''}`.trim(), b: true, color: 'FFFFFF', size: 16 }], { after: 0 })] },
    { w: 3200, fill: AZUL, vAlign: 'center', c: [p([{ t: info.competicion || '', color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 }), p([{ t: fechaLarga(info.fecha), color: 'FFFFFF', size: 9 }], { align: 'right', after: 0 })] },
  ]], { anchos: [7340, 3200], ancho: ANCHO, borde: AZUL }))
  if ((info.kpis || []).length) {
    const w = Math.floor(ANCHO / info.kpis.length)
    x.push(tabla([info.kpis.map(([e, v]) => ({ w, c: [p([{ t: String(v), b: true, size: 14 }], { align: 'center', after: 0 }), p([{ t: e, size: 8, color: GRIS }], { align: 'center' })] }))], { anchos: info.kpis.map(() => w), ancho: ANCHO }))
  }
  const zonas = info.zonas || {}
  const filasZ = [['ataque-izq', 'ataque-centro', 'ataque-der'], ['medio-izq', 'medio-centro', 'medio-der'], ['def-izq', 'def-centro', 'def-der']]
  const maxZ = Math.max(1, ...Object.values(zonas))
  const tono = (n) => { const k = Math.round(255 - (n / maxZ) * 150); return `${k.toString(16).padStart(2, '0')}${(k + 10 > 255 ? 255 : k + 10).toString(16).padStart(2, '0')}FF` }
  x.push(p([{ t: 'GOLES Y OCASIONES', b: true, color: AZUL, size: 11 }], { before: 120, after: 40 }))
  x.push(tabla([[
    { w: 5600, c: lista(info.goles).length ? lista(info.goles).map((t) => p([{ t, size: 9.5 }], { bullet: true, after: 10 })) : [p([{ t: 'Sin goles con detalle', size: 9.5, color: GRIS }])] },
    { w: 4940, c: [p([{ t: 'Ocasiones por zona (arriba, portería rival)', size: 8, color: GRIS }]), tabla(filasZ.map((f) => f.map((z) => ({ w: 1560, fill: tono(zonas[z] || 0), c: [p([{ t: String(zonas[z] || 0), b: true, size: 11 }], { align: 'center', after: 0 })] }))), { anchos: [1560, 1560, 1560], ancho: 4680 })] },
  ]], { anchos: [5600, 4940], ancho: ANCHO }))
  if ((info.jugadores || []).length) {
    x.push(p([{ t: 'JUGADORES', b: true, color: AZUL, size: 11 }], { before: 120, after: 40 }))
    const cab = ['Jugador', "Min", 'G', 'A', 'Tiros', 'Rec', 'Pérd', '+/−']
    const an = [3000, 1080, 920, 920, 1160, 1160, 1160, 1140]
    x.push(tabla([cab.map((c, i) => ({ w: an[i], fill: AZUL_SUAVE, c: [p([{ t: c, b: true, size: 8.5, color: AZUL }], { align: i ? 'center' : 'left', after: 0 })] })), ...info.jugadores.map((f) => f.map((v, i) => ({ w: an[i], c: [p([{ t: String(v), size: 9 }], { align: i ? 'center' : 'left', after: 0 })] })))], { anchos: an, ancho: ANCHO }))
  }
  if (lista(info.claves).length || info.notas) {
    x.push(p([{ t: 'VALORACIÓN', b: true, color: AZUL, size: 11 }], { before: 120, after: 40 }))
    lista(info.claves).forEach((t) => x.push(p([{ t, size: 9.5 }], { bullet: true, after: 10 })))
    if (info.notas) x.push(p([{ t: info.notas, size: 9.5 }]))
  }
  return doc.generar(x.join(''))
}
