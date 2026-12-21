const { detect, normalize, skillName } = require('./skills');

function prioritize(merged, features) {
  const { resume, weights } = merged;
  const wanted = new Set(features.skills);
  const required = new Set(features.required_skills);
  const known = new Set(resume.skills.flatMap(s => [skillName(s), ...detect(s)]));
  const preferred = new Map(weights.map(([name, weight]) => [normalize(skillName(name)), weight]));
  const skills = [...resume.skills];
  for (const [name] of weights) {
    const canonical = skillName(name);
    if (wanted.has(canonical) && !known.has(canonical)) {
      skills.push(canonical);
      known.add(canonical);
    }
  }
  const ranked = skills.map(label => {
    const names = detect(label);
    const rank = names.some(n => required.has(n)) ? 2 : names.some(n => wanted.has(n)) ? 1 : 0;
    const weight = preferred.get(normalize(skillName(label))) || 0;
    return { label, rank, weight };
  });
  ranked.sort((a, b) => b.rank - a.rank || b.weight - a.weight);
  return { ...resume, skills: ranked.map(item => item.label) };
}

// Use the same visible fields the PDF renderer and preview consume. Contact
// URLs, private profile fields, file names and job IDs are never evidence.
function evidence(resume) {
  const sources = new Map();
  function add(section, content) {
    for (const name of detect(content)) {
      if (!sources.has(name)) sources.set(name, new Set());
      sources.get(name).add(section);
    }
  }
  add('Headline', resume.headline);
  add('Summary', resume.summary);
  for (const skill of resume.skills) add('Skills', skill);
  for (const { title, entries } of resume.sections) {
    for (const row of entries) add(title, row.title + '\n' + row.detail.replace(/https?:\/\/\S+/gi, ''));
  }
  return sources;
}

function score(resume, features) {
  const sources = evidence(resume);
  const matched_keywords = features.skills.filter(s => sources.has(s));
  const missing_keywords = features.skills.filter(s => !sources.has(s));
  const coverage = terms => terms.length
    ? Math.round(100 * terms.filter(s => sources.has(s)).length / terms.length) : null;
  return {
    overall_score: coverage(features.skills),
    required_score: coverage(features.required_skills),
    optional_score: coverage(features.optional_skills),
    matched_keywords, missing_keywords,
    evidence: Object.fromEntries(matched_keywords.map(s => [s, [...sources.get(s)]])),
  };
}

module.exports = { prioritize, score };
