import { defineConfig } from 'vite';
// Relative paths so the same build works on Cloudflare Pages and on GitHub Pages.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
