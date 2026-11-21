// Motor de automatizaciones: reglas «cuando pase X, crea la tarea Y». Lógica
// pura: dada la foto de los datos y las ejecuciones ya hechas, devuelve qué
// acciones tocan HOY. Cada acción lleva una clave única (regla + objetivo)
// para no repetirse nunca aunque la app se abra mil veces.

export const DISPARADORES = [
  { id: 'antes_partido', label: 'Días antes de cada partido', param: 'dias', paramLabel: 'Días antes', def: 6 },
  { id: 'despues_partido', label: 'Día siguiente a un partido sin post-partido', param: null },
  { id: 'entreno_sin_sesion', label: 'Antes de un entreno sin sesión preparada', param: 'dias', paramLabel: 'Días antes', def: 1 },
  { id: 'semanal', label: 'Cada semana', param: 'diaSemana', paramLabel: 'Día (1 = lunes … 7 = domingo)', def: 1 },
  { id: 'mensual', label: 'Cada mes', param: 'diaMes', paramLabel: 'Día del mes', def: 1 },
  { id: 'test_fisico', label: 'Último test físico hace más de…', param: 'dias', paramLabel: 'Días', def: 42 },
]

export const PLANTILLAS_AUTOMATIZACION = [
  { nombre: 'Scouting del rival', disparador: 'antes_partido', valor: 6, titulo: 'Preparar el scouting de {rival}', prioridad: 'alta' },
  { nombre: 'Post-partido', disparador: 'despues_partido', valor: null, titulo: 'Hacer el post-partido vs {rival}', prioridad: 'alta' },
  { nombre: 'Preparar sesión', disparador: 'entreno_sin_sesion', valor: 1, titulo: 'Preparar la sesión del {fecha}', prioridad: 'alta' },
  { nombre: 'Convocatoria', disparador: 'antes_partido', valor: 2, titulo: 'Cerrar convocatoria y enviar mensaje ({rival})', prioridad: 'alta' },
  { nombre: 'Cuestionario semanal', disparador: 'semanal', valor: 1, titulo: 'Recordar al grupo el cuestionario de bienestar', prioridad: 'media' },
  { nombre: 'Revisión mensual de objetivos', disparador: 'mensual', valor: 1, titulo: 'Revisar objetivos individuales de la plantilla', prioridad: 'media' },
  { nombre: 'Test físico periódico', disparador: 'test_fisico', valor: 42, titulo: 'Programar un test físico (último: {fecha})', prioridad: 'media' },
]

function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

function diaSemanaIso(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7
}

function diasEntre(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number)
  const [y2, m2, d2] = b.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

function plantilla(texto, vars) {
  return texto.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '')
}

// ctx: { hoy, partidos: [{id, fecha, rival, conPostPartido}], entrenos:
// [{fecha, preparada}], ultimoTest }. `hechas`: Set de claves ya ejecutadas.
export function evaluarReglas(reglas, ctx, hechas = new Set()) {
  const out = []
  const emitir = (regla, clave, vars, extra = {}) => {
    const k = `${regla.id}|${clave}`
    if (hechas.has(k)) return
    out.push({ clave: k, reglaId: regla.id, titulo: plantilla(regla.titulo, vars).trim(), prioridad: regla.prioridad || 'media', ...extra })
  }
  reglas.filter((r) => r.activa).forEach((r) => {
    const v = Number(r.valor)
    if (r.disparador === 'antes_partido') {
      ctx.partidos.filter((p) => p.fecha > ctx.hoy || p.fecha === ctx.hoy).forEach((p) => {
        const desde = sumarDias(p.fecha, -v)
        if (ctx.hoy >= desde && ctx.hoy <= p.fecha) emitir(r, p.id, { rival: p.rival || 'el rival', fecha: p.fecha }, { fecha: desde < ctx.hoy ? ctx.hoy : desde, relacion: { tipo: 'partido', id: p.id, etiqueta: `${p.fecha} · ${p.rival || 'Rival'}` } })
      })
    } else if (r.disparador === 'despues_partido') {
      ctx.partidos.filter((p) => p.fecha < ctx.hoy && !p.conPostPartido && diasEntre(p.fecha, ctx.hoy) <= 7).forEach((p) => {
        emitir(r, p.id, { rival: p.rival || 'el rival', fecha: p.fecha }, { fecha: ctx.hoy, relacion: { tipo: 'partido', id: p.id, etiqueta: `${p.fecha} · ${p.rival || 'Rival'}` } })
      })
    } else if (r.disparador === 'entreno_sin_sesion') {
      ctx.entrenos.filter((e) => !e.preparada && e.fecha >= ctx.hoy && diasEntre(ctx.hoy, e.fecha) <= v).forEach((e) => {
        emitir(r, e.fecha, { fecha: e.fecha }, { fecha: sumarDias(e.fecha, -Math.min(v, diasEntre(ctx.hoy, e.fecha))) })
      })
    } else if (r.disparador === 'semanal') {
      if (diaSemanaIso(ctx.hoy) === (v || 1)) emitir(r, ctx.hoy, { fecha: ctx.hoy }, { fecha: ctx.hoy })
    } else if (r.disparador === 'mensual') {
      if (Number(ctx.hoy.slice(8, 10)) === (v || 1)) emitir(r, ctx.hoy.slice(0, 7), { fecha: ctx.hoy }, { fecha: ctx.hoy })
    } else if (r.disparador === 'test_fisico') {
      if (!ctx.ultimoTest || diasEntre(ctx.ultimoTest, ctx.hoy) > v) {
        // Una vez por «ciclo»: se rearma cuando se registra un test nuevo.
        emitir(r, ctx.ultimoTest || 'nunca', { fecha: ctx.ultimoTest || 'nunca' }, { fecha: ctx.hoy })
      }
    }
  })
  return out
}
