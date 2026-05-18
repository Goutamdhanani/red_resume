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

const sectionTitles = {
  experience: 'Experience', projects: 'Projects', achievements: 'Achievements',
  education: 'Education', certifications: 'Certifications', awards: 'Awards',
  volunteer: 'Volunteering', publications: 'Publications', languages: 'Languages',
  interests: 'Interests', references: 'References',
};

function entry(item) {
  if (typeof item === 'string') return { title: plain(item), date: '', detail: '' };
  const title = unique([
    item.position, item.title, item.name, item.degree, item.studyType, item.area,
    item.company, item.school, item.institution, item.organization, item.awarder,
    item.issuer, item.publisher, item.location,
  ].map(plain)).join(' · ');
  const detail = unique([
    plain(item.description), plain(item.summary), plain(item.detail), ...strings(item.highlights, 'Highlights'),
    ...strings(item.bullets, 'Bullets'), plain(item.score), plain(item.fluency),
    ...[item.tech, item.keywords].map(list => strings(list, 'Technologies').join(', ')),
    link(item.url),
  ]).join('\n');
  const date = plain(item.duration || item.date || item.year)
    || [item.startDate, item.endDate].map(plain).filter(Boolean).join(' – ');
  return { title, date, detail };
}

function sectionsFor(base, profile) {
  const sections = [];
  function add(title, data) {
    const used = new Set();
    const entries = data.map(entry).filter(e => {
      const key = JSON.stringify(e);
      if ((!e.title && !e.detail) || used.has(key)) return false;
      used.add(key);
      return true;
    });
    if (entries.length) sections.push({ title, entries });
  }
  // Downloaded JSON has printable sections instead of the editor's dictionary.
  if (Array.isArray(base.sections)) {
    for (const group of base.sections) {
      check(record(group) && typeof group.title === 'string', 'Invalid exported section.');
      if (group.visible !== false) add(plain(group.title), items(group.entries, group.title));
    }
  }
  for (const [key, title] of Object.entries(sectionTitles)) {
    const source = base.sections?.[key] ?? base[key];
    if (source?.visible === false) continue;
    let extra = profile[key];
    // The weighted profile is a private inventory. Only selected projects
    // from the base are for publication, not the entire project dictionary.
    if (record(extra) && key === 'projects') extra = [];
    if (record(extra) && key === 'certifications') {
      extra = source ? [] : Object.values(extra).flat();
    }
    add(title, [...items(source, title), ...items(extra, title)]);
  }
  for (const section of Object.values(base.sections?.custom || {})) {
    add(plain(section.name) || 'Other', items(section, 'Custom section'));
  }
  return sections;
}

function merge(base, profile) {
  check(record(base), 'Resume base must be a JSON object.');
  check(record(profile) && ['summary', 'skills', 'projects', 'certifications', 'achievements', 'experience', 'education']
    .some(key => Object.hasOwn(profile, key)), 'Select a profile with a summary, skills or career details.');
  const basics = base.basics ?? base;
  const name = text(plain(basics.name), 'Candidate name', 150);
  if (profile.identity?.name) {
    check(normalize(plain(profile.identity.name)) === normalize(name),
      'The profile and resume base have different names. Check your files.');
  }
  const summarySource = base.sections?.summary ?? base.summary;
  check(profile.summary == null || typeof profile.summary === 'string', 'Profile summary must be text.');
  const summary = summarySource?.visible === false ? '' :
    plain(profile.summary) || plain(summarySource?.content ?? summarySource);
  const links = items(base.sections?.profiles, 'Profiles').map(p => link(p.url) || plain(p.username));
  const contacts = unique([plain(basics.email), plain(basics.phone), plain(basics.location),
    link(basics.url), link(basics.website), link(basics.linkedin), link(basics.github), ...links,
    ...strings(basics.contacts, 'Contacts')]);
  const skillSource = base.sections?.skills ?? base.skills;
  const skills = unique(items(skillSource, 'Skills').flatMap(groupSkills));
  const weights = skillSource?.visible === false ? [] : weightedSkills(profile.skills);
  const sections = sectionsFor(base, profile);
  check(skills.length || weights.length || summary || sections.length,
    'Add a summary, skills or career details before compiling.');
  return {
    resume: { name, headline: plain(basics.headline), contacts, summary, skills, sections },
    weights,
  };
}

module.exports = { merge, plain, weightedSkills, groupSkills };
