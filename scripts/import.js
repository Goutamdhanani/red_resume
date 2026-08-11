// Import the February prototype once. No network, credentials or executable files.
const path = require('node:path');
const fs = require('node:fs/promises');
const { workspace, read } = require('../local-server/lib/store');
const { check, jobId } = require('../local-server/lib/validation');
const { merge, plain } = require('../local-server/lib/resume');

function jobText(saved) {
  const raw = saved['jd_source.txt'] || saved['jd_raw.txt'] || saved['jd_clean.txt'] || '';
  // The prototype also saved entire career pages, including navigation and CSS.
  const body = raw.match(/What role you will play in our team[\s\S]+?(?=Stay connected with us)/i)
    || raw.match(/Your Role\s+Design,[\s\S]+?(?=what you.ll love about working here)/i);
  const title = raw.match(/^(.{1,80}) Job Details \|/i)?.[1]
    || raw.match(/Apply now\s+.?\s*(.{1,80}?)\s+\.buttontext/i)?.[1];
  if (!body) return plain(raw);
  return (title ? 'Title: ' + title + '\n' : '') + body[0].replace(/\uFFFD/g, "'")
    .replace(/(What you will do|About you|Preferred Qualifications)/gi, '\n$1\n');
}
