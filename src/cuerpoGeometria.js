// Geometría del mapa del cuerpo (viewBox 200 × 424). Solo datos de formas.
// En la vista frontal, el lado izquierdo de la pantalla es el DERECHO del
// jugador; en la de espalda, al revés. Las extremidades son polígonos que se
// estrechan, y el lado opuesto se obtiene por simetría.

const r = (zona, lado, forma) => ({ zona, lado, ...forma })
const L = (x1, y1, x2, y2, w) => ({ t: 'line', x1, y1, x2, y2, w })
const C = (cx, cy, rad) => ({ t: 'circle', cx, cy, rad })
const E = (cx, cy, rx, ry) => ({ t: 'ellipse', cx, cy, rx, ry })
const R = (x, y, w, h, rx) => ({ t: 'rect', x, y, w, h, rx })
const P = (pts) => ({ t: 'poly', pts })
const mir = (pts) => pts.map(([x, y]) => [200 - x, y])

// Pareja simétrica: `izq` es el lado que cae a la izquierda de la pantalla.
const parP = (zona, izq, der, pts) => [r(zona, izq, P(pts)), r(zona, der, P(mir(pts)))]
const parC = (zona, izq, der, cx, cy, rad) => [r(zona, izq, C(cx, cy, rad)), r(zona, der, C(200 - cx, cy, rad))]
const parE = (zona, izq, der, cx, cy, rx, ry) => [r(zona, izq, E(cx, cy, rx, ry)), r(zona, der, E(200 - cx, cy, rx, ry))]

const BRAZO = [[50, 90], [65, 92], [57, 141], [44, 139]]
const ANTEBRAZO = [[44, 159], [55, 159], [46, 207], [37, 205]]
const MUSLO = [[70, 218], [97, 218], [91, 288], [70, 288]]
const ESPINILLA = [[72, 312], [90, 312], [85, 374], [73, 374]]
const GEMELO = [[69, 314], [91, 314], [88, 342], [84, 374], [74, 374], [70, 342]]

// Siluetas de relleno (no seleccionables) que unen las regiones.
export const RELLENO = [
  r('', null, P([[68, 66], [132, 66], [130, 118], [124, 190], [76, 190], [70, 118]])),
  r('', null, P([[76, 184], [124, 184], [126, 222], [74, 222]])),
  r('', null, P(BRAZO)), r('', null, P(mir(BRAZO))),
  r('', null, P(ANTEBRAZO)), r('', null, P(mir(ANTEBRAZO))),
  r('', null, C(40, 213, 6)), r('', null, C(160, 213, 6)),
  r('', null, P(MUSLO)), r('', null, P(mir(MUSLO))),
  r('', null, P(ESPINILLA)), r('', null, P(mir(ESPINILLA))),
  r('', null, L(100, 52, 100, 70, 14)),
]

const COMUNES = [r('Cabeza', null, E(100, 34, 18, 21)), r('Cuello', null, L(100, 55, 100, 68, 13))]

export const FRENTE = [
  ...COMUNES,
  ...parC('Hombro', 'Derecho', 'Izquierdo', 66, 80, 14),
  r('Pecho', null, R(75, 72, 50, 48, 14)), r('Abdomen', null, R(79, 124, 42, 52, 14)),
  ...parP('Brazo', 'Derecho', 'Izquierdo', BRAZO),
  ...parC('Codo', 'Derecho', 'Izquierdo', 49, 150, 9),
  ...parP('Antebrazo', 'Derecho', 'Izquierdo', ANTEBRAZO),
  ...parC('Cadera', 'Derecho', 'Izquierdo', 80, 190, 12),
  r('Ingle', null, E(100, 208, 11, 12)),
  ...parP('Muslo', 'Derecho', 'Izquierdo', MUSLO),
  ...parC('Rodilla', 'Derecho', 'Izquierdo', 81, 298, 12),
  ...parP('Espinilla', 'Derecho', 'Izquierdo', ESPINILLA),
  ...parC('Tobillo', 'Derecho', 'Izquierdo', 79, 383, 8),
  ...parE('Pie', 'Derecho', 'Izquierdo', 74, 404, 13, 7),
]

export const ESPALDA = [
  ...COMUNES,
  ...parC('Hombro', 'Izquierdo', 'Derecho', 66, 80, 14),
  r('Espalda', null, R(75, 72, 50, 54, 14)), r('Lumbar', null, R(79, 128, 42, 44, 14)),
  ...parP('Brazo', 'Izquierdo', 'Derecho', BRAZO),
  ...parC('Codo', 'Izquierdo', 'Derecho', 49, 150, 9),
  ...parP('Antebrazo', 'Izquierdo', 'Derecho', ANTEBRAZO),
  ...parE('Glúteo', 'Izquierdo', 'Derecho', 87, 198, 15, 14),
  ...parP('Isquios', 'Izquierdo', 'Derecho', MUSLO),
  ...parC('Rodilla', 'Izquierdo', 'Derecho', 81, 298, 12),
  ...parP('Gemelo', 'Izquierdo', 'Derecho', GEMELO),
  ...parC('Tobillo', 'Izquierdo', 'Derecho', 79, 383, 8),
  ...parE('Pie', 'Izquierdo', 'Derecho', 74, 404, 13, 7),
]
