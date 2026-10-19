const { jobId } = require('../local-server/lib/validation');
const { workspace } = require('../local-server/lib/store');
const { save, run } = require('./cli');

async function calculateScore(value) {
  const store = workspace();
  const id = jobId(value);
  const { score, run_id, generated_at } = await store.result(id);
  return save(store, id, 'ats_score', { job_id: id, run_id, generated_at, ...score });
}

if (require.main === module) run(calculateScore);
module.exports = { calculateScore };
