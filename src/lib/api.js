async function errorFrom(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // not JSON
  }
  const message =
    data?.code === 'missing_key'
      ? 'No OpenAI API key configured on the server. Add OPENAI_API_KEY to your .env file.'
      : data?.error || `Request failed (${response.status}).`;
  return new Error(message);
}

function post(body, signal) {
  return fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

// Streams the translation; onText receives the full text received so far.
export async function streamTranslation(params, signal, onText) {
  const response = await post({ ...params, mode: 'translate' }, signal);
  if (!response.ok) throw await errorFrom(response);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  text += decoder.decode();
  return text.trim();
}

export async function alignTexts(params, signal) {
  const response = await post({ ...params, mode: 'align' }, signal);
  if (!response.ok) throw await errorFrom(response);
  return (await response.json()).mapping;
}

export async function fixMixedWords(params, signal) {
  const response = await post({ ...params, mode: 'fix' }, signal);
  if (!response.ok) throw await errorFrom(response);
  return (await response.json()).corrected;
}
