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
