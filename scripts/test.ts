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

// Assertion tests for the audit engine and data: npm test
import { auditProgram, buildItems, creditTarget, hubAudit, prereqReport, warnings, UNSCHEDULED_INDEX } from '../src/lib/audit';
import { getCourse, normalizeCode, resolveInput, searchCourses } from '../src/lib/codes';
import { evalPrereq, parsePrereq, prereqToString } from '../src/lib/prereq';
import { defaultState, migrate, withStart } from '../src/lib/state';
import { disableCgs, enableCgs, setCgsSummer } from '../src/lib/cgs';
import { generateTerms, makeTerm, nextRegularTerm, sortTerms } from '../src/lib/terms';
import { ALL_PROGRAMS, MAJORS } from '../src/data/programs';
import { coursesToPlace, auditAll, placeableCodes, unplanCourse } from '../src/lib/placement';
import { pickerLabel, programLabel, splitProgramName } from '../src/lib/programNames';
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

// ---------------- Global Gateway: 7 semesters ----------------
{
  const reg = (st: AppState) => sortTerms(st.terms).filter((t) => !t.season.startsWith('Summer')).map((t) => t.id);
  let s = defaultState();
  eq(reg(s).length, 8, 'default: 8 semesters');
  s.planned.push({ uid: 'f30', code: 'CAS EC 101', termId: '2030-Spring' });
  s = withStart(s, 'Spring', 2027, true);
  eq([reg(s).length, reg(s)[0], reg(s).at(-1)], [7, '2027-Spring', '2030-Spring'], 'GG: 7 semesters, Spring 2027–Spring 2030');
  ok(!s.terms.some((t) => t.id === '2030-Fall'), 'GG: no Fall 2030');
  eq(s.planned[0].termId, '2030-Spring', 'GG: Spring 2030 course kept');
  const withFall = { ...s, planned: [...s.planned, { uid: 'x', code: 'CAS EC 102', termId: '2030-Fall' }] };
  eq(withStart(withFall, 'Spring', 2027, true).planned[1].termId, UNSCHEDULED, 'GG: Fall 2030 course moves to Unscheduled');
  const off = withStart(s, 'Fall', 2026, false);
  eq([reg(off).length, reg(off).at(-1)], [8, '2030-Spring'], 'GG off: back to 8 semesters');
  // A semester the user added (beyond the 8-semester default) is kept across toggles.
  const added = { ...off, terms: [...off.terms, nextRegularTerm(off.terms)] };
  eq(reg(added).at(-1), '2030-Fall', 'user can add a 9th semester');
  eq(reg(withStart(added, 'Spring', 2027, true)).length, 8, 'added semester kept when GG turned on');
  eq(reg(withStart(withStart(added, 'Spring', 2027, true), 'Fall', 2026, false)).length, 9, 'added semester kept when GG turned off');
  // A plan saved with GG and the old 8 semesters (empty Fall 2030) loses only that empty term.
  const legacy: AppState = { ...defaultState(), globalGateway: true, startSeason: 'Spring', startYear: 2027, terms: generateTerms('Spring', 2027, 8) };
  eq(reg(migrate(legacy)).at(-1), '2030-Spring', 'migrate: empty Fall 2030 dropped');
  const legacyBusy = { ...legacy, planned: [{ uid: 'q', code: 'CAS EC 101', termId: '2030-Fall' }] };
  eq(reg(migrate(legacyBusy)).length, 8, 'migrate: Fall 2030 with courses kept');
  eq(migrate(defaultState()), defaultState(), 'migrate: non-GG untouched');
  eq(reg(withStart(migrate(legacy), 'Fall', 2026, false)).length, 8, 'migrated legacy GG plan turned off: 8 semesters');
  // CGS (not Global Gateway) keeps 8 semesters.
  eq(reg(enableCgs(defaultState())).length, 8, 'CGS: 8 semesters');
}

// ---------------- default start / CGS ----------------
{
  const d = defaultState();
  eq([d.startSeason, d.startYear, d.globalGateway, d.cgs], ['Fall', 2026, false, false], 'default start Fall 2026');
  eq(sortTerms(d.terms)[0].id, '2026-Fall', 'default first term');
}
{
  let s = defaultState();
  s.planned.push({ uid: 'mine', code: 'CAS EC 101', termId: '2026-Fall' });
  s = withStart(s, 'Spring', 2027, true);
  s = enableCgs(s);
  const T = sortTerms(s.terms).map((t) => t.id);
  eq([s.cgs, s.globalGateway, s.startSeason, s.startYear], [true, false, 'Spring', 2027], 'CGS: Spring 2027 start, GG off');
  eq(T.slice(0, 5), ['2027-Spring', '2027-Summer1', '2027-Fall', '2028-Spring', '2028-Fall'], 'CGS: summer term added');
  eq(T.filter((t) => !t.includes('Summer')).length, 8, 'CGS: eight semesters');
  const where = (code: string) => s.planned.find((p) => p.code === code)?.termId;
  eq(['CGS RH 103', 'CGS HU 103', 'CGS SS 103'].map(where), ['2027-Spring', '2027-Spring', '2027-Spring'], 'CGS: first-term courses');
  eq(['CGS RH 104E', 'CGS HU 104E', 'CGS SS 104E'].map(where), ['2027-Summer1', '2027-Summer1', '2027-Summer1'], 'CGS: summer courses');
  eq([where('CGS NS 201'), where('CGS NS 202')], ['2027-Fall', '2028-Spring'], 'CGS: sophomore science');
  eq(s.planned.filter((p) => p.auto === 'cgs').length, 8, 'CGS: 8 courses added');
  eq(where('CAS EC 101'), UNSCHEDULED, 'CGS: Fall 2026 course moved to unscheduled');

  const b = buildItems(s);
  const termCr = (id: string) => b.effective.filter((i) => i.termLabel === id).reduce((a, i) => a + i.credits, 0);
  eq([termCr('Spring 2027'), termCr('Summer 1 2027')], [14, 14], 'CGS: 4+5+5 units per first-year term');
  eq(getCourse('CGS HU 104', s).credits, 5, 'CGS: non-E summer code is 5 units');

  const r = auditProgram(s.programs.find((p) => p.programId === 'cgs-core')!, s, b)!;
  eq([r.done, r.total], [9, 15], 'CGS card: required done + 1 elective; second HU/SS picks open');
  const labelFill = (re: RegExp) => r.sections.flatMap((x) => x.reqs).find((rr) => re.test(rr.req.label))!;
  eq(labelFill(/Two of CGS HU/).filled.map((i) => i.code), ['CGS HU 103'], 'CGS: HU 103 counts as one of two HU picks');
  eq(labelFill(/20 elective units/).filled.map((i) => i.code), ['CAS EC 101'], 'CGS: non-CGS course counts as elective');

  const h = hubAudit(s, b);
  eq(h.reqs.find((x) => x.req.id === 'FYW')!.fills.map((f) => f.item.code), ['CGS RH 104E'], 'CGS: RH 104 fills FYW');
  ok(!warnings(s, b).some((w) => /CGS/.test(w)), 'CGS: no warnings when consistent');

  // RH 104 stands in for WR 120 in prerequisites.
  const s2 = { ...s, planned: [...s.planned, { uid: 'w', code: 'CAS WR 151', termId: '2027-Fall' }] };
  const b2 = buildItems(s2);
  eq(prereqReport(getCourse('CAS WR 151', s2), b2.all.find((i) => i.plannedUid === 'w')!.termIndex, b2).status, 'ok', 'CGS: RH 104 satisfies WR 120 prereq');

  // Idempotent.
  const again = enableCgs(s);
  eq([again.planned.length, again.programs.length, again.terms.length], [s.planned.length, s.programs.length, s.terms.length], 'CGS: enabling twice adds nothing');

  // Summer 2 moves only CGS summer courses; a term with other courses stays.
  let s3 = { ...s, planned: [...s.planned, { uid: 'x', code: 'CAS PS 101', termId: '2027-Summer1' }] };
  s3 = setCgsSummer(s3, 'Summer 2');
  eq(s3.planned.filter((p) => p.termId === '2027-Summer2').map((p) => p.code).sort(), ['CGS HU 104E', 'CGS RH 104E', 'CGS SS 104E'], 'CGS: summer courses moved to Summer 2');
  ok(s3.terms.some((t) => t.id === '2027-Summer1'), 'CGS: Summer 1 kept while it has other courses');
  const s4 = setCgsSummer(s, 'Summer 2');
  ok(!s4.terms.some((t) => t.id === '2027-Summer1') && s4.terms.some((t) => t.id === '2027-Summer2'), 'CGS: empty Summer 1 removed');
  eq(setCgsSummer(s4, 'Summer 1').terms.map((t) => t.id).sort(), s.terms.map((t) => t.id).sort(), 'CGS: switch back restores Summer 1');

  // Off: removes what it added, keeps the user's course, back to Fall 2026.
  const off = disableCgs(s4);
  eq([off.cgs, off.startSeason, off.startYear], [false, 'Fall', 2026], 'CGS off: Fall 2026');
  eq(off.planned.map((p) => p.code), ['CAS EC 101'], 'CGS off: only user course left');
  ok(!off.programs.some((p) => p.programId === 'cgs-core') && !off.terms.some((t) => t.season.startsWith('Summer')), 'CGS off: card and summer removed');

  // Already-planned courses (incl. the non-E alternative) aren't added twice.
  const pre = defaultState();
  pre.planned.push({ uid: 'a', code: 'CGS HU 104', termId: UNSCHEDULED }, { uid: 'b', code: 'CGS NS 201', termId: UNSCHEDULED });
  const en = enableCgs(pre);
  eq([en.planned.filter((p) => /HU 104/.test(p.code)).length, en.planned.filter((p) => p.code === 'CGS NS 201').length], [1, 1], 'CGS: no duplicates of planned courses');

  // Wrong start season is warned.
  const bad = withStart(s, 'Fall', 2027, false);
  ok(warnings(bad, buildItems(bad)).some((w) => /CGS starts in January/.test(w)), 'CGS: fall start warned');
}

// ---------------- program names ----------------
{
  eq(programLabel({ name: 'BA in Computer Science', kind: 'major' }), 'Computer Science (BA)', 'name: BA in X');
  eq(programLabel({ name: 'BS in Data Science', kind: 'major' }), 'Data Science (BS)', 'name: BS in X');
  eq(programLabel({ name: 'Questrom BSBA (Business Administration)', kind: 'major' }), 'Business Administration (BSBA)', 'name: BSBA');
  eq(programLabel({ name: 'Minor in Chemistry', kind: 'minor' }), 'Chemistry minor', 'name: minor');
  eq(pickerLabel({ name: 'Minor in Chemistry', kind: 'minor' }), 'Chemistry', 'picker: minor');
  eq(splitProgramName({ name: 'Bachelor of Science in Nursing', kind: 'major' }), { subject: 'Nursing', degree: 'BS' }, 'name: Bachelor of Science');
  // Every major gets a degree suffix and a non-empty subject.
  const noDegree = MAJORS.filter((p) => !splitProgramName(p).degree).map((p) => p.name);
  eq(noDegree, [], 'every major name has a degree');
  ok(MAJORS.some((p) => p.school === 'CAS' && /^Computer Science \(BA\)$/.test(programLabel(p))), 'CS BA is offered');
}

// ---------------- courses to place / unplanning ----------------
{
  const s = plan([['CAS MA 123', 0]], { programs: [{ uid: 'm', programId: 'cas-econ-ba', choices: {} }] });
  const b = buildItems(s);
  const g = coursesToPlace(auditAll(s, b), b)[0];
  ok(g.core.some((c) => c.main[0] === 'CAS EC 101' && c.alts.includes('QST BE 101')), 'place: Econ BA lists EC 101 (or BE 101) as required');
  ok(!placeableCodes([g]).has('CAS MA 123'), 'place: planned course not offered again');

  // Dragging a required course out removes it, so it reappears in the panel.
  const s2 = plan([['CAS EC 101', 0], ['CAS WR 120', 0]], { programs: [{ uid: 'm', programId: 'cas-econ-ba', choices: {} }] });
  const out = unplanCourse(s2, 'u0');
  eq(out.planned.map((p) => p.code), ['CAS WR 120'], 'unplan: required course removed from plan');
  const b2 = buildItems(out);
  ok(placeableCodes(coursesToPlace(auditAll(out, b2), b2)).has('CAS EC 101'), 'unplan: required course back in panel');
  // A course no program needs goes to the wishlist instead.
  const out2 = unplanCourse(s2, 'u1');
  eq(out2.planned.map((p) => [p.code, p.termId]), [['CAS EC 101', s2.planned[0].termId], ['CAS WR 120', UNSCHEDULED]], 'unplan: other course to wishlist');
}

// ---------------- data integrity ----------------
{
  const missing = new Set<string>();
  for (const p of Object.values(ALL_PROGRAMS)) if (!p.auto) for (const s of p.sections) for (const r of s.reqs) for (const o of r.options ?? []) if (!CATALOG[o]) missing.add(o);
  eq([...missing], [], 'hand-verified programs only name catalog courses');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
