const { context, ensureJob, save, run } = require('./cli');
const { suggest } = require('../local-server/lib/summary');
const { score } = require('../local-server/lib/match');

async function rewriteSummary(value) {
  const { store, source, id } = await context(value);
  const job = await ensureJob(store, id);
  const { resume } = await store.preview(id, source);
  const matched = score(resume, job.features).matched_keywords;
  const summary = await suggest(resume, matched, process.env.RESUME_MODEL);
  return save(store, id, 'summary_draft', { original: resume.summary, suggestion: summary });
}

if (require.main === module) run(rewriteSummary);
module.exports = { rewriteSummary };
