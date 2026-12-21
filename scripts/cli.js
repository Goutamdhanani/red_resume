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

async function save(store, id, name, data) {
  const file = path.join(store.folder, 'compiled', jobId(id), name + '.json');
  await write(file, data);
  return file;
}

function run(action) {
  action(process.argv[2]).then(file => console.log('Saved', file)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { context, ensureJob, save, run };
