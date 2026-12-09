// Geometría del mapa del cuerpo (viewBox 200 × 424): figura atlética con
// grupos musculares dibujados como trazados. Solo datos de formas.
// En la vista frontal, el lado izquierdo de la pantalla es el DERECHO del
// jugador; en la de espalda, al revés. Se dibuja la mitad izquierda de la
// pantalla y el lado opuesto se obtiene reflejándola (m: true).
// Cada región lleva `c`: su centro, donde se coloca la marca de la lesión.

const una = (zona, d, c) => ({ zona, lado: null, t: 'path', d, c })
// Pareja: `izq` es el lado que cae a la izquierda de la pantalla.
const par = (zona, izq, der, d, c) => [
  { zona, lado: izq, t: 'path', d, c },
  { zona, lado: der, t: 'path', d, m: true, c: [200 - c[0], c[1]] },
]
const mitad = (d) => [{ t: 'path', d }, { t: 'path', d, m: true }]

// Siluetas de relleno (no seleccionables): unen las regiones y dan el contorno.
export const RELLENO = [
  // Tronco (mitad)
  ...mitad('M100 68 C92 68 82 66 66 72 C62 92 70 112 76 130 C74 150 74 170 72 188 C70 200 69 212 72 224 L100 224Z'),
  // Brazo completo (mitad)
  ...mitad('M68 72 C54 68 42 76 40 94 C38 114 37 134 39 152 C37 174 36 196 38 210 C36 222 38 233 46 240 C54 235 56 222 54 210 C57 196 60 176 58 152 C62 134 64 114 66 100Z'),
  // Pierna completa (mitad)
  ...mitad('M70 214 C64 240 66 272 70 296 C68 322 70 352 76 382 C72 394 68 402 67 412 C72 420 92 420 94 412 C94 402 90 394 88 382 C92 352 94 322 94 298 C99 272 101 242 100 218Z'),
  // Cuello y trapecio
  { t: 'path', d: 'M90 50 L110 50 C110 62 114 66 130 72 L70 72 C86 66 90 62 90 50Z' },
]

const CABEZA = 'M100 12 C89 12 85 22 86 33 C87 44 92 53 100 56 C108 53 113 44 114 33 C115 22 111 12 100 12Z'
const CUELLO = 'M90 54 C90 62 86 66 72 72 L128 72 C114 66 110 62 110 54Z'
const DELTOIDE = 'M68 74 C58 70 46 76 42 90 C40 100 42 108 46 114 L60 110 C62 98 64 84 68 74Z'
const BRAZO = 'M46 114 C41 124 39 138 41 150 L56 152 C58 140 60 126 60 110Z'
const CODO = 'M40 151 C40 157 44 163 49 163 C54 163 57 157 56 151Z'
const ANTEBRAZO = 'M40 164 L57 164 C57 180 54 196 51 208 L42 206 C39 192 38 178 40 164Z'
const MANO = 'M41 207 L52 209 C55 220 53 232 48 237 C42 234 39 220 41 207Z'
const RODILLA = 'M71 293 C71 291 94 291 95 293 C97 303 95 315 92 319 L74 319 C70 313 70 303 71 293Z'
const TOBILLO = 'M76 381 C76 379 88 379 88 381 C89 388 88 392 86 396 L78 396 C76 392 75 388 76 381Z'
const PIE = 'M72 397 L88 397 C92 405 93 411 91 415 C84 418 74 418 69 414 C68 407 70 401 72 397Z'

export const FRENTE = [
  una('Cabeza', CABEZA, [100, 33]),
  una('Cuello', CUELLO, [100, 63]),
  una('Pecho', 'M66 76 C80 70 92 72 100 74 C108 72 120 70 134 76 C136 94 130 110 116 120 C108 123 92 123 84 120 C70 110 64 94 66 76Z', [100, 94]),
  ...par('Hombro', 'Derecho', 'Izquierdo', DELTOIDE, [53, 92]),
  una('Abdomen', 'M80 122 C90 124 110 124 120 122 C122 142 120 162 116 180 C108 184 92 184 84 180 C80 162 78 142 80 122Z', [100, 152]),
  ...par('Brazo', 'Derecho', 'Izquierdo', BRAZO, [50, 132]),
  ...par('Codo', 'Derecho', 'Izquierdo', CODO, [48, 157]),
  ...par('Antebrazo', 'Derecho', 'Izquierdo', ANTEBRAZO, [48, 185]),
  ...par('Mano', 'Derecho', 'Izquierdo', MANO, [47, 222]),
  ...par('Cadera', 'Derecho', 'Izquierdo', 'M82 181 C72 184 68 196 69 210 C71 216 80 218 88 215 C87 203 87 191 85 181Z', [77, 198]),
  ...par('Muslo', 'Derecho', 'Izquierdo', 'M69 216 C64 238 65 266 71 292 L94 292 C98 268 100 242 98 218 C90 222 78 222 69 216Z', [82, 254]),
  una('Ingle', 'M89 201 C94 203 106 203 111 201 C112 213 108 225 100 235 C92 225 88 213 89 201Z', [100, 216]),
  ...par('Rodilla', 'Derecho', 'Izquierdo', RODILLA, [83, 305]),
  ...par('Espinilla', 'Derecho', 'Izquierdo', 'M73 319 L92 319 C91 341 89 361 87 380 L77 380 C76 361 70 339 73 319Z', [82, 350]),
  ...par('Tobillo', 'Derecho', 'Izquierdo', TOBILLO, [82, 388]),
  ...par('Pie', 'Derecho', 'Izquierdo', PIE, [80, 407]),
]

export const ESPALDA = [
  una('Cabeza', CABEZA, [100, 33]),
  una('Cuello', CUELLO, [100, 63]),
  una('Espalda', 'M66 76 C80 70 92 72 100 74 C108 72 120 70 134 76 C136 98 130 116 118 130 C108 134 92 134 82 130 C70 116 64 98 66 76Z', [100, 102]),
  ...par('Hombro', 'Izquierdo', 'Derecho', DELTOIDE, [53, 92]),
  una('Lumbar', 'M82 132 C92 136 108 136 118 132 C120 150 118 166 114 180 C106 184 94 184 86 180 C82 166 80 150 82 132Z', [100, 158]),
  ...par('Brazo', 'Izquierdo', 'Derecho', BRAZO, [50, 132]),
  ...par('Codo', 'Izquierdo', 'Derecho', CODO, [48, 157]),
  ...par('Antebrazo', 'Izquierdo', 'Derecho', ANTEBRAZO, [48, 185]),
  ...par('Mano', 'Izquierdo', 'Derecho', MANO, [47, 222]),
  ...par('Glúteo', 'Izquierdo', 'Derecho', 'M78 182 C70 190 68 204 72 217 C82 224 96 224 100 217 C101 203 100 190 98 182 C92 180 84 180 78 182Z', [86, 202]),
  ...par('Isquios', 'Izquierdo', 'Derecho', 'M69 224 C65 244 66 268 71 292 L94 292 C98 270 100 246 99 224 C90 227 78 227 69 224Z', [83, 259]),
  ...par('Rodilla', 'Izquierdo', 'Derecho', RODILLA, [83, 305]),
  ...par('Gemelo', 'Izquierdo', 'Derecho', 'M73 319 L92 319 C96 333 94 357 87 380 L77 380 C70 357 69 335 73 319Z', [83, 348]),
  ...par('Tobillo', 'Izquierdo', 'Derecho', TOBILLO, [82, 388]),
  ...par('Pie', 'Izquierdo', 'Derecho', PIE, [80, 407]),
]

// Líneas finas de musculatura (decorativas, no seleccionables). Se reflejan
// las que llevan `m`.
const sim = (d) => [{ d }, { d, m: true }]
export const DETALLE_FRENTE = [
  ...sim('M99 76 C90 82 80 84 72 82'), // borde inferior del pectoral
  { d: 'M100 76 L100 182' }, // línea alba
  ...sim('M100 138 L88 138'), ...sim('M100 152 L87 152'), ...sim('M100 166 L88 166'), // cuadrados del abdomen
  ...sim('M80 124 C76 142 76 164 78 180'), // oblicuo
  ...sim('M62 84 C58 94 56 102 55 110'), // separación del deltoides
  ...sim('M86 228 C82 248 81 270 86 290'), // vasto interno
  ...sim('M72 236 C69 256 71 276 76 290'), // vasto externo
  ...sim('M82 324 C80 340 80 358 82 376'), // cresta tibial
]
export const DETALLE_ESPALDA = [
  { d: 'M100 76 L100 182' }, // columna
  ...sim('M99 84 C90 96 84 110 82 130'), // dorsal
  ...sim('M80 76 C78 86 76 98 75 112'), // omóplato
  ...sim('M100 180 C97 192 96 206 98 218'), // pliegue glúteo
  ...sim('M85 230 C83 250 84 270 87 290'), // separación de isquios
  ...sim('M84 324 C83 338 84 354 86 376'), // separación de gemelos
  ...sim('M54 112 C51 124 51 138 52 148'), // tríceps
]
