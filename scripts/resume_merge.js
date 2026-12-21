const { context, save, run } = require('./cli');

async function mergeResume(value) {
  const { store, source, id } = await context(value);
  const { resume } = await store.loadSource(source);
  return save(store, id, 'resume_merged', resume);
}

if (require.main === module) run(mergeResume);
module.exports = { mergeResume };
