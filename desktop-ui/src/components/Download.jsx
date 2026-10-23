import React from 'react';
import { Download, FileJson2, Plus } from 'lucide-react';
import { api } from '../services/api';

export default function DownloadPanel({ result, restart }) {
  return <>
    <h1>Download resume</h1>
    <p className="intro">Your resume for {result.job_id} is saved locally. Saved jobs keeps the latest export for each job.</p>
    <a download className="primary" href={api.download(result, 'pdf')}><Download size={18} /> Download PDF</a>
    <a download className="secondary" href={api.download(result, 'json')}><FileJson2 size={18} /> Download JSON</a>
    <button className="text" onClick={restart}><Plus size={17} /> Tailor for another job</button>
  </>;
}
