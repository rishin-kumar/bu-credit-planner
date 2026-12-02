# BU Degree Planner

Download to a folder on your computer and then double click [BU-Degree-Planner.html](release/BU-Degree-Planner.html) in [release](release) folder


A local web app for planning a Boston University degree. It tracks:

- **Majors**: BA Mathematics (Pure / Applied with focus areas / Statistics tracks), BA Economics,
  BA Economics & Mathematics, Questrom BSBA
- **Questrom concentrations**: all 13, using the Fall 2025+ five-course model with X-list and B-list
- **Minors**: Math, Statistics (both tracks), Economics, Business Admin & Management, Innovation &
  Entrepreneurship, Computer Science, Data Science, Philosophy, Psychology, Political Science,
  History, International Relations. You can add as many as you like.
- **BU Hub**: all 26 first-year requirements, or the 10 for transfer students, with each course's
  Hub units, suggested courses for any unmet area, and extra units that don't count
- **AP credit**: the full BU 2026–27 AP chart, including Hub units granted by AP
- **Transfer credit**: generic codes like `QST MK 2TR` count as elective credit; you can also map a
  transfer to a specific BU course
- **CAS Global Gateway**: a toggle that starts the plan in Spring 2027. You can also pick any start term.
- **Planner**: any course in any term, with drag and drop, summer terms, and prerequisite colors
  - green: every prerequisite is planned in an earlier term
  - amber: a prerequisite is in the plan but not earlier, or class standing isn't met yet
  - red: a prerequisite is missing from the whole plan
  - gray: the course's prerequisites aren't in the database (click the course to add them)

## Run

```bash
npm install
npm run dev        # open the printed localhost URL
npm run build      # static build in dist/
npm run smoke      # quick test of the audit engine in the terminal
```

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
