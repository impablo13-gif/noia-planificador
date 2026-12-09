// Cartel de convocatoria (1080×1350) para redes y grupo del equipo.
import { fechaLarga } from './matchday.js'

const ANCHO = 1080
const ALTO = 1350

export function datosCartel({ match, rival, convocados, sede, capitan }) {
  const [, mes, dia] = match.date.split('-')
  const semana = fechaLarga(match.date).split(' ')[0].replace(/^./, (c) => c.toUpperCase())
  const num = (p) => (p.dorsal === '' || p.dorsal == null ? Infinity : Number(p.dorsal))
  const jugadores = [...convocados]
    .sort((a, b) => num(a) - num(b))
    .map((p) => ({
      texto: `${num(p) === Infinity ? '' : `#${p.dorsal} `}${p.nombre}`,
      capitan: !!capitan && p.id === capitan,
      portero: /porter/i.test(p.posicion || ''),
    }))
  const mitad = Math.ceil(jugadores.length / 2)
  return {
    partido: [match.jornada ? `J${match.jornada}` : '', rival || 'Rival por confirmar'].filter(Boolean).join(' '),
    cuando: [`${semana} ${dia}/${mes}`, [match.time, sede?.nombre].filter(Boolean).join('. ')].filter(Boolean).join('   '),
    columnas: [jugadores.slice(0, mitad), jugadores.slice(mitad)],
  }
}

function cubrir(ctx, img, w, h) {
  const k = Math.max(w / img.width, h / img.height)
  ctx.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k)
}

// Fondo sin foto: pista difuminada y cuatro balones, todo dibujado.
function fondoDibujado(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, ALTO)
  ;[[0, '#8f94bd'], [0.3, '#b9a9c4'], [0.55, '#d59a6c'], [0.8, '#c9a08c'], [1, '#a98c86']].forEach(([p, c]) => g.addColorStop(p, c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, ANCHO, ALTO)
  ctx.save()
  ctx.filter = 'blur(9px)'
  const circulo = (x, y, r, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ;[[140, 330, 105], [405, 260, 85], [660, 300, 95], [930, 270, 110]].forEach(([x, y, r]) => {
    circulo(x, y, r, 'rgba(255,255,255,.75)')
    circulo(x - r * 0.35, y - r * 0.2, r * 0.28, 'rgba(235,200,60,.8)')
    circulo(x + r * 0.4, y + r * 0.25, r * 0.22, 'rgba(60,60,70,.55)')
    circulo(x + r * 0.1, y - r * 0.55, r * 0.16, 'rgba(120,120,135,.6)')
  })
  ctx.restore()
}

function icono(ctx, tipo, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (tipo === 'capitan') {
    ctx.roundRect(0, -30, 36, 32, 6)
    ctx.stroke()
    ctx.font = '700 22px Montserrat, "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('C', 18, -6)
  } else {
    // guante: cuatro dedos, pulgar y puño
    for (let i = 0; i < 4; i++) ctx.roundRect(8 + i * 7, -34, 7, 18, 3.5)
    ctx.roundRect(8, -18, 28, 16, 4)
    ctx.roundRect(0, -20, 8, 13, 4)
    ctx.roundRect(11, -2, 22, 8, 2)
    ctx.stroke()
  }
  ctx.restore()
}

// fondo y escudo: ImageBitmap opcionales del propio usuario.
// plantilla: el fondo ya trae título y escudo, solo se escriben los datos.
export function dibujarCartel(canvas, datos, { fondo, escudo, plantilla } = {}) {
  canvas.width = ANCHO
  canvas.height = ALTO
  const ctx = canvas.getContext('2d')
  if (fondo) cubrir(ctx, fondo, ANCHO, ALTO)
  else fondoDibujado(ctx)

  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0,0,0,.35)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 3
  const letra = (px) => { ctx.font = `italic 700 ${px}px Montserrat, "Segoe UI", sans-serif` }

  ctx.textAlign = 'center'
  if (!(plantilla && fondo)) {
    letra(112)
    ctx.fillText('CONVOCATORIA', ANCHO / 2, 520, 1000)
  }
  letra(41)
  ctx.fillText(datos.partido.toUpperCase(), ANCHO / 2, 587, 1000)
  letra(38)
  ctx.fillText(datos.cuando, ANCHO / 2, 650, 1000)

  const filas = Math.max(datos.columnas[0].length, 1)
  const salto = Math.min(61, 430 / filas)
  datos.columnas.forEach((col, c) => {
    const x = c === 0 ? 63 : 598
    col.forEach((j, i) => {
      const y = 786 + i * salto
      ctx.textAlign = 'left'
      letra(Math.min(44, salto * 0.8))
      ctx.fillText(j.texto, x, y, 385)
      let fin = x + Math.min(ctx.measureText(j.texto).width, 385) + 14
      for (const tipo of ['capitan', 'portero']) {
        if (!j[tipo]) continue
        icono(ctx, tipo, fin, y)
        fin += 48
      }
    })
  })

  if (escudo && !(plantilla && fondo)) {
    // El diseño lleva el escudo en blanco: se conserva la silueta y el detalle en gris claro.
    const k = Math.min(160 / escudo.width, 160 / escudo.height)
    ctx.filter = 'grayscale(1) brightness(1.9)'
    ctx.drawImage(escudo, (ANCHO - escudo.width * k) / 2, 1250 - (escudo.height * k) / 2, escudo.width * k, escudo.height * k)
    ctx.filter = 'none'
  }
}
