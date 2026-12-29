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

export async function translateText(params, signal) {
  const response = await post({ ...params, mode: 'translate' }, signal);
  if (!response.ok) throw await errorFrom(response);
  return (await response.json()).translation;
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
