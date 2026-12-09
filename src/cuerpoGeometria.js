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
  ...mitad('M100 68 C92 68 80 66 62 72 C57 92 66 112 72 130 C69 150 70 170 68 188 C66 200 66 212 70 224 L100 224Z'),
  // Brazo completo (mitad)
  ...mitad('M70 72 C56 68 44 75 42 93 C40 114 41 134 43 152 C42 172 42 194 46 210 C45 220 47 231 53 237 C59 232 61 220 58 210 C61 196 65 176 65 152 C67 134 67 114 68 100Z'),
  // Pierna completa (mitad)
  ...mitad('M70 214 C64 240 66 272 70 296 C68 322 70 352 76 382 C72 394 68 402 67 412 C72 420 92 420 94 412 C94 402 90 394 88 382 C92 352 94 322 94 298 C99 272 101 242 100 218Z'),
  // Cuello y trapecio
  { t: 'path', d: 'M90 50 L110 50 C110 62 114 66 134 72 L66 72 C86 66 90 62 90 50Z' },
]

const CABEZA = 'M100 12 C89 12 85 22 86 33 C87 44 92 53 100 56 C108 53 113 44 114 33 C115 22 111 12 100 12Z'
const CUELLO = 'M90 54 C90 62 86 66 68 72 L132 72 C114 66 110 62 110 54Z'
const DELTOIDE = 'M70 74 C60 70 48 75 44 89 C42 99 44 108 48 114 L64 110 C65 98 66 84 70 74Z'
const BRAZO = 'M48 114 C44 124 43 138 45 151 L62 153 C64 140 66 126 64 110Z'
const CODO = 'M45 152 C45 158 48 164 53 164 C58 164 62 158 62 152Z'
const ANTEBRAZO = 'M45 165 L62 165 C62 181 59 196 56 208 L48 206 C45 193 44 178 45 165Z'
const MANO = 'M47 207 L57 209 C60 219 58 229 54 234 C49 232 46 220 47 207Z'
const RODILLA = 'M71 293 C71 291 94 291 95 293 C97 303 95 315 92 319 L74 319 C70 313 70 303 71 293Z'
const TOBILLO = 'M76 381 C76 379 88 379 88 381 C89 388 88 392 86 396 L78 396 C76 392 75 388 76 381Z'
const PIE = 'M72 397 L88 397 C92 405 93 411 91 415 C84 418 74 418 69 414 C68 407 70 401 72 397Z'

export const FRENTE = [
  una('Cabeza', CABEZA, [100, 33]),
  una('Cuello', CUELLO, [100, 63]),
  una('Pecho', 'M62 76 C78 70 92 72 100 74 C108 72 122 70 138 76 C141 94 134 112 118 122 C108 125 92 125 82 122 C66 112 59 94 62 76Z', [100, 96]),
  ...par('Hombro', 'Derecho', 'Izquierdo', DELTOIDE, [57, 92]),
  una('Abdomen', 'M76 124 C88 126 112 126 124 124 C127 144 124 164 120 182 C110 187 90 187 80 182 C76 164 73 144 76 124Z', [100, 152]),
  ...par('Brazo', 'Derecho', 'Izquierdo', BRAZO, [55, 132]),
  ...par('Codo', 'Derecho', 'Izquierdo', CODO, [53, 158]),
  ...par('Antebrazo', 'Derecho', 'Izquierdo', ANTEBRAZO, [53, 186]),
  ...par('Mano', 'Derecho', 'Izquierdo', MANO, [52, 221]),
  ...par('Cadera', 'Derecho', 'Izquierdo', 'M82 183 C70 186 65 198 66 211 C68 217 79 219 88 216 C87 204 87 192 85 183Z', [74, 199]),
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
  una('Espalda', 'M62 76 C78 70 92 72 100 74 C108 72 122 70 138 76 C141 98 134 118 121 132 C108 136 92 136 79 132 C66 118 59 98 62 76Z', [100, 102]),
  ...par('Hombro', 'Izquierdo', 'Derecho', DELTOIDE, [57, 92]),
  una('Lumbar', 'M79 134 C90 138 110 138 121 134 C124 152 122 168 118 183 C108 188 92 188 82 183 C78 168 76 152 79 134Z', [100, 158]),
  ...par('Brazo', 'Izquierdo', 'Derecho', BRAZO, [55, 132]),
  ...par('Codo', 'Izquierdo', 'Derecho', CODO, [53, 158]),
  ...par('Antebrazo', 'Izquierdo', 'Derecho', ANTEBRAZO, [53, 186]),
  ...par('Mano', 'Izquierdo', 'Derecho', MANO, [52, 221]),
  ...par('Glúteo', 'Izquierdo', 'Derecho', 'M75 184 C66 192 64 206 68 218 C80 225 96 225 100 218 C101 204 100 191 98 184 C92 182 82 182 75 184Z', [86, 202]),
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
  ...sim('M99 76 C90 82 78 84 68 82'), // borde inferior del pectoral
  { d: 'M100 76 L100 182' }, // línea alba
  ...sim('M100 138 L88 138'), ...sim('M100 152 L87 152'), ...sim('M100 166 L88 166'), // cuadrados del abdomen
  ...sim('M76 126 C72 144 72 166 74 182'), // oblicuo
  ...sim('M64 84 C60 94 59 102 58 110'), // separación del deltoides
  ...sim('M86 228 C82 248 81 270 86 290'), // vasto interno
  ...sim('M72 236 C69 256 71 276 76 290'), // vasto externo
  ...sim('M82 324 C80 340 80 358 82 376'), // cresta tibial
]
export const DETALLE_ESPALDA = [
  { d: 'M100 76 L100 182' }, // columna
  ...sim('M99 84 C88 96 82 112 79 132'), // dorsal
  ...sim('M76 76 C74 86 72 98 71 112'), // omóplato
  ...sim('M100 180 C97 192 96 206 98 218'), // pliegue glúteo
  ...sim('M85 230 C83 250 84 270 87 290'), // separación de isquios
  ...sim('M84 324 C83 338 84 354 86 376'), // separación de gemelos
  ...sim('M58 112 C55 124 55 138 56 150'), // tríceps
]
