/*
 * Copyright 2026 Rishin Kumar (rishin-kumar)
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `vite build --mode single` inlines all JS/CSS/data into one HTML file (built in .single-build/, then moved to
// BU-Degree-Planner.html at the repo root by scripts/rename-single.mjs) that opens by double-click on Mac or Windows, no server needed.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [react()],
  base: './',
  build:
    mode === 'single'
      ? { outDir: '.single-build', emptyOutDir: true, chunkSizeWarningLimit: 4000 }
      : {},
}));
