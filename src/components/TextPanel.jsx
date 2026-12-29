import React, { useMemo, useRef, useState } from 'react';
import { LANGUAGES, MAX_LENGTH, useStore } from '../store';
import { findRanges, phraseContains, wordAt } from '../lib/words';


function Highlighted({ text, ranges }) {
  if (!ranges.length) return text;
  const parts = [];
  let last = 0;
  ranges.forEach(([start, end], i) => {
    if (start > last) parts.push(text.slice(last, start));
    parts.push(<mark key={i}>{text.slice(start, end)}</mark>);
    last = end;
  });
  parts.push(text.slice(last));
  return parts;
}

export default function TextPanel({ lang, onEdit }) {
  const text = useStore((s) => s.texts[lang]);
  const mappings = useStore((s) => s.mappings);
  const activePair = useStore((s) => s.activePair);
  const setActivePair = useStore((s) => s.setActivePair);
  const status = useStore((s) => s.status);
  const lastEdited = useStore((s) => s.lastEdited);

  const backdropRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const term = activePair != null ? mappings[activePair]?.[lang] : '';
  const ranges = useMemo(() => findRanges(text, term), [text, term]);
  const isTarget = status === 'loading' && lastEdited !== lang;
  const isLinking = status === 'mapping' && lastEdited !== lang;

  const pickPairAtCaret = (e) => {
    const { selectionStart, selectionEnd, value } = e.currentTarget;
    const selected = value.slice(selectionStart, selectionEnd).trim();
    const word = selected || wordAt(value, selectionStart);
    if (!word) return setActivePair(null);
    const lower = word.toLocaleLowerCase();
    let index = mappings.findIndex((m) => m[lang].toLocaleLowerCase() === lower);
    if (index === -1) index = mappings.findIndex((m) => phraseContains(m[lang], word));
    setActivePair(index === -1 ? null : index);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available (insecure context)
    }
  };

  return (
    <section className={`panel${isTarget ? ' is-loading' : ''}`}>
      <header className="panel-header">
        <span className="panel-lang">
          <span className="lang-code">{lang.toUpperCase()}</span>
          {LANGUAGES[lang].label}
        </span>
        <div className="panel-actions">
          <button type="button" className="ghost-button" onClick={copy} disabled={!text}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </header>

      <div className="editor">
        <div className="editor-backdrop" ref={backdropRef} aria-hidden="true">
          <Highlighted text={text} ranges={ranges} />
          {'\n'}
        </div>
        <textarea
          className="editor-input"
          value={text}
          lang={lang}
          spellCheck
          maxLength={MAX_LENGTH}
          placeholder={LANGUAGES[lang].placeholder}
          onChange={(e) => onEdit(lang, e.target.value)}
          onSelect={pickPairAtCaret}
          onBlur={() => setActivePair(null)}
          onScroll={(e) => {
            if (backdropRef.current) backdropRef.current.scrollTop = e.currentTarget.scrollTop;
          }}
        />
      </div>

      <footer className="panel-footer">
        <span>{isTarget ? 'Translating…' : ' '}</span>
        <span>
          {text.length} / {MAX_LENGTH}
        </span>
      </footer>
    </section>
  );
}
