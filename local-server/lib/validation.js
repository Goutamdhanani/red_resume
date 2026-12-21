class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function check(condition, message, status) {
  if (!condition) throw new InputError(message, status);
}

function record(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function text(value, label, max) {
  check(typeof value === 'string' && value.trim(), label + ' is required.');
  check(value.length <= max, label + ' exceeds ' + max + ' characters.');
  return value.trim();
}

// Lowercase keys also keep Windows and Linux workspaces interchangeable.
function jobId(value) {
  check(typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value)
    && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(value),
    'Use a job ID of 1–64 letters, digits, underscores or hyphens, starting with a letter or digit. Avoid reserved device names.');
  return value.toLowerCase();
}

function parseJson(raw, label) {
  try {
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new InputError(label + ' must be valid JSON.');
  }
}

module.exports = { InputError, check, jobId, parseJson, record, text };
