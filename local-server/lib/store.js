const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { jobId, check, parseJson } = require('./validation');
const { clean, extract } = require('./features');
const { merge } = require('./resume');
const { prioritize, score } = require('./match');

const project = path.resolve(__dirname, '../..');
const defaultData = path.join(project, '.resume-data');

async function read(file) {
  try {
    return parseJson(await fs.readFile(file, 'utf8'), path.basename(file));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// Readers only see complete snapshots, even if a save is interrupted.
async function write(file, data, exclusive = false) {
  await fs.mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), { flag: 'wx', mode: 0o600 });
    if (exclusive) await fs.link(temporary, file);
    else await fs.rename(temporary, file);
  } finally {
    await fs.unlink(temporary).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
}

function workspace(root = process.env.RESUME_DATA_DIR || defaultData) {
  const folder = path.resolve(root);
  const jobs = path.join(folder, 'jobs');
  const jobFile = id => path.join(jobs, jobId(id) + '.json');
  const sourceFile = key => path.join(folder, key + '.json');

  async function loadSource(key = 'current') {
    check(['current', 'sample', 'restored'].includes(key), 'Choose a saved source or the example files.');
    if (key === 'sample') {
      const base = await read(path.join(project, 'resumes/resume_base.json'));
      const profile = await read(path.join(project, 'resumes/resume_profile.json'));
      return { id: 'sample', names: ['resume_base.json', 'resume_profile.json'], ...merge(base, profile) };
    }
    const input = await read(sourceFile(key));
    check(input, 'Load both resume files first.', 404);
    return { id: input.id, names: input.names, ...merge(input.base, input.profile) };
  }

  async function saveSource(base, profile, names, restored = false) {
    const merged = merge(base, profile);
    check(Array.isArray(names) && names.length === 2 && names.every(n => typeof n === 'string' && n.length <= 255),
      'Two valid file names are required.');
    const key = restored ? 'restored' : 'current';
    const id = restored ? 'restored' : randomUUID();
    await write(sourceFile(key), { id, names, base, profile }, restored);
    return { id, names, ...merged };
  }

  async function getJob(value) {
    const job = await read(jobFile(value));
    check(job, 'Job not found. Save a job description first.', 404);
    return job;
  }

  async function createJob(value, raw) {
    const id = jobId(value);
    const jd_text = clean(raw);
    const job = { job_id: id, jd_text, features: extract(jd_text), created: new Date().toISOString() };
    try {
      await write(jobFile(id), job, true);
      return job;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const previous = await getJob(id);
      check(previous.jd_text === jd_text, 'That job ID already exists. Choose a different ID to keep both versions.', 409);
      return previous;
    }
  }

  async function list() {
    await fs.mkdir(jobs, { recursive: true });
    const rows = [];
    for (const name of await fs.readdir(jobs)) {
      if (!/^[a-z0-9_-]+\.json$/.test(name)) continue;
      const { job_id, features, created } = await getJob(name.slice(0, -5));
      const last = await read(path.join(folder, 'latest', job_id + '.json'));
      rows.push({ job_id, title: features.job_title, company: features.company,
        run_id: last?.id, updated: last?.at ?? created });
    }
    rows.sort((a, b) => b.updated.localeCompare(a.updated));
    const sources = [];
    for (const key of ['current', 'restored']) {
      if (await read(sourceFile(key))) sources.push(key);
    }
    return { jobs: rows, sources: [...sources, 'sample'] };
  }

  async function preview(value, source = 'current', sourceId) {
    const job = await getJob(value);
    const loaded = await loadSource(source);
    check(!sourceId || sourceId === loaded.id, 'Your input files changed. Reload them to continue.', 409);
    return { job, source_id: loaded.id, resume: prioritize(loaded, job.features) };
  }

  async function generate(value, source, sourceId, summary) {
    const { job, resume, source_id } = await preview(value, source, sourceId);
    if (summary !== undefined && summary !== resume.summary) {
      check(typeof summary === 'string' && summary.length <= 4000, 'Use up to 4,000 characters for your summary.');
      resume.summary = summary.trim();
    }
    const run_id = randomUUID();
    const at = new Date().toISOString();
    const result = { run_id, job_id: job.job_id, source_id, generated_at: at, resume, score: score(resume, job.features) };
    await write(path.join(folder, 'runs', run_id + '.json'), result, true);
    await write(path.join(folder, 'latest', job.job_id + '.json'), { id: run_id, at });
    return result;
  }

  async function result(value, run) {
    const id = jobId(value);
    const key = run ?? (await read(path.join(folder, 'latest', id + '.json')))?.id;
    check(key, 'Generate a resume for this job first.', 404);
    check(typeof key === 'string' && /^[a-f0-9-]{36}$/.test(key), 'Invalid resume version.');
    const saved = await read(path.join(folder, 'runs', key + '.json'));
    check(saved?.job_id === id, 'No matching resume version for this job.', 404);
    return saved;
  }

  return { folder, loadSource, saveSource, createJob, getJob, list, preview, generate, result };
}

module.exports = { workspace, read, write };
