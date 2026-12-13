import React from 'react';
import { useStore } from '../store';

export default function Toolbar({ onFormalityChange, onClear }) {
  const formality = useStore((s) => s.formality);
  const autoSwitch = useStore((s) => s.autoSwitch);
  const toggleAutoSwitch = useStore((s) => s.toggleAutoSwitch);
  const hasText = useStore((s) => Boolean(s.texts.fr || s.texts.en));

  return (
    <div className="toolbar">
      <div className="segmented" role="radiogroup" aria-label="Tone">
        {['informal', 'formal'].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={formality === value}
            className={formality === value ? 'active' : ''}
            onClick={() => onFormalityChange(value)}
          >
            {value === 'formal' ? 'Formal' : 'Informal'}
          </button>
        ))}
      </div>

      <label className="toggle" title="Words typed in the other language are translated in place">
        <input type="checkbox" checked={autoSwitch} onChange={toggleAutoSwitch} />
        <span className="toggle-track" aria-hidden="true">
          <span className="toggle-knob" />
        </span>
        Auto-switch words
      </label>

      <button type="button" className="ghost-button" onClick={onClear} disabled={!hasText}>
        Clear
      </button>
    </div>
  );
}
