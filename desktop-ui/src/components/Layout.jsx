import React, { useRef } from 'react';
import { Check, Clock3, X, FileDown, ChevronRight } from 'lucide-react';

const steps = ['Resume', 'Job description', 'Tailor', 'ATS match', 'Download'];

export default function Layout({ step, go, jobs, open, busy, children }) {
  const dialog = useRef(null);
  function select(job, saved) {
    dialog.current.close();
    open(job, saved);
  }
  return <>
    <header className="top"><div className="wrap">
      <div className="brand"><img width="36" height="36" src="/paper.svg" alt="" />Red Resume</div>
      <span className="local">Local workspace</span>
      <button className="subtle" disabled={busy} onClick={() => dialog.current.showModal()}>
        <Clock3 size={17} /> Saved jobs <span className="count">{jobs.length}</span>
      </button>
    </div></header>
    <main className="wrap" aria-busy={busy}>
      <nav aria-label="Resume progress">
        {steps.map((label, index) => <React.Fragment key={label}>
          {index > 0 && <span className={step >= index ? 'line done' : 'line'} />}
          <button aria-label={label} disabled={busy || index >= step} className={index < step ? 'done' : ''}
            aria-current={step === index ? 'step' : undefined} onClick={() => go(index)}>
            <span>{index < step ? <Check size={15} /> : index + 1}</span>
            <b>{label}</b>
          </button>
        </React.Fragment>)}
      </nav>
      <div className="workspace">{children}</div>
    </main>
    <dialog ref={dialog} aria-labelledby="saved">
      <div className="row"><h2 id="saved">Saved jobs</h2>
        <button aria-label="Close" className="icon" onClick={() => dialog.current.close()}><X /></button>
      </div>
      <p className="hint">Open a job with your selected resume or revisit its last export.</p>
      {!jobs.length && <p>Jobs you save in step two will appear here.</p>}
      {jobs.map(job => <div className="saved" key={job.job_id}>
        <button className="job-link" onClick={() => select(job, false)}>
          <span>{job.title || job.job_id}
            <small>{[job.company, job.title && job.job_id, new Date(job.updated).toLocaleDateString()].filter(Boolean).join(' · ')}</small>
          </span>
          <ChevronRight size={18} />
        </button>
        {job.run_id && <button className="subtle" onClick={() => select(job, true)}><FileDown size={16} /> Last export</button>}
      </div>)}
    </dialog>
  </>;
}
