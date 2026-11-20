import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, CornerDownLeft } from 'lucide-react'
import { buildSearchIndex, searchItems } from '../searchIndex.js'
import { ALL_SECTIONS } from '../navigation.js'

// Paleta de búsqueda (Ctrl/Cmd + K): un solo sitio para llegar a cualquier
// jugador, rival, partido, tarea, jugada o pantalla sin recorrer el menú.
export default function GlobalSearch({ onClose, onNavigate, onGoToRival }) {
  const index = useMemo(() => buildSearchIndex(ALL_SECTIONS), [])
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const results = useMemo(() => searchItems(index, query), [index, query])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    setActive(0)
  }, [query])

  function open(item) {
    if (!item) return
    if (item.target.opponentId) onGoToRival(item.target.opponentId)
    else onNavigate(item.target.section)
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') open(results[active])
  }

  return (
    <div className="modal-backdrop search-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-palette" role="dialog" aria-modal="true" aria-label="Buscar en toda la aplicación">
        <div className="search-palette__input">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Busca jugadores, rivales, partidos, tareas, jugadas, pantallas…"
            aria-label="Buscar"
          />
          <kbd>Esc</kbd>
        </div>
        <div className="search-palette__results" role="listbox">
          {!query.trim() && <div className="search-palette__empty">Escribe para buscar en {index.length} elementos de la aplicación.</div>}
          {query.trim() && results.length === 0 && <div className="search-palette__empty">Nada coincide con «{query}».</div>}
          {results.map((r, i) => (
            <button
              key={`${r.kind}-${r.title}-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              className={`search-result${i === active ? ' is-active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => open(r)}
            >
              <span className="search-result__kind">{r.kind}</span>
              <span className="search-result__title">{r.title}</span>
              <span className="search-result__subtitle">{r.subtitle}</span>
              {i === active && <CornerDownLeft size={14} className="search-result__enter" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
