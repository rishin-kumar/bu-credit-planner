import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build --mode single` inlines all JS/CSS/data into one HTML file (release/)
// that opens by double-click on Mac or Windows, no server needed.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react()],
  base: './',
  build:
    mode === 'single'
      ? { outDir: 'release', emptyOutDir: true, chunkSizeWarningLimit: 4000 }
      : {},
}));
