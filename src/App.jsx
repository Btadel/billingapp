import React from 'react';
import TextPanel from './components/TextPanel';
import Toolbar from './components/Toolbar';
import WordMappings from './components/WordMappings';
import { useStore } from './store';
import { useTranslator } from './useTranslator';
import './styles/app.css';

function App() {
  const { edit, retranslate, cancel } = useTranslator();
  const status = useStore((s) => s.status);
  const error = useStore((s) => s.error);
  const setFormality = useStore((s) => s.setFormality);
  const clear = useStore((s) => s.clear);

  const changeFormality = (value) => {
    setFormality(value);
    retranslate();
  };

  const clearAll = () => {
    cancel();
    clear();
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo" aria-hidden="true">
            <span />
            <span />
          </span>
          <h1>Bi Link</h1>
        </div>
        <p>Write in French or English and see how every word links across both languages.</p>
      </header>

      <main className="workspace">
        <Toolbar onFormalityChange={changeFormality} onClear={clearAll} />

        {status === 'error' && (
          <div className="alert" role="alert">
            <span>{error}</span>
            <button type="button" className="ghost-button" onClick={retranslate}>
              Retry
            </button>
          </div>
        )}

        <div className="panels">
          <TextPanel lang="fr" onEdit={edit} />
          <TextPanel lang="en" onEdit={edit} />
        </div>

        <WordMappings />
        <p className="hint">Tip: put the cursor on a word to see its translation light up on the other side.</p>
      </main>
    </div>
  );
}

export default App;
