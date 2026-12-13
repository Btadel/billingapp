import { useCallback, useEffect, useRef } from 'react';
import { useStore } from './store';
import { requestTranslation } from './lib/api';

// Short pause while a word is being typed; none once it is finished.
const DELAY = 300;
const other = (lang) => (lang === 'fr' ? 'en' : 'fr');

export function useTranslator() {
  const timer = useRef(null);
  const controller = useRef(null);

  const run = useCallback(async (from) => {
    const { texts, formality, autoSwitch, setTexts, setMappings, setStatus } = useStore.getState();
    const to = other(from);
    const text = texts[from];

    controller.current?.abort();
    if (!text.trim()) {
      setTexts({ [to]: '' });
      setMappings([]);
      setStatus('idle');
      return;
    }

    const current = new AbortController();
    controller.current = current;
    setStatus('loading');

    try {
      const result = await requestTranslation(
        { text, from, to, formality, fixMixed: autoSwitch },
        current.signal
      );
      if (controller.current !== current) return;

      const update = { [to]: result.translation };
      // Only swap foreign words if the user has not kept typing meanwhile.
      const latest = useStore.getState().texts[from];
      if (autoSwitch && result.correctedSource && latest === text && result.correctedSource !== text) {
        update[from] = result.correctedSource;
      }
      setTexts(update);
      setMappings(result.mapping.map((p) => ({ [from]: p.source, [to]: p.target })));
      setStatus('idle');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setStatus('error', error.message);
    }
  }, []);

  const schedule = useCallback(
    (from, immediate = false) => {
      clearTimeout(timer.current);
      if (immediate) {
        run(from);
      } else {
        timer.current = setTimeout(() => run(from), DELAY);
      }
    },
    [run]
  );

  const edit = useCallback(
    (lang, text) => {
      const { texts, setText, setLastEdited } = useStore.getState();
      const typedForward = text.length > texts[lang].length;
      setText(lang, text);
      setLastEdited(lang);
      // A space or a punctuation mark means a word was just finished.
      schedule(lang, typedForward && /[\s.,;:!?)]$/.test(text));
    },
    [schedule]
  );

  const retranslate = useCallback(() => {
    schedule(useStore.getState().lastEdited, true);
  }, [schedule]);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    controller.current?.abort();
    controller.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  return { edit, retranslate, cancel };
}
