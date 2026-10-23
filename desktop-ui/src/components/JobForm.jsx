import React from 'react';
import { ArrowRight } from 'lucide-react';

const example = 'Title: Full-stack developer\nCompany: Cedar Studio\n\nBuild responsive web apps with React and TypeScript. Design REST APIs using Node.js and PostgreSQL.\n\nRequired skills: JavaScript, Git, SQL and testing.\nPreferred: Docker, AWS and CI/CD.';

export default function JobForm({ job, change, next }) {
  return <form onSubmit={e => { e.preventDefault(); next(); }}>
    <h1>Job description</h1>
    <p className="intro">Paste a posting to find the skills this role calls for.</p>
    <label htmlFor="job">Job ID</label>
    <input required id="job" type="text" maxLength="64" autoComplete="off" placeholder="e.g. cedar-developer"
      value={job.job_id} onChange={e => change({ ...job, job_id: e.target.value })} />
    <div className="row">
      <label htmlFor="description">Job posting</label>
      {!job.jd_text && <button type="button" className="text" onClick={() => change({
        job_id: job.job_id || 'cedar-developer', jd_text: example,
      })}>Use example</button>}
    </div>
    <textarea id="description" required maxLength="100000" value={job.jd_text} rows="10"
      placeholder="Include the responsibilities, requirements and preferred qualifications."
      onChange={e => change({ ...job, jd_text: e.target.value })} />
    <p className="hint">Use a new ID when you change a saved posting.</p>
    <button className="primary">Save and review <ArrowRight size={18} /></button>
  </form>;
}
