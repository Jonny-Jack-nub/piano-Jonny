import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

function getMidiList(midiDir: string) {
  if (!fs.existsSync(midiDir)) {
    fs.mkdirSync(midiDir, { recursive: true });
  }
  return fs
    .readdirSync(midiDir)
    .filter((f) => /\.(mid|midi)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, 'ru'))
    .map((filename) => {
      const stat = fs.statSync(path.join(midiDir, filename));
      return {
        filename,
        name: filename.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' '),
        size: stat.size,
        url: `./midi-files/${encodeURIComponent(filename)}`,
      };
    });
}

function localMidiLibraryPlugin(): Plugin {
  const midiDir = path.resolve(__dirname, 'midi');

  return {
    name: 'local-midi-library',
    configureServer(server) {
      const serveList = (_req: unknown, res: { setHeader: (k: string, v: string) => void; end: (s: string) => void; statusCode: number }) => {
        try {
          const files = getMidiList(midiDir);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ files }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
      };

      server.middlewares.use('/api/midi-list', serveList);
      server.middlewares.use('/midi-list.json', serveList);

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
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve(__dirname, 'dist');
      const outMidiDir = path.join(outDir, 'midi-files');
      fs.mkdirSync(outMidiDir, { recursive: true });

      const files = getMidiList(midiDir);
      for (const f of files) {
        fs.copyFileSync(path.join(midiDir, f.filename), path.join(outMidiDir, f.filename));
      }
      fs.writeFileSync(
        path.join(outDir, 'midi-list.json'),
        JSON.stringify({ files }, null, 2),
        'utf-8'
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localMidiLibraryPlugin()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
