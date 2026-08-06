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
