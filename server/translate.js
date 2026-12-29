const LANGUAGES = { fr: 'French', en: 'English' };
const FORMALITIES = ['informal', 'formal'];
const MODES = ['translate', 'align', 'fix'];
export const MAX_LENGTH = 2000;

export class TranslateError extends Error {
  constructor(message, status = 400, code = 'bad_request') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function checkText(value, name = 'Text') {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TranslateError(`${name} is required.`);
  }
  if (value.length > MAX_LENGTH * 2) {
    throw new TranslateError(`${name} is limited to ${MAX_LENGTH} characters.`);
  }
}

function validate(input) {
  const { mode = 'translate', text, translation, from, to, formality = 'informal' } = input || {};
  if (!MODES.includes(mode)) throw new TranslateError('Unknown mode.');
  checkText(text);
  if (text.length > MAX_LENGTH) {
    throw new TranslateError(`Text is limited to ${MAX_LENGTH} characters.`);
  }
  if (!LANGUAGES[from] || !LANGUAGES[to] || from === to) {
    throw new TranslateError('Unsupported language pair.');
  }
  if (!FORMALITIES.includes(formality)) {
    throw new TranslateError('Unknown formality.');
  }
  if (mode === 'align') checkText(translation, 'Translation');
  return { mode, text, translation, from, to, formality };
}

/* ---------- Prompts ---------- */

function translatePrompt({ from, to, formality }) {
  const source = LANGUAGES[from];
  const target = LANGUAGES[to];
  const tone =
    to === 'fr' ? (formality === 'formal' ? ' (use "vous")' : ' (use "tu")') : '';
  return [
    `Translate the user's text into ${target}. It is mostly ${source}, but it may mix in ${target} words: translate the whole meaning into natural ${target}.`,
    `Use a ${formality} tone${tone}. Keep punctuation and line breaks.`,
    'The text may stop in the middle of a sentence: translate what is there, do not complete it.',
    'Reply with the translation only, nothing else.',
  ].join('\n');
}

function alignPrompt({ from, to }) {
  return [
    `You link a ${LANGUAGES[from]} text to its ${LANGUAGES[to]} translation, word by word.`,
    'Answer with a JSON object only: {"mapping": [{"source": string, "target": string}]}.',
    'List each word or short expression of the source in reading order with its equivalent in the translation.',
    'Copy both sides exactly as they are written in each text. Skip punctuation and words that have no equivalent.',
  ].join('\n');
}

function fixPrompt({ from, to }) {
  const source = LANGUAGES[from];
  const target = LANGUAGES[to];
  return [
    `The user writes in ${source} but sometimes switches to ${target} words.`,
    `Replace every ${target} word or expression with the ${source} equivalent that fits the context and the grammar of the sentence.`,
    'Change nothing else: keep spelling, punctuation, spacing and unfinished words as they are.',
    'Answer with a JSON object only: {"corrected": string}. If there is nothing to replace, return the text unchanged.',
  ].join('\n');
}

/* ---------- OpenAI calls ---------- */

async function callOpenAI(payload, { apiKey, model, baseUrl, reasoningEffort, signal, fetchImpl = fetch }) {
  if (!apiKey) {
    throw new TranslateError('OPENAI_API_KEY is not set on the server.', 500, 'missing_key');
  }
  const send = (body) =>
    fetchImpl(`${baseUrl || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

  const body = { model: model || 'gpt-5.4-mini', ...payload };
  // Translation needs no reasoning, and skipping it saves most of the wait.
  const effort = reasoningEffort ?? 'none';
  if (effort) body.reasoning_effort = effort;

  let response = await send(body);
  if (!response.ok && response.status === 400 && body.reasoning_effort) {
    // Some models do not accept this parameter, try again without it.
    const text = await response.text();
    if (text.includes('reasoning')) {
      delete body.reasoning_effort;
      response = await send(body);
    } else {
      throw upstreamError(response.status, text);
    }
  }
  if (!response.ok) throw upstreamError(response.status, await response.text());
  return response;
}

function upstreamError(status, text) {
  let message = `Translation service error (${status}).`;
  try {
    message = JSON.parse(text)?.error?.message || message;
  } catch {
    // keep the generic message
  }
  return new TranslateError(message, 502, 'upstream_error');
}

async function callJSON(system, user, options) {
  const response = await callOpenAI(
    {
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    },
    options
  );
  const body = await response.json();
  try {
    return JSON.parse(body?.choices?.[0]?.message?.content || '');
  } catch {
    throw new TranslateError('The translation service returned an invalid response.', 502, 'bad_upstream');
  }
}

// Streams the translation, calling onChunk with each new piece of text.
export async function streamTranslation(params, options, onChunk) {
  const response = await callOpenAI(
    {
      stream: true,
      messages: [
        { role: 'system', content: translatePrompt(params) },
        { role: 'user', content: params.text },
      ],
    },
    options
  );

  const decoder = new TextDecoder();
  let buffer = '';
  for await (const part of response.body) {
    buffer += decoder.decode(part, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const piece = JSON.parse(data)?.choices?.[0]?.delta?.content;
        if (piece) onChunk(piece);
      } catch {
        // ignore keep-alive or partial lines
      }
    }
  }
}

export async function alignTranslation(params, options) {
  const data = await callJSON(
    alignPrompt(params),
    JSON.stringify({ source: params.text, translation: params.translation }),
    options
  );
  const mapping = Array.isArray(data.mapping) ? data.mapping : [];
  return {
    mapping: mapping
      .filter((p) => p && typeof p.source === 'string' && typeof p.target === 'string')
      .map((p) => ({ source: p.source.trim(), target: p.target.trim() }))
      .filter((p) => p.source && p.target),
  };
}

export async function fixMixedWords(params, options) {
  const data = await callJSON(fixPrompt(params), params.text, options);
  return { corrected: typeof data.corrected === 'string' ? data.corrected : params.text };
}

/* ---------- HTTP handler (Vercel function and Vite dev server) ---------- */

function sendJSON(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export async function handleTranslateRequest(body, env, res) {
  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) controller.abort();
  });
  const options = {
    apiKey: env.OPENAI_API_KEY,
    model: env.OPENAI_MODEL,
    baseUrl: env.OPENAI_BASE_URL,
    reasoningEffort: env.OPENAI_REASONING_EFFORT,
    signal: controller.signal,
  };

  try {
    const params = validate(body);
    if (params.mode === 'align') return sendJSON(res, 200, await alignTranslation(params, options));
    if (params.mode === 'fix') return sendJSON(res, 200, await fixMixedWords(params, options));

    let started = false;
    await streamTranslation(params, options, (piece) => {
      if (!started) {
        started = true;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
      }
      res.write(piece);
    });
    if (!started) res.statusCode = 200;
    res.end();
  } catch (error) {
    if (controller.signal.aborted) return res.end();
    if (res.headersSent) return res.end();
    if (error instanceof TranslateError) {
      return sendJSON(res, error.status, { error: error.message, code: error.code });
    }
    console.error(error);
    return sendJSON(res, 500, { error: 'Unexpected server error.', code: 'internal' });
  }
}
