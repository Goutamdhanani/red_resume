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

function items(source, field) {
  if (source == null || source.visible === false) return [];
  const data = source.items ?? source;
  check(Array.isArray(data) && data.every(v => typeof v === 'string' || record(v)),
    field + ' needs a list of entries.');
  return data.filter(v => v.visible !== false);
}

function link(value) {
  return plain(value?.href ?? value);
}
