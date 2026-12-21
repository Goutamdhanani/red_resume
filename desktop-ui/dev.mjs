import { createServer } from 'vite';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import server from '../local-server/server.js';

const backend = server.start();
try {
  await once(backend, 'listening');
  const ui = await createServer({ root: fileURLToPath(new URL('.', import.meta.url)) });
  await ui.listen();
  ui.printUrls();
  const close = async () => {
    backend.close();
    await ui.close();
  };
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
} catch (error) {
  backend.close();
  throw error;
}
