# Red Resume

Red Resume is a desktop-first React app with a local Node.js server. It turns a résumé and a profile into a job-specific résumé, shows which requested skills appear in the final document, and exports PDF and JSON.

This is a reconstruction of the surviving February project. See [the reconstruction record](RECONSTRUCTION.md) for the origin of the code and commit dates.

## Run locally

Use Node.js 22.14 or newer and npm. From the repository root, run these commands once to install dependencies and build the interface.

```sh
npm run setup
npm run build
npm start
```

Open [Red Resume](http://127.0.0.1:3333). Stop it with Ctrl+C. To run again after installation, use `npm start`. Rebuild after changing the interface.

For development, `npm run dev` starts both processes on Windows, macOS and Linux. Open the Vite URL printed in the terminal. Vite uses port 5173 or the next available port. Set `PORT` to change the API port. For separate terminals, use `npm run server` and `npm run ui` with the same `PORT`.

## Compile a résumé

1. Choose **Restored** if a previous workspace was imported, **Sample** to try the included [base](resumes/resume_base.json) and [profile](resumes/resume_profile.json), or **Upload files** to load your own JSON pair. Check the preview.
2. Choose **Add job description**. Enter an ID and paste the posting, or select **Use example**. Reuse an ID for the same posting. Give an edited posting a new ID.
3. Review the core and preferred skills. Edit the summary and verify the preview before selecting **Generate resume**.
4. Inspect the match and expand **Where skills appear**. Add a missing skill only if you have evidence for it.
5. Download the searchable PDF or structured JSON. **Saved jobs** lists past descriptions and the most recent export for each. Selecting a job uses the currently selected files. **Last export** opens its saved snapshot.

## Input files

The base supplies a name, contact details, skills, experience and education. The profile supplies a summary, achievements, certifications, projects or skills. Both must be JSON objects. The browser limits uploads to 2 MB per file. Use the example files as templates and replace their contents with your own facts.

The importer also reads editor exports with `basics` and `sections`, grouped skill keywords and nested profile weights such as `{"skills":{"cloud":{"azure":0.7}}}`. Hidden sections and hidden entries are omitted. The profile's project dictionary is private inventory. Select publishable projects in the base. Exported JSON contains printable fields and can be used as a new base. It omits editor styling, images and private metadata.

## How matching works

The local [vocabulary](local-server/lib/skills.js) groups common terms and alternative spellings. The extractor treats recognizable skills as core unless marked preferred or optional. Required mentions take priority. The compiler moves relevant skills forward and can include matching skills with positive weights from your profile. Requirements alone never add a skill to the résumé.

The percentage is the rounded fraction of distinct detected terms that appear in visible résumé text. Each term counts once. With no recognized skills, the percentage is unavailable. Matching is a heuristic. It can misinterpret context, miss unlisted terms or classify a preference incorrectly. It cannot predict an employer's decision.

## Private files and recovery

The server listens on the local loopback interface. Use it on a trusted computer. By default, `.resume-data/` contains ordinary, unencrypted files excluded from Git. Set `RESUME_DATA_DIR` to choose another private directory outside the web root. Back up this directory separately from the source code.

| Path inside the data directory | Contents |
| --- | --- |
| `restored.json` | Imported base and profile |
| `current.json` | Most recently uploaded pair |
| `archive/` | Original prototype inputs, saved job files and compiled résumés |
| `jobs/` | Cleaned descriptions and extracted features |
| `runs/` | Résumé and match snapshots indexed by run ID |
| `latest/` | Most recent run ID for each job |
| `compiled/` | Per-job command-line output |

To import an old prototype **once** into a fresh data folder, use `npm run import -- "path/to/prototype"`. It expects `resumes/base/resume_base.json` and `profiles/resume_profile.json`. It also copies recognized files in `resumes/compiled/` and `jobs/<id>/`. It leaves the originals untouched and refuses to replace an existing archive. The archived score files are historical records. Regenerating uses the new scoring logic.

## Optional local summary drafts

Manual editing works without AI. To enable drafting, run Ollama locally with an installed text model. Set `RESUME_MODEL` to its model name before starting the server. Choose **Draft with local AI** to send the current source summary and matched terms to the local model on port 11434. Check every line. **Restore original** undoes an unwanted draft. Contact fields, the full profile and the posting are excluded from the request. Any information typed in the summary itself is included.

## Local API

The UI calls these routes under `/api`. The server also supports the unprefixed routes. POST bodies use JSON. Downloads require a job ID. Include the run ID to request a specific snapshot.

| Method and path | Request or result |
| --- | --- |
| GET `/health` | Local server status |
| GET `/state` | Available source keys, jobs and model setting |
| POST `/resume/load` | Send `base`, `profile` and optional `names`, or choose `source` from `current`, `restored`, `sample` |
| POST `/job/create` | Send `job_id` and `jd_text` |
| GET `/job?job_id=...` | Saved posting and features |
| POST `/resume/preview` | Send `job_id`, `source` and `source_id` from loading |
| POST `/resume/suggest` | Same fields as preview, returns a draft |
| POST `/resume/generate` | Same fields plus an optional reviewed `summary` |
| POST `/ats/score` | Send `job_id` and optional `run_id` |
| GET `/resume/result?job_id=...&run_id=...` | Saved résumé and score |
| GET `/resume/open?job_id=...&run_id=...&type=pdf` | Download `pdf` or `json` |

## Command line

Use a job saved in the app, or put a posting in `jobs/<id>/jd_raw.txt` and use a lowercase ID. The scripts select uploaded files first and imported files second. To use the bundled example, explicitly set `RESUME_SOURCE=sample`. For example, after saving the example job in the UI, run these commands in PowerShell.

```powershell
$env:RESUME_SOURCE = "sample"
node scripts/jd_features.js cedar-developer
node scripts/resume_merge.js cedar-developer
node scripts/ats_surface.js cedar-developer
node scripts/ats_score.js cedar-developer
```

The surface step also creates a saved result. With a local model configured, `node scripts/summary_rewrite.js cedar-developer` saves a separate suggestion for review.

## Verification

Run `npm test` for extraction, matching, file handling, API and PDF tests. Tests create temporary synthetic workspaces. Run `npm run build` to verify the production bundle. A browser smoke test can use the sample pair and the example posting. Confirm that Docker appears under missing skills and stays out of the exported résumé.
