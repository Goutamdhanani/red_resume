import React, { useState } from 'react';
import { Check, ArrowRight, UploadCloud, FileJson2, ShieldCheck } from 'lucide-react';
import { readFile } from '../services/api';

export const labels = { restored: 'Restored', sample: 'Sample', current: 'My files' };
const fields = ['Resume base', 'Skills profile'];

function FileField({ index, file, onFile }) {
  const [drag, setDrag] = useState(false);
  return <label className={'field ' + (drag ? 'drag' : '')}
    onDragOver={e => { e.preventDefault(); setDrag(true); }}
    onDragLeave={() => setDrag(false)}
    onDrop={e => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}>
    <UploadCloud size={22} />
    <span>{fields[index]}<small>{file?.name || 'Choose a JSON file or drop it here'}</small></span>
    <input type="file" accept=".json,application/json" aria-label={fields[index]}
      onChange={e => onFile(e.target.files[0])} />
  </label>;
}

export default function FileUpload({ input, sources, load, run, next }) {
  const [selecting, select] = useState(false);
  const [files, setFiles] = useState([]);
  function send() {
    run(async () => {
      const [base, profile] = await Promise.all(files.map((file, i) => readFile(file, fields[i])));
      await load({ base, profile, names: files.map(file => file.name) });
      select(false);
    });
  }
  return <>
    <h1>Resume files</h1>
    <p className="intro">Combine your work history and skills profile to tailor a resume for a specific job.</p>
    <div className="choices">
      {sources.map(source => <button key={source} aria-pressed={!selecting && source === input.source}
        onClick={() => { select(false); run(() => load({ source })); }}>{labels[source]}</button>)}
      <button aria-pressed={selecting} onClick={() => select(true)}>Upload files</button>
    </div>
    {selecting ? <>
      {fields.map((field, i) => <FileField key={field} index={i} file={files[i]} onFile={file => {
        const nextFiles = [...files];
        nextFiles[i] = file;
        setFiles(nextFiles);
      }} />)}
      <p className="hint">Up to 2 MB each. Loading replaces the current file pair. Saved exports stay available.</p>
      <button className="primary" disabled={!files[0] || !files[1]} onClick={send}>Load files <ArrowRight size={18} /></button>
    </> : <>
      {input.names.map((name, i) => <div className="field" key={i}>
        <FileJson2 size={23} /><span>{fields[i]}<small>{name}</small></span>
        <Check className="check" size={18} />
      </div>)}
      <p className="hint"><ShieldCheck size={17} /> Your files stay on this device.</p>
      <button className="primary" onClick={next}>Add job description <ArrowRight size={18} /></button>
    </>}
  </>;
}
