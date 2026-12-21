import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import Layout from './components/Layout';
import FileUpload, { labels } from './components/FileUpload';
import JobForm from './components/JobForm';
import ResumeGenerator from './components/ResumeGenerator';
import ATSScore from './components/ATSScore';
import DownloadPanel from './components/Download';
import Preview from './components/Preview';
import { api } from './services/api';

const blank = { job_id: '', jd_text: '' };

export default function App() {
  const [state, setState] = useState({ jobs: [], sources: [] });
  const [step, setStep] = useState(0);
  const [input, setInput] = useState(null);
  const [job, setJob] = useState(blank);
  const [draft, setDraft] = useState(null);
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);
  const started = useRef(false);

  function go(index) {
    setError('');
    setStep(index);
    panel.current?.focus();
  }

  async function run(action) {
    setError('');
    setBusy(true);
    try { await action(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function load(data) {
    const next = await api.load(data);
    setInput(next);
    setResult(null);
    setDraft(null);
    setState(await api.state());
  }

  function start() {
    run(async () => {
      const workspace = await api.state();
      await load({ source: workspace.sources[0] });
    });
  }
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, []);

  const params = { source: input?.source, source_id: input?.source_id, job_id: job.job_id };

  async function open(row, saved = false) {
    const next = await api.preview({ ...params, job_id: row.job_id });
    const output = saved ? await api.result(row.job_id, row.run_id) : null;
    setJob({ job_id: next.job.job_id, jd_text: next.job.jd_text });
    setDraft(next);
    setSummary(output && output.source_id === next.source_id ? output.resume.summary : next.resume.summary);
    setResult(output);
    go(saved ? 4 : 2);
  }

  function saveJob() {
    run(async () => {
      const row = await api.create(job.job_id.trim(), job.jd_text);
      setState(await api.state());
      await open(row);
    });
  }

  function generate() {
    run(async () => {
      const output = await api.generate({ ...params, summary });
      setResult(output);
      go(3);
      setState(await api.state());
    });
  }

  const visible = step >= 3 ? result.resume : step === 2 ? { ...draft.resume, summary } : input?.resume;
  const label = step >= 3 ? job.job_id : step === 2 ? 'Draft' : labels[input?.source];

  return <Layout step={step} go={go} jobs={state.jobs} busy={busy}
    open={(row, saved) => run(() => open(row, saved))}>
    <div className="panel" ref={panel} tabIndex={-1}>
      <fieldset disabled={busy}>
        {step > 0 && <button className="back" onClick={() => go(step - 1)}><ArrowLeft size={16} /> Back</button>}
        {input && step === 0 && <FileUpload {...{ input, load, run }} sources={state.sources} next={() => go(1)} />}
        {step === 1 && <JobForm job={job} change={setJob} next={saveJob} />}
        {step === 2 && <ResumeGenerator {...{ draft, summary, generate }} edit={setSummary} model={state.model}
          suggest={() => run(async () => setSummary((await api.suggest(params)).suggestion))} />}
        {step === 3 && <ATSScore score={result.score} next={() => go(4)} />}
        {step === 4 && <DownloadPanel result={result} restart={() => { setJob(blank); go(1); }} />}
      </fieldset>
      {busy && <p role="status">Working locally…</p>}
      {error && <div role="alert"><AlertCircle size={18} />{error}</div>}
      {!input && error && <button className="secondary" onClick={start}>Retry</button>}
    </div>
    <Preview resume={visible} label={label} />
  </Layout>;
}
