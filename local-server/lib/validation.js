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
