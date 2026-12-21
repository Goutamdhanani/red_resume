const { context, ensureJob, save, run } = require('./cli');

async function surfaceForATS(value) {
  const { store, source, id } = await context(value);
  await ensureJob(store, id);
  const { resume } = await store.generate(id, source);
  return save(store, id, 'resume_ats', resume);
}

if (require.main === module) run(surfaceForATS);
module.exports = { surfaceForATS };
