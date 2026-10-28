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
