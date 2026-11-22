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
