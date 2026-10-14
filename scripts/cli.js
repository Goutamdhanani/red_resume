const fs = require('node:fs/promises');
const path = require('node:path');
const { workspace, write } = require('../local-server/lib/store');
const { jobId, check } = require('../local-server/lib/validation');

async function context(value) {
  const id = jobId(value);
  const store = workspace();
  const state = await store.list();
  const source = process.env.RESUME_SOURCE || state.sources[0];
  check(source !== 'sample' || process.env.RESUME_SOURCE === 'sample',
    'Load your files first, or set RESUME_SOURCE=sample for the example.');
  return { id, store, source };
}

async function ensureJob(store, id) {
  if ((await store.list()).jobs.some(row => row.job_id === id)) return store.getJob(id);
  const raw = path.join(__dirname, '../jobs', id, 'jd_raw.txt');
  const description = await fs.readFile(raw, 'utf8').catch(error => {
    if (error.code === 'ENOENT') throw new Error('Create the job in the app or add jobs/' + id + '/jd_raw.txt first.');
    throw error;
  });
  return store.createJob(id, description);
}
