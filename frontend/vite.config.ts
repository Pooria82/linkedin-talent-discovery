import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Windows may reserve the default port. Keep the development proxy on loopback.
const apiPort = Number(process.env.DEV_API_PORT ?? 8000);
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) throw new Error('Invalid DEV_API_PORT');
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'canonical-origin',
      apply: 'build',
      writeBundle({ dir }) {
        const local = 'http://127.0.0.1:14301';
        const origin = process.env.PUBLIC_ORIGIN || local;
        const parsed = new URL(origin);
        if (
          !dir ||
          parsed.origin !== origin ||
          !(
            parsed.protocol === 'https:' ||
            (parsed.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(parsed.hostname))
          )
        )
          throw Error('Use an HTTPS origin or a loopback HTTP origin without a trailing slash');
        for (const asset of ['index.html', 'robots.txt', 'sitemap.xml']) {
          const file = join(dir, asset);
          writeFileSync(file, readFileSync(file, 'utf8').split(local).join(origin));
        }
      },
    },
  ],
  server: {
    port: 3000,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:' + apiPort,
        changeOrigin: true,
      },
    },
  },
});
