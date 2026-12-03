# BU Degree Planner: project guide

A local Vite + React + TypeScript app for planning a Boston University degree. There's no backend: state
lives in the browser's localStorage (key `bu-degree-planner:v1`).

## Commands
- `npm run dev`: start the dev server
- `npm run build`: type-check (`tsc -b`) and build to `dist/`
- `npm run build:single`: build one self-contained `BU-Degree-Planner.html` at the repo root (JS, CSS and data inlined via
  `vite-plugin-singlefile`, `--mode single`). Double-click to open on Mac or Windows; no server needed.
- `npm run typecheck`: type-check only
- `npm test`: assertion tests for the engine and data (`scripts/test.ts`), then a server-side render of every panel
  for every program (`scripts/render-test.tsx`). Run it after changing logic, data, or components.
- `npm run smoke`: run `scripts/smoke.ts`, a printed walkthrough of a sample plan (no assertions).
- `python3 scripts/scrape_bulletin.py [courses|programs|all]`: re-scrape the BU Bulletin into `src/data/generated/`.
  Fetched HTML is cached in `.bulletin-cache/` (gitignored); delete it to pick up Bulletin changes.
  Run `courses` before `programs`: the program step adds courses named by program pages and writes unit counts
  back into courses.json. 404s are cached as empty files.
  - The Bulletin's course *listings* omit some departments (e.g. all of CAS Chemistry), so after the listings the
    scraper fetches the individual page of every code named in a prerequisite, in `courses.ts`/`programs.ts`, or on a
    program page.

## File map
- `src/types.ts`: all shared types (Course, Program, Req, Match, AppState, …)
- `src/data/programs.ts`: hand-verified majors, Questrom concentrations, minors, merged with the auto-imported programs
- `src/data/generated/courses.json`: every course in the BU Bulletin (all schools), scraped
- `src/data/generated/programs.json`: every undergraduate major and minor in the Bulletin, with heuristically parsed requirements
- `scripts/scrape_bulletin.py`: the scraper/parser that produces the generated JSON (standard library only)
- `src/data/courses.ts`: course catalog (titles, credits, prereqs, Hub units, standing) and `PREREQ_EQUIVALENTS`
- `src/data/hub.ts`: Hub areas, first-year (26) and transfer (10) requirement sets
- `src/data/ap.ts`: BU 2026–27 AP chart
- `src/lib/audit.ts`: building the credit item list, prereq status, requirement matching, Hub tally, credit target, warnings
- `src/lib/codes.ts`: course-code normalizing and resolving, `getCourse` (merges catalog + custom + overrides)
- `src/lib/prereq.ts`: prereq expression parser and evaluator
- `src/lib/terms.ts`: term ids, ordering, generation
- `src/lib/state.ts`: default state, localStorage hook, `withStart` (start term / Global Gateway)
- `src/lib/cgs.ts`: College of General Studies toggle (`enableCgs`, `disableCgs`, `setCgsSummer`)
- `src/lib/placement.ts`: the "Courses to place" panel (`coursesToPlace`) and dragging a course out of a term (`unplanCourse`)
- `src/lib/programNames.ts`: display names ("Computer Science (BA)") and school names for the program picker
- `src/components/`: Sidebar (searchable program picker), Planner (term cards, course chips), PlacePanel (courses to
  place + wishlist), CourseSearch (catalog autocomplete), CourseModal,
  Requirements, HubPanel, CreditsPanel, ctx (React context)

## Features
0. **Whole-Bulletin database**
   - Every BU course from the Bulletin course listings is in the catalog: title, current Hub units,
     prerequisites (parsed into an expression when possible, otherwise the raw Bulletin text is shown), and class standing.
   - Every undergraduate major and minor is available. Programs not hand-verified are auto-imported and marked "auto".
1. **Majors** (more than one allowed). Verified: BA Mathematics, BA Economics, BA Economics & Mathematics,
   BA Computer Science (Groups A–D), Questrom BSBA.
   - The major/minor pickers are type-to-search lists grouped by school. Names show as "Subject (Degree)", e.g.
     "Computer Science (BA)", "Business Administration (BSBA)", with a "✓ verified" or "auto" badge. Auto-imported: every other undergraduate major in the Bulletin, grouped by school in the picker.
   - Math BA has a Track choice (Pure / Applied / Statistics). Applied also has two focus-area choices.
2. **Questrom concentrations**: shown only when the BSBA is selected. All 13 use the Fall 2025+ five-course model
   (required course(s) + one Action Learning "X-list" course + "B-list" electives). More than one concentration is allowed.
3. **Minors**: add as many as you like. Auto-imported: every other undergraduate minor in the Bulletin. Verified: Math, Statistics (Mathematical Statistics track), Statistics (Statistical
   Methods track), Economics, Business Administration & Management, Innovation & Entrepreneurship, Computer Science,
   Data Science, Philosophy, Psychology, Political Science, History, International Relations.
4. **Planner**
   - Plan any course in any term. Terms are grouped into BU academic years (Fall, Spring, then summer), so a
     January start makes a short first year.
   - Add a course with the search box: type a code (`MA 225`, `ma225`) or title words. It searches the whole catalog
     (arrow keys + Enter, top 12 results; graduate courses rank lower).
   - Unknown codes open a "create custom course" form (title, credits, prereqs, Hub units).
   - Drag courses between terms. The "Unscheduled / wishlist" bin sits at the bottom of the side panel.
   - Layout: legend and the "Before BU" bar across the top, then the semesters with the **Courses to place** panel
     beside them. Year rows stretch their terms to fill the width.
   - **Courses to place** (right-hand panel): for each selected program, the courses it still needs, as draggable chips.
     "Required" = a requirement with a specific course list and at most 2 alternatives beyond the slots it needs (shown
     as the main course plus full-size, draggable "or …" alternatives). "Choose from" = longer pick-N lists (collapsed past 4 options) and patterns
     (with a search link). Click a chip to pick a term instead of dragging.
   - Dropping a planned course anywhere outside a term (panel, legend, sidebar, …; a document-level drop handler in
     `Planner`): if a selected program would list it again once it's gone, it's removed
     from the plan (it reappears in the panel); otherwise it moves to the wishlist.
   - Drag data types: `application/x-bu-planned` (a planned course's uid) and `application/x-bu-code` (a catalog code).
   - "+ summer term" per year (Summer 1, then Summer 2), "+ Add semester at end", and × to remove a term
     (its courses move to Unscheduled).
   - Each term shows its credit total, colored by load: green 12–18, amber under 12, red over 18.
5. **Prerequisite colors** on course chips:
   - **Green:** every prereq is planned in an earlier term (or comes from AP/transfer credit).
   - **Amber:** a prereq is in the plan but not in an earlier term, OR the class-standing requirement isn't met yet.
   - **Red:** a prereq is missing from the entire plan.
   - **Gray:** the course's prereqs aren't in the database, or the course is unscheduled.
   - A dashed red outline marks a duplicate course.
6. **Course modal** (click a chip): credits, standing, Bulletin link, Hub units, each prereq with its status and a
   "+ add to previous term" button when missing, which requirements the course counts toward, a term picker,
   remove, and "Edit course info". Edits are saved as overrides, and "Reset to Bulletin data" clears them.
7. **Requirements tab**: one card per major/minor (the BSBA card includes its concentrations) with a % bar. Each
   requirement shows the courses filling it. Unmet ones list their options, and clicking an option adds it to a chosen term.
   Rules the app can't check are listed under "Rules the app can't check automatically".
8. **BU Hub tab**: pips per requirement grouped by capacity, the courses filling each one, up to 8 suggested catalog
   courses per unmet area, extra units that don't count, a warning listing planned courses with unknown Hub units,
   and a transfer-student toggle (10-requirement Hub).
9. **AP & Transfer tab**
   - AP: pick the exam and score, choose the equivalent when there are alternatives, and see the courses, credits,
     and Hub units it grants.
   - Transfer/Other: the code as shown on the BU transcript (e.g. `QST MK-2TR` becomes `QST MK 2TR`), credits,
     optional "Counts as BU course", optional Hub units. Each entry shows which requirements it's counting toward.
10. **Start term / CAS Global Gateway / CGS**: the default start is Fall 2026. The Global Gateway checkbox sets the
    start to Spring 2027 with **7** semesters (graduating Spring 2030, since Global Gateway students get credit for
    the fall before and graduate with their class), and unchecking it reverts to Fall 2026 with 8. Semesters added
    with "+ Add semester at end" are kept on top of either default. You can also choose any season/year. Regenerating
    terms keeps courses whose term still exists, keeps summers that fall inside the new range, and moves everything
    else to Unscheduled.
    - **College of General Studies checkbox** (`src/lib/cgs.ts`): January start (Spring 2027), adds the CGS summer
      term (Summer 1 by default: London teams C–E or Boston team A; a select switches to Summer 2 for London teams
      F–H), and adds the courses every CGS student takes: RH/HU/SS 103 in the first spring, RH/HU/SS 104(E) in the
      summer, NS 201 in sophomore fall, and NS 202 in sophomore spring. Those courses are tagged `auto: 'cgs'`.
      It also adds the "College of General Studies program" requirements card (`CGS_PROGRAM`, kind `core`): 2 of
      HU 103/201/202, 2 of SS 103/201/202, and 20 elective units outside CGS. The second HU/SS picks are left to the
      student. Turning CGS off removes the auto-added courses, an emptied summer term, and the card, then
      reverts to Fall 2026.
    - Global Gateway and CGS can't both be on: checking one turns the other off.
11. **Look**: BU red (#CC0000) header and sidebar, styled after the MyBU student portal. The font stack starts with Whitney (the
    font BU's sites use; licensed, so not bundled: it's used only if installed) and falls back to Helvetica Neue/Arial.
12. **Header**: total credits / credit goal (editable custom goal), Hub x/26, planned course count, Export / Import JSON, Reset.
13. **Warnings ("Heads up" in the sidebar)**: duplicate credit, overload over 18, under full-time (12), BSBA without a
    concentration, a concentration without the BSBA, Applied Math with the same focus area chosen twice, transfer
    credits over 68, and CGS with a non-spring start or without its summer term.

## Rules the engine applies
### Credits
- Credit goal: CAS majors 128, Questrom BSBA 133 (the Bulletin says 132, the curriculum page says 133; we use 133).
  When majors span two schools (dual degree), the goal is the larger of the two and a note says to confirm with an
  advisor. The user can override the goal.
- Duplicate courses count once for credits, requirements, and Hub. The earliest one wins. Generic `nTR` codes,
  `AP ELECTIVE (...)`, and `x98` directed-study codes may repeat.
- AP and transfer items sit before the first BU term (termIndex −1). Unscheduled courses use termIndex 9999.

### Prerequisites
- Expression syntax: `&` = and, `|` = or, parentheses, and `~` = may be taken concurrently (same term is OK).
- Two-part codes in `courses.ts` prereqs expand with the course's own school (`EC 101` inside a CAS course becomes `CAS EC 101`).
- `PREREQ_EQUIVALENTS` defines one-way substitutes:
  - EC 221–224 count for EC 201–204.
  - BE 101/102 count for EC 101/102.
  - MA 230/231/442 count for MA 225/226/242.
  - MA 129 counts for MA 123/124.
  - WR 100 counts for WR 120.
  - QM 221/222 count for BA 221/222.
  - AC 222 counts for AC 322.
- Class standing is computed from all credits earned before the term: sophomore 32, junior 64, senior 96.
  Falling short makes the chip amber, not red.

### Requirement matching
- Each requirement has `count` slots, filled by any course in `options` OR any course matching the `match` pattern
  (`prefixes`, `notPrefixes`, `min`/`max` course number, `exclude`, `any`).
- Slots are filled by maximum bipartite matching (Kuhn's algorithm), so a course fills at most one slot per program
  and the assignment that fills the most slots wins.
- Courses may count toward more than one program. The app doesn't enforce BU's overlap limits.
- The BSBA and its concentration(s) are audited as one pool. Concentration sections are inserted before the
  BSBA "Electives" section.
- `exclusive` groups mean only the earliest course in the group counts toward that program.
  Examples: MA 411 / MA 511 in the Math BA; MA 226 / MA 231 in Econ & Math.
- `when` on a section includes it only for the matching choice values (tracks, focus areas).
- Generic transfer codes like `2TR` are treated as course number n·100+50 (e.g. 250) for range matching.
  "Counts as" replaces the code entirely.

### Hub
- First-year students: 26 requirements. GCI, WIN, CRT, RIL, TWC, and CRI need 2 each; "SI2 or SO2" is one combined
  requirement; everything else needs 1.
- Transfer students: 10 requirements, using grouped areas (see `HUB_TRANSFER`).
- Each Hub unit on a course fills the first open requirement that accepts its area. Anything left over is listed as extra.
- AP credit carries the Hub units printed on BU's AP chart, not the BU course's own units.
- Transfer credit starts with no Hub units: BU says outside courses don't meet the Hub even when equated.
  The user can add units manually.
- `hub: undefined` on a course means unknown (shown as "Hub ?" and not counted). `hub: []` means none listed.

### Data precedence
- Courses: scraped Bulletin data is the base. Hand-verified `C()` entries in `courses.ts` override it
  (keeping the Bulletin's raw prereq text). `U()` entries are only used when the scrape lacks the course.
  User edits in the app (overrides / custom courses) override everything.
- Programs: hand-verified programs replace any auto-imported program with the same Bulletin URL.
- Auto-imported programs show an "auto" badge and a warning on their requirements card.
- Scraped credits default to 4 unless the course description or a program page states another unit count.

### Auto-import heuristics (scripts/scrape_bulletin.py)
- Prerequisite prose becomes an expression:
  - compact codes (`CASEC101`) are expanded.
  - bare numbers after a code inherit its department ("MA 121, 122, or 123").
  - commas mean OR when their group uses "or" but not "and", otherwise AND.
  - "concurrent"/"corequisite" marks atoms with `~`.
  - unparseable text sets `prereqUnknown`, and the raw text is still shown.
- Program pages are walked heading by heading:
  - **Headings:** "track / concentration / specialization / option" headings become a Track choice. Sections about
    notes, honors, transfer, grades, Hub, sample plans, etc. are skipped.
  - **One course:** a line with one code is a required course.
  - **Alternatives:** "X or Y" means one of them.
  - **"N of the following":** a count line plus the list after it means pick N.
  - **Ranges:** "EC 320 through EC 599" becomes a pattern requirement.
  - **Levels:** "N courses at the 300 level" becomes a level pattern when a department is named.
  - **Long lists:** 5+ single-course list items under a non-"required/core" heading mean pick one.
  - **Prose:** text with "may not / should / recommended / substitute / suggested…" goes to notes, not requirements.
  - **Units:** "any 8 units of …" becomes 2 courses (4 units each).
  - **Summary lines:** a count line followed by fewer courses than it counts ("six courses, as follows:") keeps the
    count as a note and makes each listed course required.
  - **Cross-listings:** "CAS JS 367/CI 387" and "(also offered as …)" are one course under several numbers.
  - Combined BA/MA programs are skipped by link text and by page title.
  - Program index pages mix absolute and site-relative links (`/academics/cas/programs/computer-science/ba/`). Both are
    followed. Before Dec 2026 only absolute links were, which dropped ~80 programs (CS, Psychology, PoliSci BAs, …).
  - Lines the parser couldn't turn into requirements are kept in the program notes ("Not parsed automatically: …").

## Data conventions (follow these when adding data)
- Canonical course codes look like `SCHOOL DEPT NUM`, e.g. `CAS MA 123`, `QST FE 223`, `CDS DS 110`.
- In `courses.ts`:
  - Use `C(code, title, hubString, prereq, extra)` for courses whose Bulletin page was actually read.
  - Use `U(code, title)` for courses referenced but not verified (Hub units and prereqs unknown).
  - Never invent Hub units or prereqs.
- In `programs.ts`, use the helpers:
  - `req(code)`: one specific course
  - `one(label, options)`: one course from a list
  - `pick(label, n, options)`: n courses from a list
  - `pat(label, n, match, note?, options?)`: n courses matching a pattern
  - `MA(...)`, `EC(...)`, `FE(...)`, etc.: build code lists
- Put rules the engine can't check (grades, "max one outside the department", transfer caps, overlap limits) in the
  program's `notes`.
- Source of truth: the BU Bulletin (bu.edu/academics). Note the source and date in a comment at the top of the data file.
- After changing data or logic, run `npm run typecheck` and `npm test`.

## Known gaps / open questions
- Auto-imported program requirements are heuristic. Common misses: "at least N of these at the 400 level",
  nested choices ("two focus areas, two courses each"), school-wide core requirements, and footnoted substitutions.
  To fix one properly, hand-write it in `programs.ts` with the same `url`, and it replaces the auto version.
- The "CAS Global Gateway Program" had no BU page in Dec 2026 searches. It's currently modeled only as a Spring 2027 start.
- CGS: the catalog lists the summer courses as `CGS RH/HU/SS 104E`. The Bulletin program page and the Hub chart say
  `104`, so both codes are in `courses.ts` and both are accepted. HU/SS 103/104 are 5 units (program page). CGS-specific
  AP mappings (AP Bio → NS 201/202, AP English Lit → HU 103) are only notes, not applied automatically.
- `PREREQ_EQUIVALENTS` treats CGS RH 104 as WR 120, because it carries the FYW Hub unit. That's an inference, not a
  rule BU states.
- Finance concentration tracks (Banking / Corporate / Investment Mgmt / General) appear on the Questrom curriculum
  page but not in the Bulletin, so they aren't modeled.
- The BSBA electives use the Bulletin split (7 outside Questrom + 3 free). The curriculum page says 5 CAS + 3
  non-Questrom + 2 free.
- Some elective lists are approximate:
  - IR minor track electives: accepts any IR 200+.
  - Data Science minor elective: accepts any CDS DS 200+.
  - Psychology minor: requires the three non-group courses to be 300+, slightly stricter than the Bulletin.
- Minimum grades, BU overlap limits for majors and minors, and per-department caps aren't enforced.
