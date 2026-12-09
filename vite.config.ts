import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

/** Prefer 127.0.0.1 on Windows — `localhost` can resolve to ::1 while the API listens on IPv4. */
function normalizeApiOrigin(raw: string) {
  const value = String(raw || '').trim() || 'http://127.0.0.1:5001';
  try {
    const url = new URL(value);
    if (url.hostname === 'localhost') url.hostname = '127.0.0.1';
    return url.origin;
  } catch {
    return 'http://127.0.0.1:5001';
  }
}

function attachProxyDiagnostics(
  proxy: { on: (event: string, listener: (...args: unknown[]) => void) => void },
  label: string,
  target: string,
) {
  let lastLog = 0;
  proxy.on('error', (err, _req, res) => {
    const error = err as NodeJS.ErrnoException;
    const code = error?.code || '';
    // Nodemon restarts briefly refuse connections; do not spam the terminal.
    const now = Date.now();
    if ((code === 'ECONNREFUSED' || code === 'ECONNRESET') && now - lastLog < 15_000) return;
    lastLog = now;
    console.warn(
      `[vite] ${label} proxy ${code || error?.message || 'error'}. Is BG-Service running on ${target}?`,
    );
    const response = res as { headersSent?: boolean; writeHead?: (status: number, headers: Record<string, string>) => unknown; end?: (body: string) => unknown } | undefined;
    if (response && typeof response.writeHead === 'function' && !response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'application/json' });
      response.end?.(JSON.stringify({ error: 'API unavailable', target }));
    }
  });
}

export default defineConfig(({ mode }) => {
  const api = normalizeApiOrigin(loadEnv(mode, process.cwd(), '').VITE_API_URL);
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: api,
          changeOrigin: true,
          configure: (proxy) => attachProxyDiagnostics(proxy, 'API', api),
        },
        '/socket.io': {
          target: api,
          changeOrigin: true,
          ws: true,
          configure: (proxy) => attachProxyDiagnostics(proxy, 'socket', api),
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('socket.io') || id.includes('engine.io')) return 'socket';
            if (id.includes('@tanstack')) return 'query';
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('\\react\\') || id.includes('scheduler')) return 'react';
            return undefined;
          },
        },
      },
    },
  };
});
