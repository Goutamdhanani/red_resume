const { workspace } = require('../local-server/lib/store');
const { jobId } = require('../local-server/lib/validation');
const { ensureJob, save, run } = require('./cli');

async function extractFeatures(value) {
  const id = jobId(value);
  const store = workspace();
  const job = await ensureJob(store, id);
  return save(store, id, 'jd_features', job.features);
}

if (require.main === module) run(extractFeatures);
module.exports = { extractFeatures };
