# BU Degree Planner

## Run 

Download to a folder on your computer and then double click [BU-Degree-Planner.html](release/BU-Degree-Planner.html) in [release](release) folder

Your plan is saved in the browser's localStorage. Use **Export** / **Import** to back it up or move it.

## Where the data lives

| File | Contents |
| --- | --- |
| `src/data/programs.ts` | Major, concentration, and minor requirements |
| `src/data/courses.ts` | Course catalog: titles, credits, prerequisites, Hub units |
| `src/data/hub.ts` | Hub areas and required counts |
| `src/data/ap.ts` | AP exam to BU course and Hub chart |
| `src/lib/audit.ts` | Requirement matching, prereq status, Hub tally, warnings |

Requirements were transcribed from the BU Bulletin in December 2026. Courses built with `U()` in
`courses.ts` are referenced by requirements, but their Bulletin page wasn't read, so their Hub units
and prereqs show as unknown. You can fill those in from the app and the edit is saved.
Always confirm with your advisor and your official degree audit.

## Author & License
Created by **Rishin Kumar (rishin-kumar)**.  
Licensed under the [Apache License, Version 2.0](LICENSE). See the [NOTICE](NOTICE) file for attribution details.
