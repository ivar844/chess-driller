import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const STOCKFISH_FILES: Array<{ name: string; contentType: string }> = [
  { name: 'stockfish.wasm.js', contentType: 'application/javascript; charset=utf-8' },
  { name: 'stockfish.wasm', contentType: 'application/wasm' },
];

function stockfishAssetsPlugin(): Plugin {
  const pkgDir = path.resolve(process.cwd(), 'node_modules/stockfish.js');
  return {
    name: 'stockfish-wasm-assets',
    configureServer(server) {
      server.middlewares.use('/stockfish', (req, res, next) => {
        const cleanName = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
        const entry = STOCKFISH_FILES.find((f) => f.name === cleanName);
        if (!entry) return next();
        const filePath = path.join(pkgDir, entry.name);
        if (!fs.existsSync(filePath)) return next();
        res.statusCode = 200;
        res.setHeader('Content-Type', entry.contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    generateBundle() {
      for (const entry of STOCKFISH_FILES) {
        const filePath = path.join(pkgDir, entry.name);
        if (!fs.existsSync(filePath)) continue;
        this.emitFile({
          type: 'asset',
          fileName: `stockfish/${entry.name}`,
          source: fs.readFileSync(filePath),
        });
      }
    },
  };
}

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

function kidsRoutePlugin(): Plugin {
  return {
    name: 'kids-route',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/kids\/?(\?.*)?$/.test(req.url)) {
          req.url = '/kids.html';
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), localApiExplorerPlugin(mode), stockfishAssetsPlugin(), kidsRoutePlugin()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        kids: path.resolve(process.cwd(), 'kids.html'),
      },
    },
  },
}));
