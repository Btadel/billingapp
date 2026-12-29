import { create } from 'zustand';

export const LANGUAGES = {
  fr: { label: 'Français', placeholder: 'Écrivez en français…' },
  en: { label: 'English', placeholder: 'Or write in English…' },
};

// Same limit as the server (server/translate.js).
export const MAX_LENGTH = 2000;

export const useStore = create((set) => ({
  texts: { fr: '', en: '' },
  // Pairs of linked words, always stored as { fr, en }.
  mappings: [],
  formality: 'informal',
  autoSwitch: false,
  lastEdited: 'fr',
  status: 'idle', // idle | loading | mapping | error
  error: '',
  activePair: null,
  mappingsOpen: true,

  setText: (lang, text) => set((s) => ({ texts: { ...s.texts, [lang]: text } })),
  setTexts: (texts) => set((s) => ({ texts: { ...s.texts, ...texts } })),
  setLastEdited: (lang) => set({ lastEdited: lang }),
  setMappings: (mappings) => set({ mappings, activePair: null }),
  setFormality: (formality) => set({ formality }),
  toggleAutoSwitch: () => set((s) => ({ autoSwitch: !s.autoSwitch })),
  setStatus: (status, error = '') => set({ status, error }),
  setActivePair: (activePair) => set({ activePair }),
  toggleMappings: () => set((s) => ({ mappingsOpen: !s.mappingsOpen })),
  clear: () =>
    set({ texts: { fr: '', en: '' }, mappings: [], activePair: null, status: 'idle', error: '' }),
}));
