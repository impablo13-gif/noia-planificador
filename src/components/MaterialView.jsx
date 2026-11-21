import { useState } from 'react'
import { Package, Plus, Trash2, Minus } from 'lucide-react'
import PageHeader from './PageHeader.jsx'
import SugerenciasPanel from './SugerenciasPanel.jsx'
import { getMaterial, saveMaterial, getGastos, saveGastos, uid } from '../db.js'
import { materialBajo, totalGastos } from '../utilidades.js'
import { toISODate } from '../dateUtils.js'

const BASE = [{ nombre: 'Balones', cantidad: 0, minimo: 10 }, { nombre: 'Petos', cantidad: 0, minimo: 12 }, { nombre: 'Conos / setas', cantidad: 0, minimo: 20 }, { nombre: 'Botiquín: vendas y tape', cantidad: 0, minimo: 3 }]
const eur = (v) => v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })

// Material y gastos del equipo, lo justo: cuánto hay, aviso cuando baja del
// mínimo y un registro sencillo de gastos. Para quien tenga que llevarlo.
export default function MaterialView() {
  const [items, setItems] = useState(() => getMaterial())
  const [gastos, setGastos] = useState(() => getGastos())
  const [g, setG] = useState({ fecha: toISODate(new Date()), concepto: '', importe: '' })
  const guardarItems = (l) => setItems(saveMaterial(l))
  const bajo = materialBajo(items)
  const hoy = toISODate(new Date())
  const mes = hoy.slice(0, 7)
  return (
    <div>
      <PageHeader icon={Package} title="Material y gastos" hint="Opcional: inventario básico con aviso de mínimos y registro de gastos del equipo." />
      <SugerenciasPanel modulo="material" titulo="Material" items={bajo.map((i) => ({ clave: `mat-${i.id}-${i.cantidad}`, nivel: 'info', texto: `Quedan ${i.cantidad} de «${i.nombre}» (mínimo ${i.minimo}).` }))} />
      <div className="grid cols-2">
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Inventario</h3>
          {items.length === 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => guardarItems(BASE.map((x) => ({ ...x, id: uid() })))}>Empezar con una lista básica</button>}
          <ul className="mat-lista">
            {items.map((i) => (
              <li key={i.id} className={bajo.includes(i) ? 'is-bajo' : ''}>
                <input value={i.nombre} onChange={(e) => guardarItems(items.map((x) => (x.id === i.id ? { ...x, nombre: e.target.value } : x)))} aria-label="Material" />
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Quitar uno" onClick={() => guardarItems(items.map((x) => (x.id === i.id ? { ...x, cantidad: Math.max(0, Number(x.cantidad) - 1) } : x)))}><Minus size={12} /></button>
                <input type="number" min={0} value={i.cantidad} onChange={(e) => guardarItems(items.map((x) => (x.id === i.id ? { ...x, cantidad: Number(e.target.value) } : x)))} aria-label="Cantidad" style={{ width: 64 }} />
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Añadir uno" onClick={() => guardarItems(items.map((x) => (x.id === i.id ? { ...x, cantidad: Number(x.cantidad) + 1 } : x)))}><Plus size={12} /></button>
                <span className="muted" style={{ fontSize: 12 }}>mín.</span>
                <input type="number" min={0} value={i.minimo} onChange={(e) => guardarItems(items.map((x) => (x.id === i.id ? { ...x, minimo: Number(e.target.value) } : x)))} aria-label="Mínimo" style={{ width: 56 }} />
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar" onClick={() => guardarItems(items.filter((x) => x.id !== i.id))}><Trash2 size={12} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => guardarItems([...items, { id: uid(), nombre: '', cantidad: 0, minimo: 0 }])}><Plus size={13} /> Añadir</button>
        </section>
        <section className="card" style={{ marginTop: 0 }}>
          <h3 className="card-title">Gastos</h3>
          <p className="muted" style={{ margin: '0 0 8px' }}>Este mes: <strong>{eur(totalGastos(gastos, { desde: `${mes}-01` }))}</strong> · temporada: <strong>{eur(totalGastos(gastos))}</strong></p>
          <form className="row" style={{ gap: 6, flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); if (!g.concepto.trim() || !g.importe) return; setGastos(saveGastos([{ ...g, id: uid(), importe: Number(g.importe) }, ...gastos])); setG({ ...g, concepto: '', importe: '' }) }}>
            <input type="date" value={g.fecha} onChange={(e) => setG({ ...g, fecha: e.target.value })} style={{ width: 'auto' }} aria-label="Fecha" />
            <input value={g.concepto} onChange={(e) => setG({ ...g, concepto: e.target.value })} placeholder="Concepto" style={{ flex: 1 }} aria-label="Concepto" />
            <input type="number" step="0.01" min={0} value={g.importe} onChange={(e) => setG({ ...g, importe: e.target.value })} placeholder="€" style={{ width: 90 }} aria-label="Importe" />
            <button type="submit" className="btn btn-secondary btn-sm"><Plus size={13} /></button>
          </form>
          <ul className="mat-gastos">{gastos.slice(0, 30).map((x) => <li key={x.id}><span className="muted">{x.fecha}</span> {x.concepto} <strong>{eur(Number(x.importe) || 0)}</strong> <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Borrar gasto" onClick={() => setGastos(saveGastos(gastos.filter((y) => y.id !== x.id)))}><Trash2 size={11} /></button></li>)}</ul>
        </section>
      </div>
    </div>
  )
}
