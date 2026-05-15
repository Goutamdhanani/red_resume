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
