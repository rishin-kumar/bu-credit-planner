// Assertion tests for the audit engine and data: npm test
import { auditProgram, buildItems, creditTarget, hubAudit, prereqReport, warnings, UNSCHEDULED_INDEX } from '../src/lib/audit';
import { getCourse, normalizeCode, resolveInput, searchCourses } from '../src/lib/codes';
import { evalPrereq, parsePrereq, prereqToString } from '../src/lib/prereq';
import { defaultState, withStart } from '../src/lib/state';
import { generateTerms, makeTerm, nextRegularTerm, sortTerms } from '../src/lib/terms';
import { ALL_PROGRAMS } from '../src/data/programs';
import { CATALOG, CATALOG_LIST } from '../src/data/courses';
import { AP_EXAMS, buildAPItems } from '../src/data/ap';
import { HUB_FIRST_YEAR, HUB_TRANSFER } from '../src/data/hub';
import type { AppState, Program } from '../src/types';
import { UNSCHEDULED } from '../src/types';

let failed = 0;
let passed = 0;
function eq(actual: unknown, expected: unknown, name: string) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) passed++;
  else {
    failed++;
    console.log(`✗ ${name}\n    expected ${e}\n    actual   ${a}`);
  }
}
const ok = (cond: boolean, name: string) => eq(cond, true, name);

function plan(courses: [string, number][], extra: Partial<AppState> = {}): AppState {
  const s = { ...defaultState(), ...extra };
  const T = sortTerms(s.terms);
  s.planned = courses.map(([code, ti], k) => ({ uid: `u${k}`, code, termId: ti < 0 ? UNSCHEDULED : T[ti].id }));
  return s;
}
const statusOf = (s: AppState, uidIndex: number) => {
  const b = buildItems(s);
  const p = s.planned[uidIndex];
  const it = b.all.find((i) => i.plannedUid === p.uid)!;
  return prereqReport(getCourse(p.code, s), it.termIndex, b);
};

// ---------------- codes ----------------
eq(normalizeCode('qst mk-2tr'), 'QST MK 2TR', 'normalize transfer code');
eq(normalizeCode('ma225'), 'MA 225', 'normalize compact two-part');
eq(normalizeCode('CASMA225'), 'CAS MA 225', 'normalize compact three-part');
eq(normalizeCode('  cas   ec   101 '), 'CAS EC 101', 'normalize whitespace');
eq(resolveInput('ma 225'), 'CAS MA 225', 'resolve two-part MA');
eq(resolveInput('fe 223'), 'QST FE 223', 'resolve two-part FE');
eq(resolveInput('casma225'), 'CAS MA 225', 'resolve compact three-part');
eq(resolveInput('mk 2tr'), 'QST MK 2TR', 'resolve generic transfer');
eq(searchCourses('MA 225', defaultState())[0]?.code, 'CAS MA 225', 'search by code');
eq(searchCourses('ma225', defaultState())[0]?.code, 'CAS MA 225', 'search by compact code');
ok(searchCourses('multivariate calculus', defaultState()).some((c) => c.code === 'CAS MA 225'), 'search by title words');
eq(searchCourses('   ', defaultState()).length, 0, 'empty search');
eq(getCourse('ZZZ QQ 999', defaultState()).title, 'Course not in database', 'stub for unknown code');

// ---------------- prereq parser ----------------
eq(prereqToString(parsePrereq('(CAS MA 225 | CAS MA 230) & ~QST XP 298')), '(CAS MA 225 | CAS MA 230) & ~QST XP 298', 'parse round trip');
eq(parsePrereq(''), null, 'empty prereq');
eq(prereqToString(parsePrereq('CAS MA 123 &')), 'CAS MA 123', 'dangling & dropped');
eq(prereqToString(parsePrereq('() | CAS MA 123')), 'CAS MA 123', 'empty parens dropped');
eq(prereqToString(parsePrereq('CAS MA 123) & CAS MA 124')), 'CAS MA 123 & CAS MA 124', 'stray ) skipped');
eq(prereqToString(parsePrereq('CAS MA 123 (CAS MA 124)')), 'CAS MA 123 & CAS MA 124', 'adjacent operands AND');
eq(parsePrereq('&|'), null, 'operators only');
{
  const r = evalPrereq(parsePrereq('A & (B | C)')!, (c) => ({ status: c === 'A' ? 'ok' : c === 'B' ? 'late' : 'missing' }));
  eq(r.status, 'late', 'eval and/or ranks');
}
// Every catalog prereq parses into well-formed atoms.
{
  let bad = 0;
  for (const c of CATALOG_LIST) {
    if (!c.prereq) continue;
    const n = parsePrereq(c.prereq);
    const atoms: string[] = [];
    const walk = (x: any): void => (x.t === 'atom' ? void atoms.push(x.code) : x.kids.forEach(walk));
    if (!n) bad++;
    else walk(n);
    bad += atoms.filter((a) => !/^[A-Z]{3} [A-Z]{2} \d{3}$/.test(a)).length;
  }
  eq(bad, 0, 'all catalog prereqs parse');
}

// ---------------- prerequisite status ----------------
eq(statusOf(plan([['CAS MA 123', 0], ['CAS MA 124', 1]]), 1).status, 'ok', 'prereq earlier = ok');
eq(statusOf(plan([['CAS MA 124', 0], ['CAS MA 123', 0]]), 0).status, 'late', 'prereq same term = late');
eq(statusOf(plan([['CAS MA 124', 0], ['CAS MA 123', 2]]), 0).status, 'late', 'prereq later = late');
eq(statusOf(plan([['CAS MA 124', 0]]), 0).status, 'missing', 'prereq missing');
eq(statusOf(plan([['CAS MA 124', 0], ['CAS MA 123', -1]]), 0).status, 'late', 'prereq unscheduled = late');
eq(statusOf(plan([['CAS MA 124', -1]]), 0).status, 'unscheduled', 'unscheduled course');
eq(statusOf(plan([['CAS MA 129', 0], ['CAS MA 225', 1]]), 1).status, 'ok', 'equivalent (MA 129 for MA 124)');
eq(statusOf(plan([['CAS MA 225', 0], ['CAS MA 124', 1]]), 0).status, 'late', 'one-way equivalent not reversed');
{
  // AP credit counts as before the first term.
  const s = plan([['CAS MA 124', 0]]);
  s.ext.push({ uid: 'ap', kind: 'AP', label: 'AB', exam: 'Calculus AB', score: 5, items: [{ code: 'CAS MA 123', credits: 4, hub: ['QR2'] }] });
  eq(statusOf(s, 0).status, 'ok', 'AP satisfies prereq');
}
{
  // Concurrent prereq (~) is satisfied in the same term.
  const s = plan([['ZZZ AA 200', 0], ['ZZZ AA 100', 0]]);
  s.customCourses = {
    'ZZZ AA 200': { code: 'ZZZ AA 200', title: 'x', credits: 4, prereq: '~ZZZ AA 100', hub: [] },
    'ZZZ AA 100': { code: 'ZZZ AA 100', title: 'y', credits: 4, prereq: '', hub: [] },
  };
  eq(statusOf(s, 0).status, 'ok', 'concurrent prereq same term');
}
{
  // Standing: FE 223 needs sophomore standing (32 credits).
  const s0 = plan([['ZZZ AA 400', 0]]);
  s0.customCourses = { 'ZZZ AA 400': { code: 'ZZZ AA 400', title: 'x', credits: 4, prereq: '', hub: [], standing: 3 } };
  const r0 = statusOf(s0, 0);
  eq([r0.status, r0.standing?.have, r0.standing?.need], ['late', 0, 64], 'standing not met = late');
  const s = plan([['CAS EC 101', 0], ['CAS EC 102', 0], ['CAS MA 123', 0], ['CAS WR 120', 0], ['CAS CS 111', 1], ['CAS MA 124', 1], ['CAS PS 101', 1], ['CAS PO 111', 1], ['QST FE 223', 2]]);
  ok(statusOf(s, 8).standing!.have >= 32, 'standing counts earlier credits');
}
{
  const s = plan([['ZZZ AA 300', 0]]);
  eq(statusOf(s, 0).status, 'unknown', 'unknown prereqs = gray');
}

// ---------------- items / duplicates ----------------
{
  const s = plan([['CAS MA 123', 0], ['CAS MA 123', 2], ['QST MK 2TR', 1], ['QST MK 2TR', 2]]);
  const b = buildItems(s);
  eq(b.duplicates.map((d) => d.code), ['CAS MA 123'], 'duplicate detected, generic TR repeatable');
  eq(b.effective.length, 3, 'duplicate counted once');
  eq(b.effective.find((i) => i.code === 'CAS MA 123')!.termIndex, 0, 'earliest duplicate wins');
}
{
  // A planned course whose term was removed is treated as unscheduled.
  const s = plan([['CAS MA 123', 0]]);
  s.planned[0].termId = '1999-Fall';
  eq(buildItems(s).all[0].termIndex, UNSCHEDULED_INDEX, 'orphan term -> unscheduled');
}

// ---------------- requirement matching ----------------
{
  // Max matching: MA 124 could fill "Calc II" or "Calc I/II"; greedy order must not leave a slot empty.
  const prog: Program = {
    id: 't-match', name: 'T', kind: 'major', school: 'CAS', url: '',
    sections: [{ title: 'S', reqs: [
      { id: 'a', label: 'A', options: ['CAS MA 123', 'CAS MA 124'] },
      { id: 'b', label: 'B', options: ['CAS MA 123'] },
      { id: 'c', label: 'C', count: 2, match: { prefixes: ['CAS EC'], min: 300 } },
    ] }],
  };
  ALL_PROGRAMS[prog.id] = prog;
  const s = plan([['CAS MA 123', 0], ['CAS MA 124', 1], ['CAS EC 101', 0], ['CAS EC 301', 2], ['CAS EC 302', 2]]);
  s.programs = [{ uid: 'p', programId: prog.id, choices: {} }];
  const r = auditProgram(s.programs[0], s, buildItems(s))!;
  eq([r.done, r.total], [4, 4], 'bipartite matching fills all slots');
  eq(r.sections[0].reqs[2].filled.map((i) => i.code), ['CAS EC 301', 'CAS EC 302'], 'pattern min excludes EC 101');
  delete ALL_PROGRAMS[prog.id];
}
{
  // Exclusive groups: MA 411 / MA 511 in the Math BA -> only the earliest counts.
  const math = ALL_PROGRAMS['cas-math-ba'];
  ok(!!math, 'math BA exists');
  const s = plan([['CAS MA 411', 2], ['CAS MA 511', 3]]);
  s.programs = [{ uid: 'p', programId: 'cas-math-ba', choices: {} }];
  const r = auditProgram(s.programs[0], s, buildItems(s))!;
  const used = r.sections.flatMap((x) => x.reqs.flatMap((rr) => rr.filled.map((i) => i.code)));
  ok(used.includes('CAS MA 411') && !used.includes('CAS MA 511'), 'exclusive group keeps earliest only');
}
{
  // Generic 2TR transfer counts as 250 for ranges, and never as a specific course.
  const prog: Program = {
    id: 't-tr', name: 'T', kind: 'minor', school: 'QST', url: '',
    sections: [{ title: 'S', reqs: [
      { id: 'a', label: 'MK 200+', match: { prefixes: ['QST MK'], min: 200 } },
      { id: 'b', label: 'MK 223', options: ['QST MK 223'] },
    ] }],
  };
  ALL_PROGRAMS[prog.id] = prog;
  const s = plan([]);
  s.ext.push({ uid: 't', kind: 'Transfer', label: 'mk', original: 'QST MK 2TR', items: [{ code: 'QST MK 2TR', credits: 4, hub: [] }] });
  s.programs = [{ uid: 'p', programId: prog.id, choices: {} }];
  const r = auditProgram(s.programs[0], s, buildItems(s))!;
  eq([r.sections[0].reqs[0].filled.length, r.sections[0].reqs[1].filled.length], [1, 0], 'generic transfer matches range only');
  delete ALL_PROGRAMS[prog.id];
}
{
  // BSBA + concentration share one pool; concentration sections come before Electives.
  const s = plan([['QST FE 445', 4]]);
  s.programs = [
    { uid: 'b', programId: 'qst-bsba', choices: {} },
    { uid: 'c', programId: 'qst-conc-finance', choices: {} },
  ];
  const r = auditProgram(s.programs[0], s, buildItems(s))!;
  const titles = r.sections.map((x) => x.title);
  ok(titles.indexOf('Electives') > titles.findIndex((t) => /financ/i.test(t)), 'concentration inserted before Electives');
  const fe445 = r.sections.flatMap((x) => x.reqs.filter((rr) => rr.filled.some((i) => i.code === 'QST FE 445')));
  eq(fe445.length, 1, 'course fills one slot across BSBA + concentration');
}

// ---------------- every program audits without errors ----------------
{
  const s = plan(CATALOG_LIST.filter((c) => c.code.startsWith('CAS MA') || c.code.startsWith('CAS EC')).slice(0, 60).map((c, i) => [c.code, i % 8]));
  const b = buildItems(s);
  let errs = 0;
  let impossible: string[] = [];
  for (const p of Object.values(ALL_PROGRAMS)) {
    const choices = Object.fromEntries((p.choices ?? []).map((c) => [c.id, c.options[0].id]));
    try {
      const r = auditProgram({ uid: 'x', programId: p.id, choices }, s, b);
      if (!r || r.done > r.total) errs++;
    } catch (e) {
      errs++;
      console.log('  audit threw for', p.id, e);
    }
    for (const sec of p.sections)
      for (const r of sec.reqs) if (!r.match && (r.count ?? 1) > (r.options?.length ?? 0)) impossible.push(`${p.id}: ${r.label}`);
  }
  eq(errs, 0, 'all programs audit');
  eq(impossible, [], 'no requirement needs more courses than it lists');
}

// ---------------- Hub ----------------
eq(HUB_FIRST_YEAR.reduce((s, r) => s + r.count, 0), 26, 'first-year hub = 26');
eq(HUB_TRANSFER.reduce((s, r) => s + r.count, 0), 10, 'transfer hub = 10');
{
  const s = plan([['CAS EC 101', 0], ['CAS EC 101', 1]]); // duplicate must not double-count
  const h = hubAudit(s, buildItems(s));
  eq(h.reqs.find((r) => r.req.id === 'CRT')!.fills.length, 1, 'duplicate course hub counted once');
  const s2 = plan([['CAS MA 123', 0], ['CAS MA 124', 1], ['CAS MA 225', 2]]); // CRT x3 -> 2 count, 1 overflow
  const h2 = hubAudit(s2, buildItems(s2));
  eq(h2.reqs.find((r) => r.req.id === 'CRT')!.fills.length, 2, 'CRT capped at 2');
  ok(h2.overflow.some((o) => o.area === 'CRT'), 'extra CRT is overflow');
  const s3 = plan([['ZZZ AA 100', 0]]);
  eq(hubAudit(s3, buildItems(s3)).unknownCourses.length, 1, 'unknown hub listed');
}

// ---------------- AP chart ----------------
for (const e of AP_EXAMS)
  for (const o of e.outcomes)
    for (const b of o.bundles) {
      const items = buildAPItems(b, []);
      ok(items.every((i) => i.code && i.credits > 0), `AP ${e.exam} items valid`);
    }

// ---------------- terms / start ----------------
eq(generateTerms('Spring', 2027, 3).map((t) => t.id), ['2027-Spring', '2027-Fall', '2028-Spring'], 'generate terms');
eq(nextRegularTerm(generateTerms('Fall', 2026, 2)).id, '2027-Fall', 'next regular term');
{
  let s = plan([['CAS MA 123', 0]]);
  s.terms.push(makeTerm('Summer 1', 2027), makeTerm('Summer 1', 2031));
  s.planned.push({ uid: 's', code: 'CAS EC 101', termId: '2027-Summer1' });
  s = withStart(s, 'Fall', 2027, false);
  eq(s.globalGateway, false, 'GG flag');
  ok(!s.terms.some((t) => t.id === '2027-Summer1'), 'summer before new start dropped');
  eq(s.planned.find((p) => p.uid === 's')!.termId, UNSCHEDULED, 'its course is unscheduled');
  eq(s.planned[0].termId, UNSCHEDULED, 'Spring 2027 course unscheduled after Fall 2027 start');
  ok(s.terms.some((t) => t.id === '2031-Summer1'), 'summer after last spring kept');
  eq(s.terms.filter((t) => t.season === 'Fall' || t.season === 'Spring').length, 8, 'eight semesters');
}

// ---------------- credits / warnings ----------------
{
  const s = plan([]);
  eq(creditTarget(s).target, 128, 'default 128');
  s.programs = [{ uid: 'b', programId: 'qst-bsba', choices: {} }];
  eq(creditTarget(s).target, 133, 'BSBA 133');
  s.creditTargetOverride = 140;
  eq(creditTarget(s).target, 140, 'override');
  const w = warnings({ ...s, creditTargetOverride: undefined }, buildItems(s));
  ok(w.some((x) => /concentration/.test(x)), 'BSBA without concentration warned');
}
{
  const s = plan(['CAS MA 123', 'CAS MA 124', 'CAS EC 101', 'CAS EC 102', 'CAS WR 120'].map((c) => [c, 0] as [string, number]));
  ok(warnings(s, buildItems(s)).some((x) => /over 18/.test(x)), 'overload warned');
}

// ---------------- data integrity ----------------
{
  const missing = new Set<string>();
  for (const p of Object.values(ALL_PROGRAMS)) if (!p.auto) for (const s of p.sections) for (const r of s.reqs) for (const o of r.options ?? []) if (!CATALOG[o]) missing.add(o);
  eq([...missing], [], 'hand-verified programs only name catalog courses');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
