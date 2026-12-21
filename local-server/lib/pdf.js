const PDFDocument = require('pdfkit');

const regular = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const bold = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');

function renderPdf(resume) {
  const pdf = new PDFDocument({ size: 'A4', margin: 44, info: { Title: resume.name + ' — Resume' } });
  const data = [];
  const output = new Promise((resolve, reject) => {
    pdf.on('data', chunk => data.push(chunk));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(data)));
  });
  pdf.registerFont('body', regular).registerFont('bold', bold);
  const ink = '#182536', muted = '#465971', accent = '#16548b';
  const width = pdf.page.width - 88;
  function room(height) {
    if (pdf.y + height > pdf.page.height - 44) pdf.addPage();
  }
  function line(value, size = 9.4, weight = 'body', color = ink) {
    if (value) pdf.font(weight).fontSize(size).fillColor(color).text(value, 44, pdf.y, { width, lineGap: 1.7 });
  }
  function heading(value) {
    room(61);
    pdf.y += 11;
    line(value, 11.5, 'bold', accent);
    pdf.moveTo(44, pdf.y + 2).lineTo(44 + width, pdf.y + 2).lineWidth(0.55).stroke('#9ebbd6');
    pdf.y += 8;
  }
  line(resume.name, 22, 'bold');
  line(resume.headline, 11, 'body', accent);
  pdf.y += 4;
  line(resume.contacts.join('  |  '), 8.6, 'body', muted);
  if (resume.summary) {
    heading('Summary');
    line(resume.summary);
  }
  if (resume.skills.length) {
    heading('Skills');
    line(resume.skills.join('  ·  '));
  }
  for (const section of resume.sections) {
    heading(section.title);
    for (const [index, row] of section.entries.entries()) {
      room(row.detail ? 39 : 18);
      if (index) pdf.y += 4;
      line([row.title, row.date].filter(Boolean).join('   |   '), 9.6, row.detail ? 'bold' : 'body');
      line(row.detail);
    }
  }
  pdf.end();
  return output;
}

module.exports = { renderPdf };
