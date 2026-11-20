// Identidad del PRODUCTO en un solo sitio. Lo que es del club que usa la app
// (nombre, escudo, color, temporada, cuerpo técnico) NO va aquí: es un dato
// del cliente y vive en la ficha de Organización (db.js). Cambiar de nombre
// el producto es cambiar este archivo, sin tocar ningún dato de nadie.
export const BRAND = Object.freeze({
  name: 'Banquillo',
  tagline: 'Centro de operaciones del cuerpo técnico',
  description: 'Planificación, plantilla, rendimiento, análisis y herramientas de un cuerpo técnico de fútbol sala, en un único espacio de trabajo.',
  // Color de producto (cuando el club no ha elegido el suyo).
  accent: '#3355d1',
})
