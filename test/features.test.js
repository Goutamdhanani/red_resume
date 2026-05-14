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

test('normalize Windows lines, tabs and list markers', () => {
  assert.equal(clean('  Role\r\n •  SQL\tand   Git\r\n* Python'), 'Role\nSQL and Git\nPython');
});

test('collapse empty lines without joining words', () => {
  assert.equal(clean('API\n\n\n\nSQL'), 'API\n\nSQL');
});

test('read an explicit position and company', () => {
  const job = extract('Position: Sales lead\nCompany: North & Co\nSalesforce');
  assert.equal(job.job_title, 'Sales lead');
  assert.equal(job.company, 'North & Co');
});

test('recognize a short title without its label', () => {
  assert.equal(extract('Senior analyst\nSQL experience').job_title, 'Senior analyst');
});

test('avoid inventing employer or job title', () => {
  const job = extract('We use modern tools');
  assert.equal(job.job_title, '');
  assert.equal(job.company, '');
});

test('carry a preferred heading across bullet points', () => {
  const job = extract('Preferred skills:\n- Docker\n- K8s\nRequired:\nTypeScript');
  assert.deepEqual(job.optional_skills, ['Docker', 'Kubernetes']);
  assert.deepEqual(job.required_skills, ['TypeScript']);
});

test('recognize a trailing preference in the same sentence', () => {
  const job = extract('React required. Docker is a plus.');
  assert.deepEqual(job.required_skills, ['React']);
  assert.deepEqual(job.optional_skills, ['Docker']);
});

test('separate inline qualifications at semicolons', () => {
  const job = extract('Must-have: SQL; Nice-to-have: Python');
  assert.deepEqual(job.optional_skills, ['Python']);
  assert.deepEqual(job.required_skills, ['SQL']);
});

test('rank a skill marked both required and preferred as required', () => {
  const job = extract('Optional: k8s\nRequired: Kubernetes');
  assert.deepEqual(job.optional_skills, []);
  assert.deepEqual(job.required_skills, ['Kubernetes']);
});

test('count repeated terms only once', () => {
  assert.deepEqual(extract('JS, javascript, JavaScript, js').skills, ['JavaScript']);
});

test('keep core skills before preferences', () => {
  assert.deepEqual(extract('Bonus: PostgreSQL\nRequired: Java').skills, ['Java', 'PostgreSQL']);
});

test('bound the number of example clauses', () => {
  assert.equal(extract('Java\n'.repeat(100)).requirements.length, 20);
});

test('return no skills for an unknown trade', () => {
  assert.deepEqual(extract('Pottery and wheel throwing').skills, []);
});

test('distinguish JavaScript from Java', () => {
  assert.deepEqual(detect('JavaScript'), ['JavaScript']);
  assert.deepEqual(detect('Java, JS'), ['Java', 'JavaScript']);
});

test('avoid substring matches within database names', () => {
  assert.deepEqual(detect('PostgreSQL, MySQL, NoSQL'), ['PostgreSQL', 'MySQL', 'NoSQL']);
});

test('respect Unicode word boundaries', () => {
  assert.deepEqual(detect('ñJava QuerySQL javascripted'), []);
});

test('normalize nonbreaking hyphens and full-width characters', () => {
  assert.equal(normalize(' ＣＩ‑ＣＤ  '), 'ci cd');
  assert.deepEqual(detect('ＦａｓｔＡＰＩ'), ['FastAPI']);
});

test('preserve plus and sharp signs in language names', () => {
  assert.deepEqual(detect('C++, C# and F#'), ['C++', 'C#', 'F#']);
});

test('distinguish native mobile and web React', () => {
  assert.deepEqual(detect('React Native, react.js'), ['React Native', 'React']);
});

test('preserve dot-prefixed runtimes', () => {
  assert.deepEqual(detect('ASP.NET and .NET.'), ['ASP.NET', '.NET']);
});

test('avoid inferring Go from common prose', () => {
  assert.deepEqual(detect('Go to market and go further'), []);
  assert.deepEqual(detect('Go developer'), ['Golang']);
});

test('handle different CI pipeline spellings', () => {
  assert.deepEqual(detect('CI-CD, CICD, CI/CD and CI CD'), ['CI/CD']);
});

test('prefer the full platform name over a partial provider', () => {
  assert.deepEqual(detect('Azure DevOps, GitHub Actions'), ['Azure DevOps', 'GitHub Actions']);
});

test('match plural REST endpoints as separate concepts', () => {
  assert.deepEqual(detect('RESTful APIs'), ['REST', 'API']);
});

test('keep independent scans free of previous matches', () => {
  for (let i = 0; i < 3; i++) assert.deepEqual(detect('ReactJS'), ['React']);
});

test('canonicalize underscore-separated profile keys', () => {
  assert.equal(skillName('github_actions'), 'GitHub Actions');
  assert.equal(skillName('infrastructure_as_code'), 'Infrastructure as Code');
});

test('preserve unrecognized profile names', () => {
  assert.equal(skillName('Custom_widget'), 'Custom widget');
});
