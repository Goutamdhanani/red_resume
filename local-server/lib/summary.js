const { check, InputError } = require('./validation');

// Keep network destinations fixed. Never send contact details, private
// profile information or the untrusted posting to a model.
async function suggest(resume, skills, model, request = fetch) {
  check(model, 'Set RESUME_MODEL to an installed local model to enable suggestions.', 409);
  check(resume.summary, 'Add a summary before requesting a suggestion.');
  const prompt = [
    'Edit this professional summary for clarity in under 80 words. Return only the revised summary.',
    'Use only facts in the summary. Do not add experience, qualifications, dates or figures.',
    'If relevant, emphasize these existing skills: ' + skills.join(', '),
    'Original summary: ' + resume.summary.slice(0, 4000),
  ].join('\n');
  try {
    const response = await request('http://127.0.0.1:11434/api/generate', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.2, num_predict: 240 } }),
    });
    if (!response.ok) throw new Error();
    const value = (await response.json()).response;
    if (typeof value !== 'string' || !value.trim() || value.length > 4000) throw new Error();
    return value.trim();
  } catch {
    throw new InputError('No suggestion received. Check Ollama and your local model, or keep your original summary.', 502);
  }
}

module.exports = { suggest };
