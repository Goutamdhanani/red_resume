const { compile } = require('html-to-text');
const { check, record, text } = require('./validation');
const { normalize, skillName } = require('./skills');

const fromHtml = compile({
  wordwrap: false, preserveNewlines: true,
  selectors: [
    { selector: 'a', options: { ignoreHref: true } },
    { selector: 'img', format: 'skip' },
    { selector: 'ul', options: { itemPrefix: '• ' } },
  ],
});

function plain(value) {
  if (typeof value === 'number') return String(value);
  if (typeof value !== 'string') return '';
  const clean = /<\/?[a-z][^>]*>|&\w+;|&#\d+;/i.test(value) ? fromHtml(value) : value;
  return clean.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function unique(values) {
  const seen = new Set();
  return values.filter(value => {
    const key = normalize(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function strings(values, field) {
  if (values == null) return [];
  check(Array.isArray(values) && values.every(v => typeof v === 'string'), field + ' must be a list of strings.');
  return values.map(plain).filter(Boolean);
}
