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
