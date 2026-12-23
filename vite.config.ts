/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const demo = mode === 'mock' || (mode === 'test' && command !== 'build');
  // The Gateway has no CORS and ties the refresh cookie to the page's origin, so the app always
  // calls /api/v1 on its own origin and this server forwards it.
  const proxy = {
    '/api': { target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3000', changeOrigin: false },
  };
  return {
    define: { __WOLFARI_DEMO__: JSON.stringify(demo) },
    build: { outDir: demo ? 'dist-mock' : 'dist' },
    plugins: [
      react(),
      tailwindcss(),
      !demo && {
        name: 'verify-api-release',
        apply: 'build',
        generateBundle(_, output) {
          for (const chunk of Object.values(output)) {
            if (chunk.type !== 'chunk') continue;
            for (const [id, module] of Object.entries(chunk.modules))
              if (module.renderedLength > 0 && /\.mock\.tsx?$/.test(id))
                this.error('Sample data in the API bundle: ' + id);
          }
        },
      },
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // "localhost", while the user web runs on 127.0.0.1: cookies ignore the port, so one shared
    // host would make the two sites replace each other's session.
    server: { host: 'localhost', port: 5174, strictPort: true, proxy },
    preview: { host: 'localhost', port: 4174, strictPort: true, proxy },
    test: {
      environment: 'jsdom',
      globals: false,
      setupFiles: ['./src/test/setup.ts'],
      // Page tests click through lazily loaded routes; leave room when every file runs at once.
      testTimeout: 20_000,
      css: false,
      include: ['src/**/*.test.{ts,tsx}'],
    },
  };
});
