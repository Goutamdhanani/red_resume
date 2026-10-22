import React, { useState } from 'react';
import { FileText, Minus, Plus } from 'lucide-react';

export default function Preview({ resume, label }) {
  const [zoom, setZoom] = useState(100);
  if (!resume) return null;
  return <aside aria-label="Resume preview">
    <div className="tools">
      <FileText size={17} /> Preview <span className="badge">{label}</span>
      <div className="zoom">
        <button className="icon" aria-label="Zoom out" disabled={zoom <= 70} onClick={() => setZoom(zoom - 10)}><Minus size={16} /></button>
        <button className="icon" aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
        <button className="icon" aria-label="Zoom in" disabled={zoom >= 160} onClick={() => setZoom(zoom + 10)}><Plus size={16} /></button>
      </div>
    </div>
    <div className="canvas" tabIndex={0} key={label}>
      <article className="paper" style={{ fontSize: zoom * 0.125 }}>
        <h2>{resume.name}</h2>
        {resume.headline && <strong>{resume.headline}</strong>}
        <div className="contacts">{resume.contacts.join('   |   ')}</div>
        {resume.summary && <><h3>Summary</h3><p>{resume.summary}</p></>}
        {resume.skills.length > 0 && <><h3>Skills</h3><p>{resume.skills.join('  ·  ')}</p></>}
        {resume.sections.map(({ title, entries }, i) => <section key={i}>
          <h3>{title}</h3>
          {entries.map(({ title, date, detail }, j) => <div key={j} className="entry">
            <div className="row"><span className={detail ? 'bold' : ''}>{title}</span><time>{date}</time></div>
            {detail && <p>{detail}</p>}
          </div>)}
        </section>)}
      </article>
    </div>
  </aside>;
}
