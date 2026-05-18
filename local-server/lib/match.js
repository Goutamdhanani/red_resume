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
