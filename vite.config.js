import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { handleTranslateRequest } from './server/translate.js';

// Serves /api/translate during development, the same way the
// serverless function in api/ does once deployed.
function localApi(env) {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api/translate', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end();
        }
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', async () => {
          let payload = null;
          try {
            payload = JSON.parse(raw || '{}');
          } catch {
            // validation below answers with a 400
          }
          const { status, body } = await handleTranslateRequest(payload, env);
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), localApi(env)],
    server: {
      port: 3000,
    },
    build: {
      outDir: 'build',
    },
  };
});
