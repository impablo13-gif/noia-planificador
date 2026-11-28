# Nexo V2 — Banco de tareas inteligente y asistente de cuerpo técnico

Auditoría y arquitectura (28/11/2026). Complementa `NEXO-EVOLUCION.md`; documento vivo.

## 1. Auditoría de lo que ya existe (y se conserva)

| Área | Estado actual |
|---|---|
| Stack | React 18 + Vite 5, PWA, hash routing. Sin backend propio. |
| Datos | localStorage (claves `noia-plan:*`, prefijadas por perfil de equipo) + IndexedDB para archivos. Cuenta opcional con Firebase (proyecto de Aurel) que sincroniza entre dispositivos. |
| Banco de tareas | `getTareas()`: nombre, contenido (AP/DP/TO/TD/ABP/5x4…), momento, descripción, objetivo, pautas, espacio, duración, jugadores, foto/campograma. Importador `.nexo.json` y de documentación (ZIP/Drive). |
| Tareas de Pablo | 411 ya convertidas desde el disco: 200 de `E:\METODOLOGÍA\TAREAS` y 211 de los campogramas del USB, más 81 sesiones del Dropbox (conversores en `datos-pablo/`). Nueva carpeta: `E:\Noia 2026-2027\Tareas en modelo tarea`. |
| Sesiones y planificación | Sesiones, microciclo tipo, mesociclos, semana en un clic, plan vs hecho, control de contenidos. |
| Carga y salud | RPE/bienestar, ACWR, monotonía, semáforo, lesiones, readaptación, evaluaciones físicas. |
| Análisis | Quinteto (estadística), Atalaya (vídeo y tracking V2), informes, quintetos, patrones de gol, ficha automática del rival. |
| IA | Asistente central (Ctrl+J) con contexto por temas, sin API de pago: prompt para Claude Pro u Ollama local (qwen2.5:3b). |

## 2. Qué es viable gratis (y qué no)

| Necesidad | Solución 0 € | Límite honesto |
|---|---|---|
| Comprender una tarea | Motor propio de conocimiento de fútbol sala (fundamentos + condicionantes → mecanismos) en el navegador | Interpreta lo escrito; lo que no consta se marca «no consta», no se inventa |
| Razonamiento más profundo | Ollama local (opcional) o prompt completo para Claude Pro | Ollama 3B es limitado; Claude Pro es copiar/pegar |
| PDF/DOCX/PPTX del disco | Conversores locales (`datos-pablo/*.py`) + importador del navegador | PDF escaneados: OCR (Tesseract, gratis) en una fase posterior |
| Búsqueda semántica | Expansión por conceptos (tesauro de fútbol sala) + similitud por vector de conceptos | Sin embeddings en la nube |
| Vídeo | Clips, marcas y etiquetas (Atalaya) | Sin reconocimiento automático de acciones: no se promete |
| Agentes | Un asistente central con módulos (tareas, 2.º, PF, análisis, planificación, cargas) | Más barato y coherente que 7 agentes sueltos |

## 3. Arquitectura

```
Disco / USB / Drive ─► importación ─► Banco de tareas ─► src/tareasConocimiento.js
   (extracción · interpretación · mecanismos · metodología · evaluación «pretende vs provoca»
    · variantes · relaciones · progresiones · carencias · búsqueda por conceptos)
          │                       │                          │
   Banco inteligente (UI)   Asistente central          Planificación / sesiones
                            (2.º · PF · análisis · cargas)
```

Principios: el análisis es derivado (se recalcula, no pisa la tarea original), trazable (cada
conclusión dice de qué texto o regla sale) y descartable. Nada se vuelve obligatorio.

## 4. Fases

1. Motor de conocimiento + Banco inteligente.
2. Asistente conectado al banco (seleccionar / adaptar / crear, con trazabilidad).
3. Preparación física (30 funciones acordadas).
4. Segundo entrenador (1-14 y 19-28).
5. Validación con las tareas reales de Pablo.

## 5. Estado (28/11/2026)

- Fase 1 hecha: `src/tareasConocimiento.js` + Tareas → Banco inteligente. Validado con 314 tareas reales
  de Pablo (114 nuevas de `E:\Noia 2026-2027\Tareas en modelo tarea`, convertidas con
  `datos-pablo/modelo_tarea.py`, y 200 de METODOLOGÍA). Los fallos detectados con esos datos
  (espacio de referencia del fútbol sala ≈ 80 m²/jugador, «SE» que casaba con «se…», medidas leídas
  como jugadores, «salir ante presión» confundido con presionar, «sin porterías») están corregidos y
  cubiertos por tests.
- Fase 2 hecha: el asistente (Ctrl+J) recibe las 5 tareas del banco más relacionadas con su ficha y la
  regla seleccionar / adaptar / crear con trazabilidad; respuesta inmediata para «¿qué tareas para…?».
- Fase 3 hecha: Bienestar y carga → Preparación física (`src/prepFisica.js`), las 30 ayudas del PF.
- Fase 4 hecha: Mi Nexo → Segundo entrenador (`src/segundoEntrenador.js`), funciones 1-14 y 19-28.
- Pendiente: OCR de PDF escaneados (Tesseract), embeddings locales opcionales con Ollama,
  importación directa de .pptx desde el navegador (hoy con el conversor local), colecciones y
  comparador de tareas, generación de tareas nuevas con la ficha completa desde el asistente.
