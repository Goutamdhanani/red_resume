import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Tags } from './ResumeGenerator';

export default function ATSScore({ score, next }) {
  const { overall_score, matched_keywords: matched, missing_keywords: missing } = score;
  return <>
    <h1>ATS match</h1>
    {overall_score === null ? <p className="intro">No recognized skills in this posting. A percentage isn’t available.</p> : <>
      <div className="metric">
        <strong>{overall_score}%</strong>
        <span>{matched.length} of {matched.length + missing.length} skills found</span>
      </div>
      <progress value={overall_score} max={100} aria-label="Skill coverage" />
      <p className="hint">{[
        score.required_score !== null && 'Core ' + score.required_score + '%',
        score.optional_score !== null && 'Preferred ' + score.optional_score + '%',
      ].filter(Boolean).join(' · ')}</p>
      {matched.length > 0 && <>
        <h2>Matched</h2><Tags words={matched} evidence={score.evidence} tone="positive" />
        <details><summary>Where skills appear</summary>
          {matched.map(word => <p className="evidence" key={word}>{word} — {score.evidence[word].join(', ')}</p>)}
        </details>
      </>}
      {missing.length > 0 && <><h2>Not found</h2><Tags words={missing} tone="missing" /></>}
      <p className="hint">This estimate measures keyword coverage. Hiring systems may use different criteria.</p>
    </>}
    <button className="primary" onClick={next}>Continue to download <ArrowRight size={18} /></button>
  </>;
}
