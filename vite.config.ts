import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localApiExplorerPlugin(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), '');
  if (env.LICHESS_TOKEN && !process.env.LICHESS_TOKEN) {
    process.env.LICHESS_TOKEN = env.LICHESS_TOKEN;
  }

  return {
    name: 'local-api-explorer',
    configureServer(server) {
      server.middlewares.use('/api/explorer', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/explorer.ts');
          await mod.default(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'local_proxy_error',
            }),
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiExplorerPlugin(mode)],
  server: {
    port: 5173,
  },
}));
