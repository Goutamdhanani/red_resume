const test = require('node:test');
const assert = require('node:assert/strict');
const { clean, extract } = require('../local-server/lib/features');
const { detect, skillName, normalize } = require('../local-server/lib/skills');

test('reject a missing posting', () => {
  assert.throws(() => extract(), /required/);
  assert.throws(() => extract('    '), /required/);
});
