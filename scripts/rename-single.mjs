// Give the single-file build a descriptive name: release/BU-Degree-Planner.html
import { renameSync } from 'node:fs';
renameSync('release/index.html', 'release/BU-Degree-Planner.html');
console.log('→ release/BU-Degree-Planner.html');
