// Import the February prototype once. No network, credentials or executable files.
const path = require('node:path');
const fs = require('node:fs/promises');
const { workspace, read } = require('../local-server/lib/store');
const { check, jobId } = require('../local-server/lib/validation');
const { merge, plain } = require('../local-server/lib/resume');

function jobText(saved) {
  const raw = saved['jd_source.txt'] || saved['jd_raw.txt'] || saved['jd_clean.txt'] || '';
  // The prototype also saved entire career pages, including navigation and CSS.
  const body = raw.match(/What role you will play in our team[\s\S]+?(?=Stay connected with us)/i)
    || raw.match(/Your Role\s+Design,[\s\S]+?(?=what you.ll love about working here)/i);
  const title = raw.match(/^(.{1,80}) Job Details \|/i)?.[1]
    || raw.match(/Apply now\s+.?\s*(.{1,80}?)\s+\.buttontext/i)?.[1];
  if (!body) return plain(raw);
  return (title ? 'Title: ' + title + '\n' : '') + body[0].replace(/\uFFFD/g, "'")
    .replace(/(What you will do|About you|Preferred Qualifications)/gi, '\n$1\n');
}

async function importPrototype(directory, store = workspace()) {
  check(directory, 'Usage: npm run import -- <prototype-folder>');
  const root = path.resolve(directory);
  const archive = path.join(store.folder, 'archive');
  const basePath = path.join(root, 'resumes/base/resume_base.json');
  const profilePath = path.join(root, 'profiles/resume_profile.json');
  const base = await read(basePath);
  const profile = await read(profilePath);
  merge(base, profile);
  await fs.mkdir(store.folder, { recursive: true });
  await fs.mkdir(archive);
  async function keep(file) {
    const dest = path.join(archive, path.relative(root, file));
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(file, dest, fs.constants.COPYFILE_EXCL);
  }
  await keep(basePath);
  await keep(profilePath);
  await store.saveSource(base, profile, [path.basename(basePath), path.basename(profilePath)], true);
  async function files(dir) {
    try {
      return await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }
  const compiled = path.join(root, 'resumes/compiled');
  let exports = 0;
  for (const file of await files(compiled)) {
    if (file.isFile() && /^resume_[\w-]+\.(json|pdf)$/.test(file.name)) {
      await keep(path.join(compiled, file.name));
      exports++;
    }
  }
  let jobs = 0;
  for (const dir of await files(path.join(root, 'jobs'))) {
    if (!dir.isDirectory()) continue;
    const id = jobId(dir.name);
    const folder = path.join(root, 'jobs', dir.name);
    const saved = {};
    for (const file of await files(folder)) {
      if (!file.isFile() || !/^(jd_(source|clean|raw)\.txt|jd_raw\.html|jd_features\.json|ats_score\.json)$/.test(file.name)) continue;
      const location = path.join(folder, file.name);
      await keep(location);
      if (file.name.endsWith('.txt')) saved[file.name] = await fs.readFile(location, 'utf8');
    }
    const description = jobText(saved);
    if (description?.trim()) {
      await store.createJob(id, description);
      jobs++;
    }
  }
  return { jobs, exports };
}

if (require.main === module) {
  importPrototype(process.argv[2]).then(counts => console.log('Imported private workspace', counts))
    .catch(error => {
      console.error(error.code === 'EEXIST' ? 'Archive already exists. Use a new RESUME_DATA_DIR to import again.' : error.message);
      process.exitCode = 1;
    });
}

module.exports = { importPrototype, jobText };
