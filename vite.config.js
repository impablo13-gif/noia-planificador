import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Dos builds:
//  - la de siempre (Segundo Cerebro en GitHub Pages, /noia-planificador/);
//  - la PÚBLICA de Nexo (NEXO_PUBLICO=1): sin datos de ningún club ni rutas
//    de un disco concreto (se sustituyen por src/publico/*) y con su propia
//    base (NEXO_BASE, por defecto /nexo/).
const PUBLICO = process.env.NEXO_PUBLICO === '1'
const SUSTITUTOS = {
  'seedData.js': 'src/publico/seedData.js',
  'bibliotecaLocal.js': 'src/publico/bibliotecaLocal.js',
  // Las tareas (catálogo de 200 ejercicios) SÍ van en la versión pública.
  'assistantPrompt.md': 'src/publico/assistantPrompt.md',
  'mesocicloPrompt.md': 'src/publico/mesocicloPrompt.md',
  // NEXO_CON_NUBE=1: build pública sin datos de club pero con el login de la cuenta de su dueño.
  ...(process.env.NEXO_CON_NUBE === '1' ? {} : { 'nubeConfig.js': 'src/publico/nubeConfig.js' }),
}

function sinDatosPersonales() {
  return {
    name: 'nexo-sin-datos-personales',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const [ruta, query] = source.split('?')
      const nombre = path.basename(ruta)
      if (!SUSTITUTOS[nombre] || !importer || importer.includes(`${path.sep}publico${path.sep}`) || importer.includes('/publico/')) return null
      return path.resolve(SUSTITUTOS[nombre]) + (query ? `?${query}` : '')
    },
  }
}

export default defineConfig(({ command }) => ({
  // NEXO_BASE manda si se da (p. ej. '/' para la app local instalable).
  base: command === 'build' ? (process.env.NEXO_BASE || (PUBLICO ? '/nexo/' : '/noia-planificador/')) : '/',
  plugins: [react(), ...(PUBLICO ? [sinDatosPersonales()] : [])],
  define: { 'import.meta.env.NEXO_PUBLICO': JSON.stringify(PUBLICO), 'import.meta.env.NEXO_CON_NUBE': JSON.stringify(process.env.NEXO_CON_NUBE === '1') },
}))
