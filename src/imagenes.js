// Reduce una imagen antes de guardarla para que las fotos y escudos pesen
// poco y se sincronicen con la cuenta (límite 1,5 MB por archivo).
// Escudos en PNG (conservan la transparencia); fotos en JPEG.
export async function reducirImagen(file, { max = 512, png = false } = {}) {
  try {
    const bmp = await createImageBitmap(file)
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * escala))
    const h = Math.max(1, Math.round(bmp.height * escala))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(bmp, 0, 0, w, h)
    const tipo = png ? 'image/png' : 'image/jpeg'
    const blob = await new Promise((res) => canvas.toBlob(res, tipo, 0.86))
    if (!blob) return file
    const nombre = file.name.replace(/\.[a-z0-9]+$/i, '') + (png ? '.png' : '.jpg')
    return new File([blob], nombre, { type: tipo })
  } catch {
    return file
  }
}
