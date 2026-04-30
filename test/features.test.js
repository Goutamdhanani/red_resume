const test = require('node:test');
const assert = require('node:assert/strict');
const { clean, extract } = require('../local-server/lib/features');
const { detect, skillName, normalize } = require('../local-server/lib/skills');

test('reject a missing posting', () => {
  assert.throws(() => extract(), /required/);
  assert.throws(() => extract('    '), /required/);
});

test('ignore lists with only bullet markers', () => {
  assert.throws(() => extract('•  \n *  \n -'), /required/);
});

test('limit posting size before extraction', () => {
  assert.throws(() => extract('a'.repeat(100001)), /exceeds/);
});
