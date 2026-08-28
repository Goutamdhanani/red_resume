const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { workspace, read, write } = require('../local-server/lib/store');
const { jobId, parseJson } = require('../local-server/lib/validation');
const { importPrototype, jobText } = require('../scripts/import');
const { merge } = require('../local-server/lib/resume');

async function setup(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'resume-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return workspace(root);
}

const base = { name: 'Jess', skills: ['React'] };
const profile = { summary: 'Web designer' };
const names = ['one.json', 'two.json'];

test('normalize case for portable job keys', () => {
  assert.equal(jobId('Job_22-A'), 'job_22-a');
});

test('disallow job names outside the workspace', () => {
  for (const id of ['.', '..', 'a/b', 'a\\b', 'C:foo', '/root', 'a b', 'a\nb', '--help']) {
    assert.throws(() => jobId(id), /job ID/);
  }
});

test('reject Windows device aliases regardless of platform', () => {
  for (const id of ['CON', 'AUX', 'prn', 'Nul', 'com1', 'LPT9']) assert.throws(() => jobId(id), /reserved/);
});

test('enforce maximum job name length', () => {
  assert.equal(jobId('a'.repeat(64)).length, 64);
  assert.throws(() => jobId('a'.repeat(65)), /job ID/);
});

test('reject non-string job names', () => {
  for (const id of [false, undefined, 2, ['a'], {}]) assert.throws(() => jobId(id), /job ID/);
});

test('decode a UTF-8 byte order mark from an editor', () => {
  assert.deepEqual(parseJson('\uFEFF{"name":"A"}', 'File'), { name: 'A' });
});

test('identify a malformed file without echoing contents', () => {
  assert.throws(() => parseJson('not json', 'Profile'), { message: 'Profile must be valid JSON.' });
});

test('start a clean workspace with just the bundled sample', async t => {
  const store = await setup(t);
  assert.deepEqual(await store.list(), { jobs: [], sources: ['sample'] });
});

test('require saved files before selecting the current source', async t => {
  const store = await setup(t);
  await assert.rejects(store.loadSource(), { status: 404 });
});

test('restrict the source selector to known pairs', async t => {
  const store = await setup(t);
  await assert.rejects(store.loadSource('archive'), { status: 400 });
});

test('persist the validated pair across restarts', async t => {
  const store = await setup(t);
  const loaded = await store.saveSource(base, profile, names);
  assert.deepEqual(await workspace(store.folder).loadSource(), loaded);
});

test('keep a working pair when a new upload is invalid', async t => {
  const store = await setup(t);
  const loaded = await store.saveSource(base, profile, names);
  await assert.rejects(store.saveSource({}, profile, names));
  assert.equal((await store.loadSource()).id, loaded.id);
});

test('validate both displayed file names', async t => {
  const store = await setup(t);
  await assert.rejects(store.saveSource(base, profile, ['x']), /names/);
});

test('keep recovered inputs separate from uploads', async t => {
  const store = await setup(t);
  await store.saveSource(base, profile, names, true);
  await store.saveSource({ ...base, name: 'New' }, profile, names);
  assert.equal((await store.loadSource('restored')).resume.name, base.name);
  assert.equal((await store.loadSource()).resume.name, 'New');
});

test('prevent overwriting an existing recovery', async t => {
  const store = await setup(t);
  await store.saveSource(base, profile, names, true);
  await assert.rejects(store.saveSource(base, profile, names, true), { code: 'EEXIST' });
});

test('reuse unchanged job text when navigating back', async t => {
  const store = await setup(t);
  const job = await store.createJob('abc', 'Git');
  assert.deepEqual(await store.createJob('ABC', '  Git '), job);
});

test('protect an existing posting from a conflicting save', async t => {
  const store = await setup(t);
  await store.createJob('abc', 'Git');
  await assert.rejects(store.createJob('ABC', 'SQL'), { status: 409 });
  assert.equal((await store.getJob('abc')).jd_text, 'Git');
});

test('publish only one of two simultaneous conflicting jobs', async t => {
  const store = await setup(t);
  const attempts = await Promise.allSettled(['Git', 'Docker'].map(term => store.createJob('same', term)));
  assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(attempts.find(r => r.status === 'rejected').reason.status, 409);
});

test('leave no temporary files after a failed exclusive write', async t => {
  const store = await setup(t);
  const file = path.join(store.folder, 'input.json');
  await write(file, base);
  await assert.rejects(write(file, profile, true));
  assert.deepEqual(await fs.readdir(store.folder), ['input.json']);
  assert.deepEqual(await read(file), base);
});

test('report missing jobs before generating', async t => {
  const store = await setup(t);
  await assert.rejects(store.generate('ghost', 'sample'), { status: 404 });
});

test('detect uploads that changed in another window', async t => {
  const store = await setup(t);
  await store.createJob('test', 'React');
  const old = await store.saveSource(base, profile, names);
  await store.saveSource(base, profile, names);
  await assert.rejects(store.generate('test', 'current', old.id), { status: 409 });
});

test('preview without creating an export', async t => {
  const store = await setup(t);
  await store.createJob('design', 'Figma');
  await store.preview('design', 'sample');
  await assert.rejects(store.result('design'), { status: 404 });
});

test('score the reviewed summary rather than a previous draft', async t => {
  const store = await setup(t);
  await store.createJob('design', 'Figma');
  const saved = await store.generate('design', 'sample', 'sample', 'Figma designer');
  assert.equal(saved.score.overall_score, 100);
  assert.equal(saved.resume.summary, 'Figma designer');
});

test('exclude a removed summary from the next run', async t => {
  const store = await setup(t);
  await store.createJob('design', 'Figma');
  await store.generate('design', 'sample', 'sample', 'Figma');
  const saved = await store.generate('design', 'sample', 'sample', '');
  assert.equal(saved.resume.summary, '');
  assert.equal(saved.score.overall_score, 0);
});

test('bound user edits before writing an export', async t => {
  const store = await setup(t);
  await store.createJob('role', 'React');
  await assert.rejects(store.generate('role', 'sample', 'sample', 'x'.repeat(4001)), /4,000/);
});

test('pin downloads to the requested snapshot after regenerating', async t => {
  const store = await setup(t);
  await store.createJob('role', 'React');
  const first = await store.generate('role', 'sample');
  const last = await store.generate('role', 'sample', 'sample', 'Changed');
  assert.deepEqual(await store.result('role', first.run_id), first);
  assert.deepEqual(await store.result('role'), last);
});

test('reject a resume version associated with another job', async t => {
  const store = await setup(t);
  await store.createJob('a', 'TypeScript');
  await store.createJob('b', 'Rust');
  const saved = await store.generate('a', 'sample');
  await assert.rejects(store.result('b', saved.run_id), { status: 404 });
});

test('validate a supplied run ID before reading data', async t => {
  const store = await setup(t);
  await assert.rejects(store.result('a', '../foo'), { status: 400 });
});

test('keep parallel job scores separate', async t => {
  const store = await setup(t);
  await store.createJob('a', 'React');
  await store.createJob('b', 'Rust');
  await Promise.all(['a', 'b'].map(id => store.generate(id, 'sample')));
  assert.equal((await store.result('a')).score.overall_score, 100);
  assert.equal((await store.result('b')).score.overall_score, 0);
});

test('list the latest export without exposing contact data', async t => {
  const store = await setup(t);
  await store.createJob('a', 'Title: Developer\nReact');
  const run = await store.generate('a', 'sample');
  const [item] = (await store.list()).jobs;
  assert.equal(item.run_id, run.run_id);
  assert.equal(item.title, 'Developer');
  assert.ok(!JSON.stringify(item).includes('john.doe'));
});

test('read a downloaded document without losing printable sections', async t => {
  const store = await setup(t);
  const { resume } = await store.loadSource('sample');
  assert.deepEqual(merge(resume, { summary: '' }).resume, resume);
});

test('convert saved job markup to readable text', () => {
  assert.equal(jobText({ 'jd_source.txt': '<p>React &amp; Git</p>' }), 'React & Git');
});

test('import a private prototype without executing scripts or copying credentials', async t => {
  const store = await setup(t);
  const root = path.join(store.folder, 'prototype');
  await write(path.join(root, 'resumes/base/resume_base.json'), base);
  await write(path.join(root, 'profiles/resume_profile.json'), profile);
  await write(path.join(root, 'resumes/compiled/resume_final.json'), base);
  await write(path.join(root, 'jobs/example/ats_score.json'), { overall_score: 100 });
  await fs.writeFile(path.join(root, 'jobs/example/jd_clean.txt'), 'TypeScript');
  await fs.writeFile(path.join(root, 'jobs/example/.env'), 'IGNORE');
  const counts = await importPrototype(root, store);
  assert.deepEqual(counts, { jobs: 1, exports: 1 });
  const archived = await fs.readdir(path.join(store.folder, 'archive/jobs/example'));
  assert.deepEqual(archived.sort(), ['ats_score.json', 'jd_clean.txt']);
  assert.equal((await store.generate('example', 'restored')).score.overall_score, 0);
  await assert.rejects(importPrototype(root, store), { code: 'EEXIST' });
});
