# Publicar Nexo

Hay dos versiones:

| | Tu versión (local) | Versión comercial (pública) |
|---|---|---|
| Datos incluidos | Calendario del Noia, tus 200 tareas, tus prompts, rutas de tu disco | Solo las 200 tareas (catálogo). Nada del club ni prompts personales |
| Dónde | `C:\Users\impab\Documents\Nexo-app` (acceso directo «Nexo» en el escritorio) | GitHub Pages, repositorio aparte (solo la app construida) |
| Cómo se construye | `Actualizar-Nexo.cmd` | `scripts\publicar-nexo.ps1` |

## Versión comercial

1. `.\scripts\publicar-nexo.ps1` (necesita `gh` con sesión iniciada).
2. Construye con `NEXO_PUBLICO=1` (vite.config.js sustituye seedData,
   bibliotecaLocal y las plantillas de prompts por `src/publico/*`).
3. Comprueba que no aparece ningún dato personal; si aparece, no publica.
4. Sube solo la carpeta construida a un repositorio público aparte
   (`impablo13-gif/nexo`) y activa GitHub Pages.

Es una PWA: desde la web se instala como app (ordenador, Android, iPhone),
funciona sin conexión y guarda los datos en el dispositivo del usuario.
Para tiendas (Google Play / App Store) haría falta empaquetarla después
(p. ej. con una TWA o Capacitor) y cuentas de desarrollador (de pago en el
caso de Apple).

Las ediciones (Esencial, Completo…) se eligen hoy en Ajustes como vista
previa; cuando haya licencias, la edición la fijará la licencia.

## Con cuenta en la nube (`nexo-personal`)

`.\scripts\publicar-nexo.ps1 -ConNube` construye con `NEXO_CON_NUBE=1` y conserva el login de Firebase. Cada repositorio de salida tiene su propia carpeta y remoto (`nexo-publico`, `nexo-publico-<nombre>`), así que no se pisan.

## Clasificación automática

`scripts/rfef-clasificacion.mjs` descarga la tabla pública de la RFEF (con la cookie de sesión que exige la web) y escribe `clasificacion.json`. Un repositorio público `nexo-datos` la ejecuta cada 3 h con `scripts/nexo-datos-clasificacion.yml` (se copia a `.github/workflows/`). La app lo lee desde *Clasificación → Actualización automática*.

- Solo el equipo en curso (espacio principal de tu versión) trae la dirección de serie; la versión pública y los demás equipos empiezan en blanco y pueden añadir la suya (otro grupo: variables `RFEF_COMP` y `RFEF_GRUPO` del script).
- Si la RFEF cambia su web, el script falla y se conserva la última tabla.
