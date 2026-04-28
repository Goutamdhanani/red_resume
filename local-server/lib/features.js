const { detect } = require('./skills');
const { text } = require('./validation');

const optional = /^(?:preferred|optional|nice to have|bonus|desirable|a plus|good to have)\b/i;
const required = /^(?:required|must have|minimum|essential|requirements|responsibilities|qualifications|what you(?:'ll| will) do)\b/i;

function clean(value) {
  return text(value, 'Job description', 100000)
    .normalize('NFKC').replace(/\r\n?/g, '\n')
    .replace(/^[ \t•*-]+/gm, '').replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n').trim();
}

function extract(value) {
  const description = text(clean(value), 'Job description', 100000);
  const lines = description.split('\n').map(s => s.trim()).filter(Boolean);
  const skills = new Set();
  const preferred = new Set();
  const requirements = [];
  let inPreferredSection = false;
  for (const line of lines) {
    for (const clause of line.split(/;\s*|(?<=[.!?])\s+|,\s+(?=preferred:|optional:|bonus:)/i)) {
      if (!clause) continue;
      const label = clause.replace(/[-‐‑–—]/g, ' ');
      const hits = detect(clause);
      const isOptional = optional.test(label);
      const isRequired = required.test(label);
      if (isRequired || isOptional) inPreferredSection = isOptional && hits.length === 0;
      if (!hits.length) continue;
      const extra = isOptional || (inPreferredSection && !isRequired && !/\b(required|must)\b/i.test(label))
        || /\b(?:is |are )?(?:preferred|optional|a plus|nice to have)\b/i.test(label);
      for (const hit of hits) (extra ? preferred : skills).add(hit);
      if (requirements.length < 20) requirements.push(clause);
    }
  }
  const required_skills = [...skills];
  const optional_skills = [...preferred].filter(s => !skills.has(s));
  const first = lines[0];
  const title = first.match(/^(?:job title|title|role|position)\s*:\s*(.+)$/i)?.[1]
    || (first.length < 100 && /\b(engineer|analyst|developer|designer|manager|specialist|scientist|architect|intern|consultant|lead|writer|administrator)\b/i.test(first) ? first : '');
  const company = lines.find(line => /^company\s*:/i.test(line))?.split(':').slice(1).join(':').trim();
  return {
    job_title: title.slice(0, 120), company: company?.slice(0, 100) || '',
    required_skills, optional_skills, skills: [...required_skills, ...optional_skills], requirements,
  };
}

module.exports = { clean, extract };
