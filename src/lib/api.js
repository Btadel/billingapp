export async function requestTranslation(params, signal) {
  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    // handled below
  }

  if (!response.ok) {
    const message =
      data?.code === 'missing_key'
        ? 'No OpenAI API key configured on the server. Add OPENAI_API_KEY to your .env file.'
        : data?.error || `Request failed (${response.status}).`;
    throw new Error(message);
  }
  if (!data) throw new Error('Empty response from the server.');
  return data;
}
