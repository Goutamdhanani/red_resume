import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

export function Tags({ words, tone = '', evidence }) {
  return <div className={'tags ' + tone}>{words.map(word =>
    <span key={word} title={evidence?.[word]?.join(', ')}>{word}</span>)}</div>;
}

export default function ResumeGenerator({ draft, summary, edit, model, suggest, generate }) {
  const { features } = draft.job;
  return <>
    <h1>Tailor your resume</h1>
    <p className="intro">{features.job_title || draft.job.job_id} · Matching skills from your files appear first.</p>
    {features.skills.length ? <>
      {features.required_skills.length > 0 && <><h2>Core skills</h2><Tags words={features.required_skills} /></>}
      {features.optional_skills.length > 0 && <><h2>Preferred skills</h2><Tags words={features.optional_skills} /></>}
    </> : <p className="hint">No skills recognized. You can still edit your summary and export a resume.</p>}
    <div className="row">
      <label htmlFor="summary">Professional summary</label>
      {summary !== draft.resume.summary && <button className="text" onClick={() => edit(draft.resume.summary)}>Restore original</button>}
    </div>
    <textarea id="summary" value={summary} rows="6" maxLength={Math.max(4000, draft.resume.summary.length)}
      placeholder="Write a short summary based on your experience." onChange={e => edit(e.target.value)} />
    {model && draft.resume.summary && <button className="text" onClick={suggest}>
      <Sparkles size={16} /> Draft with local AI
    </button>}
    <p className="hint">Check each claim before generating. Only include skills you can demonstrate.</p>
    <button className="primary" onClick={generate}>Generate resume <ArrowRight size={18} /></button>
  </>;
}
