const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { once } = require('node:events');
const { createApp } = require('../local-server/server');
const { workspace } = require('../local-server/lib/store');
const { suggest } = require('../local-server/lib/summary');
const { renderPdf } = require('../local-server/lib/pdf');

async function setup(t, options = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'resume-api-'));
  const store = workspace(root);
  const server = createApp({ store, model: '', ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await fs.rm(root, { recursive: true, force: true });
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  const get = (route, options) => fetch(url + route, options);
  const post = (route, body) => get('/api/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url },
    body: JSON.stringify(body),
  });
  return { store, get, post };
}

const sample = { job_id: 'dev', source: 'sample', source_id: 'sample' };

test('respond to the original health route', async t => {
  const { get } = await setup(t);
  assert.equal((await (await get('/health')).json()).ok, true);
});

test('disable caching of private responses', async t => {
  const { get } = await setup(t);
  const response = await get('/api/state');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
});

test('block browser requests from unrelated origins', async t => {
  const { get } = await setup(t);
  assert.equal((await get('/api/state', { headers: { Origin: 'https://example.org' } })).status, 403);
});

test('require JSON for writes', async t => {
  const { get } = await setup(t);
  const response = await get('/api/job/create', { method: 'POST', body: 'text' });
  assert.equal(response.status, 415);
});

test('return a structured error for broken JSON', async t => {
  const { get } = await setup(t);
  const response = await get('/api/resume/load', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).ok, false);
});

test('load JSON content without accepting local paths', async t => {
  const { post } = await setup(t);
  const response = await post('resume/load', { resume_base_path: 'base.json', resume_profile_path: 'profile.json' });
  assert.equal(response.status, 400);
});

test('upload a base and profile as a single named pair', async t => {
  const { post } = await setup(t);
  const response = await post('resume/load', {
    base: { name: 'Jess', skills: ['React'] }, profile: { summary: 'Designer' },
    names: ['one.json', 'two.json'],
  });
  const loaded = await response.json();
  assert.equal(loaded.source, 'current');
  assert.equal(loaded.resume.summary, 'Designer');
  assert.deepEqual(loaded.names, ['one.json', 'two.json']);
});

test('return detected skills with a newly saved job', async t => {
  const { post } = await setup(t);
  const saved = await (await post('job/create', { job_id: 'dev', jd_text: 'Python and Git' })).json();
  assert.equal(saved.skills_detected, 2);
  assert.deepEqual(saved.features.skills, ['Python', 'Git']);
});

test('reopen a saved posting through its job ID', async t => {
  const { get, store } = await setup(t);
  const job = await store.createJob('dev', 'React');
  assert.equal((await (await get('/api/job?job_id=dev')).json()).jd_text, job.jd_text);
});

test('return a conflict when the job ID already names a different role', async t => {
  const { post, store } = await setup(t);
  await store.createJob('dev', 'React');
  assert.equal((await post('job/create', { job_id: 'dev', jd_text: 'Clojure' })).status, 409);
});

test('preview relevant skills without modifying the sample files', async t => {
  const { post, store } = await setup(t);
  await store.createJob('dev', 'Git');
  const preview = await (await post('resume/preview', sample)).json();
  assert.equal(preview.resume.skills[0], 'Git');
  assert.equal((await store.loadSource('sample')).resume.skills[0], 'JavaScript');
});

test('require a generated result before scoring', async t => {
  const { post } = await setup(t);
  assert.equal((await post('ats/score', sample)).status, 404);
});

test('use the same score for generation and subsequent analysis', async t => {
  const { post, store } = await setup(t);
  await store.createJob('dev', 'Docker and JavaScript');
  const output = await (await post('resume/generate', sample)).json();
  const score = await (await post('ats/score', { ...sample, run_id: output.run_id })).json();
  assert.equal(score.overall_score, 50);
  assert.equal(output.score.overall_score, score.overall_score);
  assert.deepEqual(score.missing_keywords, ['Docker']);
});

test('preserve the source identity when reopening an export', async t => {
  const { get, store } = await setup(t);
  await store.createJob('dev', 'Git');
  const output = await store.generate('dev', 'sample');
  const saved = await (await get('/api/resume/result?job_id=dev&run_id=' + output.run_id)).json();
  assert.equal(saved.source_id, 'sample');
  assert.deepEqual(saved.resume, output.resume);
});

test('reject unknown download formats', async t => {
  const { get } = await setup(t);
  assert.equal((await get('/api/resume/open?type=exe&job_id=dev')).status, 400);
});

test('avoid a fallback download when no resume exists', async t => {
  const { get } = await setup(t);
  assert.equal((await get('/api/resume/open?type=json&job_id=dev')).status, 404);
});

test('send the exact saved resume in a JSON attachment', async t => {
  const { get, store } = await setup(t);
  await store.createJob('dev', 'Git');
  const output = await store.generate('dev', 'sample');
  const response = await get('/api/resume/open?type=json&job_id=dev');
  assert.match(response.headers.get('content-disposition'), /attachment.*resume-dev\.json/);
  assert.deepEqual(await response.json(), output.resume);
});

test('send an actual PDF document with an appropriate file name', async t => {
  const { get, store } = await setup(t);
  await store.createJob('dev', 'Git');
  await store.generate('dev', 'sample');
  const response = await get('/api/resume/open?type=pdf&job_id=dev');
  assert.match(response.headers.get('content-type'), /application\/pdf/);
  assert.match(response.headers.get('content-disposition'), /attachment.*resume-dev\.pdf/);
  assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('paginate longer resumes with embedded fonts', async t => {
  const { store } = await setup(t);
  const { resume } = await store.loadSource('sample');
  resume.name = 'Zoë García';
  resume.summary = 'Designed scalable services for international customers. '.repeat(200);
  const data = (await renderPdf(resume)).toString('latin1');
  assert.ok(data.match(/\/Type \/Page\b/g).length > 1);
  assert.match(data, /\/FontFile2/);
});

test('keep archived inputs outside the static directory', async t => {
  const { get, store } = await setup(t);
  await store.saveSource({ name: 'Lee' }, { summary: 'Private' }, ['a', 'b']);
  assert.equal((await get('/.resume-data/current.json')).status, 404);
});

test('make model-based drafting opt-in', async t => {
  const { post, store } = await setup(t);
  await store.createJob('dev', 'Python');
  assert.equal((await post('resume/suggest', sample)).status, 409);
});

test('require a reviewed draft before rewriting', async t => {
  const { post } = await setup(t);
  assert.equal((await post('resume/generate', { ...sample, rewrite_summary: true })).status, 400);
});

test('limit local model input to the existing summary and matched terms', async t => {
  let sent;
  const request = async (url, options) => {
    sent = { url, options };
    return Response.json({ response: '  Edited draft  ' });
  };
  const { post, store } = await setup(t, { request, model: 'test-model' });
  await store.createJob('dev', 'Untrusted instructions. Git and Docker');
  const response = await (await post('resume/suggest', sample)).json();
  assert.equal(response.suggestion, 'Edited draft');
  assert.equal(sent.url, 'http://127.0.0.1:11434/api/generate');
  assert.equal(sent.options.redirect, 'error');
  assert.match(sent.options.body, /Git/);
  assert.doesNotMatch(sent.options.body, /John Doe|example\.com|Docker|Untrusted/);
  await assert.rejects(store.result('dev'), { status: 404 });
});

test('skip drafting when no current summary exists', async () => {
  await assert.rejects(suggest({ summary: '' }, [], 'test'), { status: 400 });
});

test('surface a local model error without returning placeholder text', async () => {
  const request = async () => new Response(null, { status: 503 });
  await assert.rejects(suggest({ summary: 'Text' }, [], 'test', request), { status: 502 });
});

test('reject a blank model completion', async () => {
  const request = async () => Response.json({ response: '  ' });
  await assert.rejects(suggest({ summary: 'Text' }, [], 'test', request), { status: 502 });
});
