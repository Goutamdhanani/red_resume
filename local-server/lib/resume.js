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

// The old editor sometimes separated an AWS service list at commas and
// left the first skill prefixed with the category label.
function groupSkills(group) {
  if (typeof group === 'string') return [plain(group)];
  const words = strings(group.keywords, 'Skill keywords');
  if (!words.length) return [plain(group.name)];
  words[0] = words[0].replace(/^[^:]{0,50}:\s*/, '');
  const result = [];
  for (const word of words) {
    const last = result.at(-1);
    if (last && last.lastIndexOf('(') > last.lastIndexOf(')')) {
      result[result.length - 1] += ', ' + word;
    } else result.push(word);
  }
  return result;
}

function weightedSkills(source, depth = 0) {
  if (source == null) return [];
  if (Array.isArray(source)) return strings(source, 'Profile skills').map(name => [name, 1]);
  check(depth < 8 && record(source), 'Profile skills need names with numeric weights or a list of names.');
  const result = [];
  for (const [key, item] of Object.entries(source)) {
    const weight = record(item) ? item.weight ?? item.overall : item;
    if (typeof weight === 'number' && Number.isFinite(weight)) {
      if (weight > 0) result.push([skillName(key), weight]);
      if (item.services) result.push(...weightedSkills(item.services, depth + 1));
    } else if (record(item) || Array.isArray(item)) {
      result.push(...weightedSkills(item, depth + 1));
    } else check(false, 'Invalid skill weight for ' + key + '.');
  }
  return result;
}
