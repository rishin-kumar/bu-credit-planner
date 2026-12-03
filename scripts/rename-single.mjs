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

// Move the single-file build to the repo root as BU-Degree-Planner.html (the file users double-click),
// then remove the temporary build folder.
import { renameSync, rmSync } from 'node:fs';
renameSync('.single-build/index.html', 'BU-Degree-Planner.html');
rmSync('.single-build', { recursive: true, force: true });
console.log('→ BU-Degree-Planner.html');
