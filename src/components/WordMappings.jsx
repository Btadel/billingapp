import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store';

export default function WordMappings() {
  const mappings = useStore((s) => s.mappings);
  const activePair = useStore((s) => s.activePair);
  const setActivePair = useStore((s) => s.setActivePair);
  const isOpen = useStore((s) => s.mappingsOpen);
  const toggle = useStore((s) => s.toggleMappings);

  if (!mappings.length) return null;

  return (
    <section className="mappings">
      <button type="button" className="mappings-toggle" onClick={toggle} aria-expanded={isOpen}>
        <span>
          Word mapping <span className="badge">{mappings.length}</span>
        </span>
        <span className={`chevron${isOpen ? ' open' : ''}`} aria-hidden="true" />
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.ul
            className="mapping-list"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            {mappings.map((pair, i) => (
              <li key={`${i}-${pair.fr}`}>
                <button
                  type="button"
                  className={`chip${activePair === i ? ' active' : ''}`}
                  onMouseEnter={() => setActivePair(i)}
                  onMouseLeave={() => setActivePair(null)}
                  onFocus={() => setActivePair(i)}
                  onBlur={() => setActivePair(null)}
                >
                  <span className="chip-fr">{pair.fr}</span>
                  <span className="chip-arrow" aria-hidden="true">→</span>
                  <span className="chip-en">{pair.en}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  );
}
