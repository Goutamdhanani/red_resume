const express = require('express');
const path = require('node:path');
const { InputError, check } = require('./lib/validation');
const { workspace } = require('./lib/store');
const { suggest } = require('./lib/summary');
const { score } = require('./lib/match');
const { renderPdf } = require('./lib/pdf');

function createApp({ store = workspace(), model = process.env.RESUME_MODEL, request } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin', 'X-Frame-Options': 'DENY' });
    const host = req.get('host');
    const origin = req.get('origin');
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host) ||
      (origin && origin !== 'http://' + host) || req.get('sec-fetch-site') === 'cross-site') {
      return res.status(403).json({ ok: false, error: 'Use the local Resume Compiler address.' });
    }
    if (req.method === 'POST' && !req.is('application/json')) {
      return res.status(415).json({ ok: false, error: 'Send JSON data.' });
    }
    next();
  });
  app.use(express.json({ limit: '5mb' }));
  const api = express.Router();
  const route = action => (req, res, next) => Promise.resolve()
    .then(() => action(req.method === 'GET' ? req.query : req.body, res))
    .then(data => {
      if (!res.headersSent) res.json({ ok: true, ...data });
    }).catch(next);

  api.get('/health', route(() => ({ message: 'Server is running' })));
  api.get('/state', route(async () => ({ ...await store.list(), model: model || null })));
  api.post('/resume/load', route(async ({ source, base, profile, names }) => {
    const loaded = source ? await store.loadSource(source)
      : await store.saveSource(base, profile, names || ['resume_base.json', 'resume_profile.json']);
    return { source: source || 'current', source_id: loaded.id, names: loaded.names, resume: loaded.resume };
  }));
  api.post('/job/create', route(async ({ job_id, jd_text }) => {
    const job = await store.createJob(job_id, jd_text);
    return { ...job, skills_detected: job.features.skills.length };
  }));
  api.get('/job', route(({ job_id }) => store.getJob(job_id)));
  api.post('/resume/preview', route(({ job_id, source, source_id }) => store.preview(job_id, source, source_id)));
  api.post('/resume/suggest', route(async ({ job_id, source, source_id }) => {
    const { resume, job } = await store.preview(job_id, source, source_id);
    const matched = score(resume, job.features).matched_keywords;
    return { suggestion: await suggest(resume, matched, model, request) };
  }));
  api.post('/resume/generate', route(({ job_id, source, source_id, summary, rewrite_summary }) => {
    check(!rewrite_summary, 'Request a suggestion first and review it before generating.');
    return store.generate(job_id, source, source_id, summary);
  }));
  api.get('/resume/result', route(({ job_id, run_id }) => store.result(job_id, run_id)));
  api.post('/ats/score', route(async ({ job_id, run_id }) => {
    const result = await store.result(job_id, run_id);
    return { job_id: result.job_id, run_id: result.run_id, ...result.score };
  }));
  api.get('/resume/open', route(async ({ job_id, run_id, type }, res) => {
    check(['pdf', 'json'].includes(type), 'Choose PDF or JSON.');
    const result = await store.result(job_id, run_id);
    const file = type === 'pdf' ? await renderPdf(result.resume) : JSON.stringify(result.resume, null, 2);
    res.attachment('resume-' + result.job_id + '.' + type).send(file);
  }));

  app.use('/api', api);
  app.use(api);
  app.use(express.static(path.join(__dirname, '../desktop-ui/dist')));
  app.use((req, res) => res.status(404).json({ ok: false, error: 'Page not found. Run npm run build to serve the UI.' }));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof InputError) return res.status(error.status).json({ ok: false, error: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'Invalid JSON.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'Files too large. Use up to 2 MB per file.' });
    console.error('Request failed', error.code || error.name);
    res.status(500).json({ ok: false, error: 'Could not process this request. Check your local data folder and file format.' });
  });
  return app;
}

function start(port = Number(process.env.PORT || 3333)) {
  const server = createApp().listen(port, '127.0.0.1', () => {
    console.log('Resume Compiler at http://127.0.0.1:' + server.address().port);
  });
  return server;
}

if (require.main === module) start();
module.exports = { createApp, start };
