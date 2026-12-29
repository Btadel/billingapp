import { useCallback, useEffect, useRef } from 'react';
import { useStore } from './store';
import { alignTexts, fixMixedWords, streamTranslation } from './lib/api';

// Short pause while a word is being typed; none once it is finished.
const TYPING_DELAY = 300;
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
      controller.current = null;
      setTexts({ [to]: '' });
      setMappings([]);
      setStatus('idle');
      return;
    }

    const current = new AbortController();
    controller.current = current;
    const { signal } = current;
    const isCurrent = () => controller.current === current;
    setStatus('loading');

    try {
      // Fixing words typed in the other language runs alongside the translation.
      const fixing = autoSwitch
        ? fixMixedWords({ text, from, to }, signal).catch((error) => {
            if (error.name !== 'AbortError') console.warn('Auto-switch failed:', error.message);
            return text;
          })
        : Promise.resolve(text);

      // While streaming, keep the end of the previous translation so the text
      // does not flash back to a few words each time a new request starts.
      const previous = texts[to];
      const translation = await streamTranslation({ text, from, to, formality }, signal, (partial) => {
        if (isCurrent()) setTexts({ [to]: previous.startsWith(partial) ? previous : partial });
      });
      if (!isCurrent()) return;
      setTexts({ [to]: translation });
      setStatus('mapping');

      let source = text;
      const corrected = await fixing;
      if (!isCurrent()) return;
      // Only swap the words if the user has not kept typing meanwhile.
      if (corrected && corrected !== text && useStore.getState().texts[from] === text) {
        setTexts({ [from]: corrected });
        source = corrected;
      }

      const mapping = await alignTexts({ text: source, translation, from, to }, signal);
      if (!isCurrent()) return;
      setMappings(mapping.map((p) => ({ [from]: p.source, [to]: p.target })));
      setStatus('idle');
    } catch (error) {
      if (error.name === 'AbortError' || !isCurrent()) return;
      setStatus('error', error.message);
    }
  }, []);

  const schedule = useCallback(
    (from, immediate = false) => {
      clearTimeout(timer.current);
      if (immediate) {
        run(from);
      } else {
        timer.current = setTimeout(() => run(from), TYPING_DELAY);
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
