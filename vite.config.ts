import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function localMidiLibraryPlugin(): Plugin {
  const midiDir = path.resolve(__dirname, 'midi');

  return {
    name: 'local-midi-library',
    configureServer(server) {
      server.middlewares.use('/api/midi-list', (_req, res) => {
        try {
          if (!fs.existsSync(midiDir)) {
            fs.mkdirSync(midiDir, { recursive: true });
          }
          const files = fs
            .readdirSync(midiDir)
            .filter((f) => /\.(mid|midi)$/i.test(f))
            .sort((a, b) => a.localeCompare(b, 'ru'))
            .map((filename) => {
              const stat = fs.statSync(path.join(midiDir, filename));
              return {
                filename,
                name: filename.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' '),
                size: stat.size,
                url: `/midi-files/${encodeURIComponent(filename)}`,
              };
            });

          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ files }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      });

      server.middlewares.use('/midi-files', (req, res, next) => {
        if (!req.url) return next();
        const safeName = path.basename(decodeURIComponent(req.url.split('?')[0]));
        const filePath = path.join(midiDir, safeName);
        if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          res.setHeader('Content-Type', 'audio/midi');
          fs.createReadStream(filePath).pipe(res);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localMidiLibraryPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
