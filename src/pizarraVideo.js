// Exporta una acción de la pizarra a vídeo (MP4 o WebM): dibuja cada fotograma en un
// <canvas> con las mismas posiciones interpoladas que la vista 2D y lo graba
// con MediaRecorder (nativo del navegador, sin dependencias ni servidor).
import { PISTA, posicionesEnTiempo, avanzar, duracionTotal, orientacionPieza, siluetaFicha, figuraMuneco, estiloFichas, colorPieza, fondoPista, coloresTrazo } from './pizarraEngine.js'

const W = 1280
const H = 720
const M = 60 // margen alrededor de la pista
const S = (W - 2 * M) / PISTA.largo // píxeles por metro
const OY = (H - PISTA.ancho * S) / 2

const px = (x) => M + x * S
const py = (y) => OY + y * S


function pista(ctx, fondo) {
  // Parquet claro, igual que en la pizarra: tablillas de 6 x 0,6 m.
  ctx.fillStyle = fondo.entorno
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = fondo.suelo
  ctx.fillRect(px(0), py(0), PISTA.largo * S, PISTA.ancho * S)
  ctx.strokeStyle = fondo.junta || 'transparent'
  ctx.lineWidth = 1
  for (let fila = 0; fila < PISTA.ancho / 0.6; fila++) {
    const y0 = py(fila * 0.6)
    if (fila % 2) { ctx.fillStyle = fondo.alterno; ctx.fillRect(px(0), y0, PISTA.largo * S, 0.6 * S) }
    ctx.beginPath()
    ctx.moveTo(px(0), y0)
    ctx.lineTo(px(PISTA.largo), y0)
    for (let x = fila % 2 ? 3 : 0; x < PISTA.largo; x += 6) { ctx.moveTo(px(x), y0); ctx.lineTo(px(x), y0 + 0.6 * S) }
    ctx.stroke()
  }
  ctx.strokeStyle = coloresTrazo(fondo).lineas
  ctx.lineWidth = 3
  ctx.strokeRect(px(0), py(0), PISTA.largo * S, PISTA.ancho * S)
  ctx.beginPath()
  ctx.moveTo(px(20), py(0))
  ctx.lineTo(px(20), py(20))
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(px(20), py(10), 3 * S, 0, Math.PI * 2)
  ctx.stroke()
  // Áreas: dos cuartos de círculo de 6 m unidos por una recta de 3 m.
  const r6 = 6 * S
  ctx.beginPath()
  ctx.arc(px(0), py(8.5), r6, -Math.PI / 2, 0)
  ctx.lineTo(px(6), py(11.5))
  ctx.arc(px(0), py(11.5), r6, 0, Math.PI / 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(px(40), py(8.5), r6, -Math.PI / 2, -Math.PI, true)
  ctx.lineTo(px(34), py(11.5))
  ctx.arc(px(40), py(11.5), r6, Math.PI, Math.PI / 2, true)
  ctx.stroke()
  ctx.strokeRect(px(-1), py(8.5), S, 3 * S)
  ctx.strokeRect(px(40), py(8.5), S, 3 * S)
}

function flecha(ctx, f, alpha, colores) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = colores[f.tipo] || '#fff'
  ctx.fillStyle = ctx.strokeStyle
  ctx.lineWidth = f.tipo === 'tiro' ? 6 : 4
  ctx.setLineDash(f.tipo === 'pase' ? [14, 10] : f.tipo === 'linea' ? [8, 8] : f.tipo === 'conduccion' ? [4, 6] : [])
  ctx.beginPath()
  ctx.moveTo(px(f.x1), py(f.y1))
  ctx.lineTo(px(f.x2), py(f.y2))
  ctx.stroke()
  ctx.setLineDash([])
  const ang = Math.atan2(py(f.y2) - py(f.y1), px(f.x2) - px(f.x1))
  if (f.tipo === 'bloqueo') {
    ctx.beginPath()
    ctx.moveTo(px(f.x2) + Math.sin(ang) * 18, py(f.y2) - Math.cos(ang) * 18)
    ctx.lineTo(px(f.x2) - Math.sin(ang) * 18, py(f.y2) + Math.cos(ang) * 18)
    ctx.lineWidth = 6
    ctx.stroke()
  } else if (f.tipo !== 'linea') {
    ctx.beginPath()
    ctx.moveTo(px(f.x2), py(f.y2))
    ctx.lineTo(px(f.x2) - Math.cos(ang - 0.45) * 22, py(f.y2) - Math.sin(ang - 0.45) * 22)
    ctx.lineTo(px(f.x2) - Math.cos(ang + 0.45) * 22, py(f.y2) - Math.sin(ang + 0.45) * 22)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

export function dibujarFrame(ctx, accion, t) {
  const fondo = fondoPista(accion)
  const trazo = coloresTrazo(fondo)
  pista(ctx, fondo)
  const pos = posicionesEnTiempo(accion, t)
  const i = Math.floor(t)
  const enFase = Math.abs(t - Math.round(t)) < 1e-6
  ;(accion.fases[i]?.flechas || []).forEach((f) => flecha(ctx, f, enFase ? 1 : 0.35, trazo.flechas))
  accion.piezas.forEach((p) => {
    const q = pos[p.id]
    if (!q) return
    const x = px(q.x)
    const y = py(q.y)
    if (p.tipo === 'balon') {
      const lift = (q.z || 0) * S * 0.6
      ctx.fillStyle = 'rgba(0,0,0,0.3)'
      ctx.beginPath()
      ctx.ellipse(x, y + 4, 11, 6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#1d2230'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(x, y - lift, 11 + lift * 0.08, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      return
    }
    if (p.tipo === 'cono') {
      ctx.fillStyle = '#ff9f1c'
      ctx.beginPath()
      ctx.moveTo(x, y - 16)
      ctx.lineTo(x + 14, y + 12)
      ctx.lineTo(x - 14, y + 12)
      ctx.closePath()
      ctx.fill()
      return
    }
    const r = 0.72 * S
    const estilo = estiloFichas(accion)
    const color = colorPieza(accion, p)
    const borde = p.tipo === 'portero' ? '#ffd43b' : 'rgba(255,255,255,0.95)'
    // Visto desde arriba (misma silueta que la pizarra), girado hacia donde mira.
    const sil = siluetaFicha(estilo === 'muneco' ? 0.72 * 0.85 : 0.72, estilo)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(orientacionPieza(accion, p, pos))
    ctx.scale(S, S)
    if (estilo === 'muneco') ctx.globalAlpha = 0.4
    else {
      ctx.save()
      ctx.translate(0.07, 0.1)
      ctx.fillStyle = 'rgba(60,40,10,0.28)'
      ctx.fill(new Path2D(sil.cuerpo))
      ctx.restore()
    }
    ctx.fillStyle = color
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 0.07
    sil.brazos.forEach((d) => { const b = new Path2D(d); ctx.fill(b); if (estilo !== 'muneco') ctx.stroke(b) })
    const cuerpo = new Path2D(sil.cuerpo)
    ctx.fill(cuerpo)
    if (estilo !== 'muneco') {
      ctx.strokeStyle = borde
      ctx.lineWidth = p.tipo === 'portero' ? 0.18 : 0.11
      ctx.stroke(cuerpo)
    }
    ctx.restore()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (estilo === 'muneco') {
      // Muñequito de pie encima de su huella.
      const fig = figuraMuneco(0.72)
      const oy = y - 0.72 * 0.8 * S
      ctx.save()
      ctx.translate(x, oy)
      ctx.scale(S, S)
      const torso = new Path2D(fig.cuerpo)
      ctx.fillStyle = color
      ctx.strokeStyle = borde
      ctx.lineWidth = 0.09
      ctx.fill(torso)
      ctx.stroke(torso)
      ctx.beginPath()
      ctx.arc(fig.cabeza.cx, fig.cabeza.cy, fig.cabeza.r, 0, Math.PI * 2)
      ctx.fillStyle = '#f3d2b3'
      ctx.fill()
      ctx.lineWidth = 0.08
      ctx.stroke()
      ctx.restore()
      ctx.fillStyle = '#fff'
      ctx.font = `700 ${Math.round(0.62 * S)}px Inter, system-ui, sans-serif`
      ctx.fillText(p.etiqueta || '', x, oy + fig.numeroY * S)
    } else {
      ctx.font = `700 ${Math.round(r)}px Inter, system-ui, sans-serif`
      ctx.fillText(p.etiqueta || '', x, y + 1)
    }
  })
  // Rótulo con nombre de la acción y fase.
  ctx.fillStyle = trazo.texto
  ctx.font = '600 22px Inter, system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(`${accion.nombre || 'Acción'} · ${accion.fases[Math.min(i + (enFase ? 0 : 1), accion.fases.length - 1)]?.nombre || ''}`, M, 14)
}

// Formato de grabación: MP4 si el navegador lo graba (Chrome/Edge recientes,
// Safari); si no, WebM. Devuelve { mimeType, ext }.
export function formatoVideo(soporta = (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t), { audio = false } = {}) {
  const tipos = audio
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  const mimeType = tipos.find((t) => soporta(t)) || ''
  return { mimeType, ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm' }
}

export function videoSoportado() {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream
}

// Graba la acción completa (con una pausa de 1 s al principio y al final) y
// devuelve { blob, ext } (MP4 si se puede, si no WebM). `onProgreso(0..1)`.
export function grabarVideo(accion, { velocidad = 1, onProgreso } = {}) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    const stream = canvas.captureStream(30)
    const { mimeType: tipo, ext } = formatoVideo()
    if (!tipo) {
      reject(new Error('Este navegador no puede grabar vídeo.'))
      return
    }
    const rec = new MediaRecorder(stream, { mimeType: tipo, videoBitsPerSecond: 4_000_000 })
    const trozos = []
    rec.ondataavailable = (e) => e.data.size && trozos.push(e.data)
    rec.onstop = () => resolve({ blob: new Blob(trozos, { type: tipo.split(';')[0] }), ext })
    rec.onerror = (e) => reject(e.error || new Error('Fallo al grabar'))
    const ultimo = accion.fases.length - 1
    const total = duracionTotal(accion) / velocidad + 2
    let t = 0
    let inicio = null
    let previo = null
    rec.start()
    function frame(ahora) {
      if (inicio == null) {
        inicio = ahora
        previo = ahora
      }
      const transcurrido = (ahora - inicio) / 1000
      if (transcurrido > 1) t = avanzar(accion, t, (ahora - previo) / 1000, velocidad)
      previo = ahora
      dibujarFrame(ctx, accion, t)
      onProgreso?.(Math.min(1, transcurrido / total))
      if (t >= ultimo && transcurrido > total) {
        rec.stop()
        stream.getTracks().forEach((tr) => tr.stop())
        return
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
}
