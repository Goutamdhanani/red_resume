const test = require('node:test');
const assert = require('node:assert/strict');
const { merge, plain, weightedSkills, groupSkills } = require('../local-server/lib/resume');
const { prioritize, score } = require('../local-server/lib/match');
const { extract } = require('../local-server/lib/features');

const base = { name: 'Ali', skills: ['React', 'Node.js', 'Git'] };
const profile = { summary: 'Built web services.' };

test('compile the bundled example pair', () => {
  const { resume } = merge(require('../resumes/resume_base.json'), require('../resumes/resume_profile.json'));
  assert.equal(resume.name, 'John Doe');
  assert.ok(resume.sections.find(s => s.title === 'Education'));
  assert.ok(resume.sections.find(s => s.title === 'Projects'));
});

test('reject a non-object base', () => {
  for (const value of [false, null, [], '']) assert.throws(() => merge(value, profile), /object/);
});

test('require a usable candidate name', () => {
  assert.throws(() => merge({ name: ' ' }, profile), /name/);
  assert.throws(() => merge({}, profile), /name/);
});

test('reject empty or unrelated profiles', () => {
  assert.throws(() => merge(base, {}), /profile/);
  assert.throws(() => merge(base, { random: true }), /profile/);
});

test('reject unexpected summary data', () => {
  assert.throws(() => merge(base, { summary: {} }), /summary/);
});

test('prevent mixing candidates with different identities', () => {
  assert.throws(() => merge(base, { ...profile, identity: { name: 'Other' } }), /different names/);
});

test('allow a case difference in the same identity', () => {
  assert.equal(merge(base, { ...profile, identity: { name: ' ALI ' } }).resume.name, base.name);
});

test('discard private inventory metadata', () => {
  const { resume } = merge(base, { ...profile, meta: { private: 'secret' }, job_targeting: ['secret'] });
  assert.doesNotMatch(JSON.stringify(resume), /secret/);
});

test('prefer profile summary while keeping base identity', () => {
  const { resume } = merge({ ...base, summary: 'Old' }, { ...profile, name: 'Other' });
  assert.equal(resume.name, base.name);
  assert.equal(resume.summary, profile.summary);
});

test('fall back to the base summary when the profile is blank', () => {
  assert.equal(merge({ ...base, summary: 'Base' }, { summary: ' ' }).resume.summary, 'Base');
});

test('normalize HTML entities and list boundaries', () => {
  const text = plain('<p>R&amp;D</p><ul><li>One</li><li>Two</li></ul>');
  assert.match(text, /R&D/);
  assert.match(text, /One\n.*Two/);
});

test('omit embedded scripts and image labels', () => {
  assert.equal(plain('<script>Python</script><img alt="Rust" />Java'), 'Java');
});

test('combine split service groups from the prototype', () => {
  assert.deepEqual(groupSkills({ keywords: ['Cloud: AWS (EC2', 'S3', 'IAM)', 'Git'] }), ['AWS (EC2, S3, IAM)', 'Git']);
});

test('accept named groups with no keyword list', () => {
  assert.deepEqual(groupSkills({ name: 'Django' }), ['Django']);
});

test('deduplicate skill names ignoring case and whitespace', () => {
  const { resume } = merge({ name: 'Lee', skills: ['Git', ' git ', 'GIT'] }, profile);
  assert.deepEqual(resume.skills, ['Git']);
});

test('read profile skill lists', () => {
  assert.deepEqual(weightedSkills(['Rust', 'Python']), [['Rust', 1], ['Python', 1]]);
});

test('accept profile weights in metadata records', () => {
  assert.deepEqual(weightedSkills({ python: { weight: 0.75 } }), [['Python', 0.75]]);
});

test('extract nested cloud services and provider weights', () => {
  const skills = { cloud: { aws: { overall: 0.9, services: { ec2: 0.8, s3: 0.7 } } } };
  assert.deepEqual(weightedSkills(skills), [['AWS', 0.9], ['EC2', 0.8], ['S3', 0.7]]);
});

test('omit zero or negative skill weights', () => {
  assert.deepEqual(weightedSkills({ Git: 0, Docker: -1 }), []);
});

test('bound recursive skill inventories', () => {
  const nested = Array.from({ length: 10 }).reduce(acc => ({ nested: acc }), { Java: 1 });
  assert.throws(() => weightedSkills(nested), /weights/);
});

test('report invalid skill weights', () => {
  assert.throws(() => weightedSkills({ git: 'maybe' }), /weight/);
});

test('convert visible nested profiles into contact links', () => {
  const { resume } = merge({ basics: { name: 'Lee' }, sections: {
    profiles: { items: [{ url: { href: 'example.com/lee' } }, { username: 'private', visible: false }] },
  } }, profile);
  assert.deepEqual(resume.contacts, ['example.com/lee']);
});

test('omit hidden nested content and inventory skills', () => {
  const hidden = { visible: false, items: ['secret'] };
  const { resume, weights } = merge({ basics: { name: 'Lee' }, sections: {
    summary: hidden, projects: hidden, skills: hidden, experience: { items: ['Analyst'] },
  } }, { ...profile, skills: ['Python'] });
  assert.deepEqual(weights, []);
  assert.equal(resume.summary, '');
  assert.doesNotMatch(JSON.stringify(resume), /secret/);
});

test('avoid publishing the entire private project dictionary', () => {
  const { resume } = merge(base, { projects: { internal: { stack: ['Rust'] } } });
  assert.deepEqual(resume.sections, []);
});

test('merge career entries without duplicate achievements', () => {
  const { resume } = merge({ ...base, achievements: ['Shipped'] }, { achievements: ['Shipped', 'Led a team'] });
  assert.equal(resume.sections[0].entries.length, 2);
});

test('convert institution, degree and graduation year', () => {
  const { resume } = merge(base, { education: [{ school: 'College', degree: 'BA', year: 2018 }] });
  const [row] = resume.sections[0].entries;
  assert.equal(row.date, '2018');
  assert.match(row.title, /BA.*College/);
});

test('support grouped certification inventories', () => {
  const { resume } = merge(base, { certifications: { professional: ['One'], technical: ['Two'] } });
  assert.deepEqual(resume.sections[0].entries.map(e => e.title), ['One', 'Two']);
});

test('preserve custom editor sections', () => {
  const { resume } = merge({ ...base, sections: { custom: { id: { name: 'Teaching', items: ['Tutor'] } } } }, profile);
  assert.equal(resume.sections[0].title, 'Teaching');
});

test('keep project highlights and technologies visible', () => {
  const { resume } = merge(base, { projects: [{ name: 'Project', highlights: ['Shipped'], tech: ['Rust'] }] });
  assert.match(resume.sections[0].entries[0].detail, /Shipped\nRust/);
});

test('validate list entries before formatting', () => {
  assert.throws(() => merge({ ...base, experience: [null] }, profile), /Experience/);
  assert.throws(() => merge(base, { projects: [{ tech: [false] }] }), /Technologies/);
});

test('never add a requirement without supporting input', () => {
  const output = prioritize(merge(base, profile), extract('Rust, Git, AWS'));
  assert.deepEqual(output.skills, ['Git', 'React', 'Node.js']);
});

test('promote relevant skills from the weighted profile only', () => {
  const inputs = merge(base, { skills: { rust: 0.6, Docker: 0.7 } });
  const output = prioritize(inputs, extract('Rust and AWS'));
  assert.deepEqual(output.skills, ['Rust', ...base.skills]);
});

test('order equally relevant skills by profile weight', () => {
  const inputs = merge(base, { skills: { git: 0.9, react: 0.5 } });
  assert.deepEqual(prioritize(inputs, extract('React, Git')).skills, ['Git', 'React', 'Node.js']);
});

test('put required terms above preferred terms regardless of weight', () => {
  const inputs = merge(base, { skills: { git: 1, react: 0.1 } });
  assert.deepEqual(prioritize(inputs, extract('Required: React\nPreferred: Git')).skills, ['React', 'Git', 'Node.js']);
});

test('avoid duplicating a skill already present under an alias', () => {
  const inputs = merge(base, { skills: ['ReactJS'] });
  assert.deepEqual(prioritize(inputs, extract('React')).skills, base.skills);
});

test('leave inputs unchanged across job previews', () => {
  const inputs = merge(base, profile);
  const original = structuredClone(inputs);
  prioritize(inputs, extract('Git'));
  assert.deepEqual(inputs, original);
});

test('calculate coverage without inflating repeated evidence', () => {
  const result = score(merge(base, { summary: 'React React' }).resume, extract('React, Git and Docker'));
  assert.equal(result.overall_score, 67);
  assert.deepEqual(result.missing_keywords, ['Docker']);
  assert.deepEqual(result.evidence.React, ['Summary', 'Skills']);
});

test('show distinct percentages for core and preferred skills', () => {
  const result = score(merge(base, profile).resume, extract('Git\nOptional: SQL, NodeJS'));
  assert.equal(result.required_score, 100);
  assert.equal(result.optional_score, 50);
});

test('distinguish no recognized terms from a zero score', () => {
  const { resume } = merge(base, profile);
  assert.equal(score(resume, extract('Pottery')).overall_score, null);
  assert.equal(score(resume, extract('Swift')).overall_score, 0);
});

test('exclude contact URLs and names from scoring', () => {
  const { resume } = merge({ ...base, name: 'Ruby', github: 'github.com/python' }, profile);
  assert.deepEqual(score(resume, extract('Ruby and Python and GitHub')).matched_keywords, []);
});

test('find evidence in work descriptions and project stacks', () => {
  const { resume } = merge({ ...base, experience: [{ description: 'Built APIs' }] },
    { projects: [{ name: 'Example', tech: ['Azure'] }] });
  const result = score(resume, extract('APIs and Azure'));
  assert.deepEqual(result.evidence, { API: ['Experience'], Azure: ['Projects'] });
});
