import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { contarPor } from '../graficos.js'
import { documentosPorCaducar } from '../documentos.js'
import { BarChart } from './Graficos.jsx'

// Panel de documentos: dónde se concentran, qué caduca y qué hay adjuntado en la app.
export default function DashboardDocumentos({ docs, adjuntos, hoy }) {
  const porCarpeta = useMemo(() => contarPor(docs, (d) => d.carpeta, { vacio: 'Sin carpeta' }).map((b) => ({ ...b, label: b.label.slice(0, 9) })), [docs])
  const porOrigen = useMemo(() => contarPor(adjuntos, (a) => a.origen).map((b) => ({ ...b, label: b.label.slice(0, 9) })), [adjuntos])
  const caduc = useMemo(() => {
    const l = documentosPorCaducar(docs, hoy, 30)
    const vencidos = l.filter((d) => d.dias < 0).length
    const conFecha = docs.filter((d) => d.caduca).length
    return [{ label: 'Vencidos', v: vencidos }, { label: '≤30 días', v: l.length - vencidos }, { label: 'Vigentes', v: conFecha - l.length }]
  }, [docs, hoy])
  if (!docs.length && !adjuntos.length) return null
  const Card = ({ t, children }) => <section className="hoy-card" style={{ margin: 0 }}><h3>{t}</h3>{children}</section>
  return (
    <section aria-label="Panel de documentos" style={{ margin: '0 0 12px' }}>
      <h3 style={{ margin: '0 0 8px', display: 'flex', gap: 6, alignItems: 'center' }}><BarChart3 size={16} /> Panel · {docs.length} documentos · {adjuntos.length} adjuntos</h3>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        {docs.length > 0 && <Card t="Documentos por carpeta"><BarChart barras={porCarpeta} titulo="Documentos por carpeta" /></Card>}
        {caduc.some((b) => b.v > 0) && <Card t="Caducidad (solo los que tienen fecha)"><BarChart barras={caduc} titulo="Documentos por estado de caducidad" /></Card>}
        {adjuntos.length > 0 && <Card t="Adjuntos en la app por origen"><BarChart barras={porOrigen} titulo="Adjuntos por origen" /></Card>}
      </div>
    </section>
  )
}
