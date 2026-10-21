async function request(path, body) {
  let response;
  try {
    response = await fetch('/api/' + path, body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : {});
  } catch {
    throw new Error('Cannot reach the local server. Start the app and try again.');
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.ok) throw new Error(result?.error || 'The local server did not respond. Try again.');
  return result;
}

export async function readFile(file, label) {
  if (file.size > 2 * 1024 * 1024) throw new Error(label + ' must be under 2 MB.');
  try {
    return JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(label + ' needs valid JSON. Check the selected file.');
  }
}

export const api = {
  state: () => request('state'),
  load: data => request('resume/load', data),
  job: id => request('job?' + new URLSearchParams({ job_id: id })),
  create: (job_id, jd_text) => request('job/create', { job_id, jd_text }),
  preview: data => request('resume/preview', data),
  suggest: data => request('resume/suggest', data),
  generate: data => request('resume/generate', data),
  result: (job_id, run_id) => request('resume/result?' + new URLSearchParams({ job_id, run_id })),
  download: ({ job_id, run_id }, type) => '/api/resume/open?' + new URLSearchParams({ job_id, run_id, type }),
};
