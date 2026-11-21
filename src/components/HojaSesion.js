// Prepara los datos de la hoja de sesión (disponibles, ausencias, gestión de
// cargas y campogramas) y descarga el Word editable.
import { getPlayers, getInjuries, disponibilidadDe, getAsistencia, getTareas, getFile, getSesiones, getOrganizacion, getPerfilActivo } from '../db.js'
import { CONTENIDOS_BASE, FASES_CARGA } from '../sesionesEngine.js'
import { docxHojaSesion } from '../hojas.js'
import { MIME_DOCX } from '../docxWriter.js'

const etiqueta = (c) => CONTENIDOS_BASE.find((x) => x.id === c)?.label || c

export function datosHoja(s) {
  const org = getOrganizacion()
  const players = getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo)
  const inj = getInjuries()
  const estados = getAsistencia()[s.fecha]?.estados || {}
  const disp = players.map((p) => ({ p, d: disponibilidadDe(p.id, inj), a: estados[p.id] }))
  const hayLista = Object.keys(estados).length > 0
  const disponibles = disp.filter((x) => (hayLista ? ['presente', 'lesion_presente'].includes(x.a) : x.d.estado !== 'no_disponible')).map((x) => x.p.nombre)
  const ausencias = s.ausencias || disp.filter((x) => (hayLista ? x.a && !['presente', 'lesion_presente'].includes(x.a) : x.d.estado === 'no_disponible')).map((x) => x.p.nombre).join(', ')
  const gestion = s.gestionCargas || disp.filter((x) => ['restricciones', 'readaptacion', 'seguimiento'].includes(x.d.estado)).map((x) => `${x.p.nombre}${x.d.restriccion ? ` (${x.d.restriccion})` : ''}`).join(', ')
  const fechadas = getSesiones().filter((x) => x.fecha && (!s.equipo || x.equipo === s.equipo)).map((x) => x.fecha).sort()
  const numero = s.numero || (s.fecha ? fechadas.filter((f) => f <= s.fecha).length || '' : '')
  const perfil = getPerfilActivo()
  return {
    sesion: {
      ...s, numero, disponibles, ausencias, gestionCargas: gestion,
      faseCarga: FASES_CARGA.find((f) => f.id === s.faseCarga)?.label || '',
      contenidos: [...(s.contenidos || []).map(etiqueta), ...(s.etiquetas || [])],
      bloques: (s.bloques || []).map((b) => ({ ...b, pautas: Array.isArray(b.pautas) ? b.pautas : String(b.pautas || '').split('\n') })),
    },
    ctx: { club: org.clubNombre, equipo: org.equipo, entrenador: org.staff?.find((m) => m.id === perfil.staffId)?.nombre || '' },
  }
}

export async function imagenesHoja(bloques) {
  const tareas = getTareas()
  const out = {}
  for (const b of bloques) {
    const id = b.imagenFileId || tareas.find((t) => t.id === b.tareaId)?.fotoFileId
    if (!id) continue
    const rec = await getFile(id)
    if (!rec || !/image\/(png|jpe?g)/.test(rec.blob.type || rec.type || '')) continue
    out[b.id] = new Uint8Array(await rec.blob.arrayBuffer())
  }
  return out
}

export async function descargarHojaSesion(s) {
  const { sesion, ctx } = datosHoja(s)
  const bytes = docxHojaSesion(sesion, ctx, await imagenesHoja(sesion.bloques))
  const url = URL.createObjectURL(new Blob([bytes], { type: MIME_DOCX }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${[sesion.numero ? `Sesion ${sesion.numero}` : 'Sesion', sesion.fecha, sesion.titulo].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]/g, '')}.docx`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
