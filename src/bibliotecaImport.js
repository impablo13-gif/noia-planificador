// Importación de una biblioteca completa (formato «nexo-biblioteca»): tareas
// con su ficha y campograma, y sesiones con sus bloques. Sirve para traer la
// metodología propia de un entrenador (sus PDF convertidos) sin teclear nada.
// Lógica pura salvo `guardarImagen`, que se inyecta.
import { CONTENIDOS_BASE } from './sesionesEngine.js'

export const FORMATO_BIBLIOTECA = 'nexo-biblioteca'

export function esBiblioteca(json) {
  return !!(json && json.formato === FORMATO_BIBLIOTECA && (Array.isArray(json.tareas) || Array.isArray(json.sesiones) || Array.isArray(json.recursos)))
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const CONT = new Set(CONTENIDOS_BASE.map((c) => c.id))

export function resumenBiblioteca(json) {
  const tareas = json.tareas || []
  const sesiones = json.sesiones || []
  return {
    tareas: tareas.length,
    conImagen: tareas.filter((t) => t.imagen).length,
    sesiones: sesiones.length,
    bloques: sesiones.reduce((a, s) => a + (s.bloques || []).length, 0),
    recursos: (json.recursos || []).length,
    origen: json.origen || '',
  }
}

function dataUriABlob(uri) {
  const [cab, datos] = uri.split(',')
  const tipo = (cab.match(/data:([^;]+)/) || [])[1] || 'image/jpeg'
  const bin = atob(datos)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: tipo })
}

const tareaDesde = (t) => ({
  nombre: t.nombre,
  contenido: CONT.has(t.contenido) ? t.contenido : '',
  momento: t.momento || 'Principal',
  descripcion: t.descripcion || (t.pautas || []).join('\n'),
  objetivo: t.objetivo || '',
  estrategia: t.estrategia || '',
  espacio: t.espacio || '',
  duracion: t.duracion || '',
  jugadores: t.jugadores || '',
  situacion: t.situacion || '',
  accionTactica: t.accionTactica || '',
  habilidades: t.habilidades || '',
  pautas: t.pautas || [],
  origen: t.origen || '',
})

// Importa sin duplicar: una tarea que ya existe (mismo nombre) no se vuelve
// a crear; una sesión con el mismo origen tampoco. Devuelve el recuento.
export async function importarBiblioteca(json, { tareasExistentes = [], sesionesExistentes = [], documentosExistentes = [], guardarImagen, onProgreso = () => {} }) {
  const porNombre = new Map(tareasExistentes.map((t) => [norm(t.nombre), t]))
  const origenes = new Set(sesionesExistentes.map((s) => s.origen).filter(Boolean))
  const nuevasTareas = []
  const nuevasSesiones = []
  const total = (json.tareas || []).length + (json.sesiones || []).length
  let hecho = 0
  let repetidas = 0
  for (const t of json.tareas || []) {
    hecho++
    onProgreso(hecho, total)
    if (!t.nombre || porNombre.has(norm(t.nombre))) { repetidas++; continue }
    const fotoFileId = t.imagen && guardarImagen ? await guardarImagen(dataUriABlob(t.imagen), `${t.nombre}.jpg`) : null
    const nueva = { ...tareaDesde(t), fotoFileId, id: `imp-${nuevasTareas.length}-${Date.now().toString(36)}` }
    nuevasTareas.push(nueva)
    porNombre.set(norm(t.nombre), nueva)
  }
  for (const s of json.sesiones || []) {
    hecho++
    onProgreso(hecho, total)
    if (s.origen && origenes.has(s.origen)) { repetidas++; continue }
    const bloques = []
    for (const [i, b] of (s.bloques || []).entries()) {
      const enBiblioteca = porNombre.get(norm(b.nombre))
      const imagenFileId = b.imagen && guardarImagen ? await guardarImagen(dataUriABlob(b.imagen), `${b.nombre || 'tarea'}.jpg`) : null
      bloques.push({
        id: `b${i}-${Date.now().toString(36)}`,
        nombre: b.nombre || '',
        minutos: b.duracion || '',
        contenido: CONT.has(b.contenido) ? b.contenido : '',
        momento: b.momento || 'Principal',
        objetivo: b.objetivo || '',
        espacio: b.espacio || '',
        equipos: b.equipos || '',
        pautas: b.pautas || [],
        observaciones: b.observaciones || '',
        tareaId: enBiblioteca?.id || '',
        imagenFileId: imagenFileId || enBiblioteca?.fotoFileId || null,
      })
    }
    nuevasSesiones.push({
      fecha: s.fecha || '',
      plantilla: !s.fecha,
      estado: s.fecha ? 'hecha' : undefined,
      titulo: s.titulo || '',
      objetivo: s.objetivo || '',
      material: s.material || '',
      ausencias: s.ausencias || '',
      equipo: s.equipo || '',
      origen: s.origen || '',
      duracion: s.duracion || '',
      contenidos: [...new Set(bloques.map((b) => b.contenido).filter(Boolean))],
      etiquetas: [],
      bloques,
      observaciones: '',
      valoracion: '',
    })
  }
  // Recursos de formación: solo referencias (nombre, colección, ruta), para
  // la biblioteca de aprendizaje; no se copian los archivos.
  const rutas = new Set((documentosExistentes || []).map((d) => d.ruta).filter(Boolean))
  const nuevosDocs = (json.recursos || []).filter((r) => r.ruta && !rutas.has(r.ruta)).map((r) => ({
    nombre: r.nombre, carpeta: 'Formación', etiquetas: [r.coleccion, r.subcarpeta, r.tipo].filter(Boolean), fileId: null, url: '', ruta: r.ruta,
    fecha: '', caduca: '', notas: `En tu disco: ${r.ruta}`,
  }))
  repetidas += (json.recursos || []).length - nuevosDocs.length
  return { tareas: nuevasTareas, sesiones: nuevasSesiones, documentos: nuevosDocs, repetidas }
}
