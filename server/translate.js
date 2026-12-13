const LANGUAGES = { fr: 'French', en: 'English' };
const FORMALITIES = ['informal', 'formal'];
export const MAX_LENGTH = 2000;

export class TranslateError extends Error {
  constructor(message, status = 400, code = 'bad_request') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function validate(input) {
  const { text, from, to, formality = 'informal', fixMixed = false } = input || {};
  if (typeof text !== 'string' || !text.trim()) {
    throw new TranslateError('Text is required.');
  }
  if (text.length > MAX_LENGTH) {
    throw new TranslateError(`Text is limited to ${MAX_LENGTH} characters.`);
  }
  if (!LANGUAGES[from] || !LANGUAGES[to] || from === to) {
    throw new TranslateError('Unsupported language pair.');
  }
  if (!FORMALITIES.includes(formality)) {
    throw new TranslateError('Unknown formality.');
  }
  return { text, from, to, formality, fixMixed: Boolean(fixMixed) };
}

function buildPrompt({ from, to, formality, fixMixed }) {
  const source = LANGUAGES[from];
  const target = LANGUAGES[to];
  const lines = [
    `You translate ${source} text into ${target}.`,
    `Use a ${formality} tone${to === 'fr' ? (formality === 'formal' ? ' (use "vous")' : ' (use "tu")') : ''}.`,
    'Keep the meaning, punctuation and line breaks of the original.',
    'Answer with a JSON object only, with these keys:',
    '- "translation": the full translated text.',
    `- "mapping": an array of {"source": string, "target": string} pairs linking each word or short expression of the source text to its equivalent in the translation, in reading order. Copy both sides exactly as they are written in each text. Skip punctuation and words that have no equivalent.`,
  ];
  if (fixMixed) {
    lines.push(
      `- "corrected_source": the source text where every word written in ${target} is replaced by its ${source} equivalent, using the context. Change nothing else. If there is no such word, return the source text unchanged.`
    );
  }
  return lines.join('\n');
}

function parseResult(content, fixMixed) {
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    throw new TranslateError('The translation service returned an invalid response.', 502, 'bad_upstream');
  }
  const translation = typeof data.translation === 'string' ? data.translation : '';
  const mapping = Array.isArray(data.mapping)
    ? data.mapping
        .filter((p) => p && typeof p.source === 'string' && typeof p.target === 'string')
        .map((p) => ({ source: p.source.trim(), target: p.target.trim() }))
        .filter((p) => p.source && p.target)
    : [];
  const result = { translation, mapping };
  if (fixMixed && typeof data.corrected_source === 'string') {
    result.correctedSource = data.corrected_source;
  }
  return result;
}

export async function translate(input, { apiKey, model, baseUrl, reasoningEffort, fetchImpl = fetch } = {}) {
  const params = validate(input);
  if (!apiKey) {
    throw new TranslateError('OPENAI_API_KEY is not set on the server.', 500, 'missing_key');
  }

  const send = (body) =>
    fetchImpl(`${baseUrl || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

  const body = {
    model: model || 'gpt-5.4-mini',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: buildPrompt(params) },
      { role: 'user', content: params.text },
    ],
  };
  // Translation needs no reasoning, and skipping it saves most of the wait.
  const effort = reasoningEffort ?? 'none';
  if (effort) body.reasoning_effort = effort;

  let response = await send(body);
  if (response.status === 400 && body.reasoning_effort) {
    // Some models do not accept this parameter, try again without it.
    const detail = await response.clone().text();
    if (detail.includes('reasoning')) {
      delete body.reasoning_effort;
      response = await send(body);
    }
  }

  if (!response.ok) {
    let message = `Translation service error (${response.status}).`;
    try {
      const detail = await response.json();
      if (detail?.error?.message) message = detail.error.message;
    } catch {
      // keep the generic message
    }
    throw new TranslateError(message, 502, 'upstream_error');
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return parseResult(content, params.fixMixed);
}

export async function handleTranslateRequest(body, env) {
  try {
    const result = await translate(body, {
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL,
      baseUrl: env.OPENAI_BASE_URL,
      reasoningEffort: env.OPENAI_REASONING_EFFORT,
    });
    return { status: 200, body: result };
  } catch (error) {
    if (error instanceof TranslateError) {
      return { status: error.status, body: { error: error.message, code: error.code } };
    }
    console.error(error);
    return { status: 500, body: { error: 'Unexpected server error.', code: 'internal' } };
  }
}
