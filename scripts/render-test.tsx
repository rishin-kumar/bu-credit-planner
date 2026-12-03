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

// Render every panel (and a course modal per planned course) with server-side React
// to catch runtime errors in the UI: npx tsx scripts/render-test.tsx
import React from 'react'; // classic JSX transform under tsx (scripts/ is outside tsconfig's include)
import { renderToString } from 'react-dom/server';
import { CourseModal } from '../src/components/CourseModal';
import { CreditsPanel } from '../src/components/CreditsPanel';
import { PlannerCtx, type Ctx } from '../src/components/ctx';
import { HubPanel } from '../src/components/HubPanel';
import { Planner } from '../src/components/Planner';
import { Requirements } from '../src/components/Requirements';
import { Sidebar } from '../src/components/Sidebar';
import { AP_EXAMS, buildAPItems } from '../src/data/ap';
import { ALL_PROGRAMS } from '../src/data/programs';
import { auditProgram, buildItems, hubAudit, type ProgramResult } from '../src/lib/audit';
import { defaultState } from '../src/lib/state';
import { enableCgs, setCgsSummer } from '../src/lib/cgs';
import { sortTerms } from '../src/lib/terms';
import type { AppState } from '../src/types';
import { UNSCHEDULED } from '../src/types';

function ctxFor(state: AppState): Ctx {
  const built = buildItems(state);
  const programResults = state.programs
    .map((p) => auditProgram(p, state, built))
    .filter((r): r is ProgramResult => !!r && r.program.kind !== 'concentration');
  const usage = new Map<string, string[]>();
  for (const r of programResults)
    for (const s of r.sections) for (const rr of s.reqs) for (const it of rr.filled) usage.set(it.code, [...(usage.get(it.code) ?? []), rr.req.label]);
  const noop = () => {};
  return { state, update: noop, built, programResults, hub: hubAudit(state, built), usage, openCourse: noop, addCourse: noop, promptAdd: noop };
}

function renderAll(state: AppState, label: string): number {
  const ctx = ctxFor(state);
  let errors = 0;
  const parts: [string, JSX.Element][] = [
    ['Sidebar', <Sidebar />],
    ['Planner', <Planner />],
    ['Requirements', <Requirements />],
    ['HubPanel', <HubPanel />],
    ['CreditsPanel', <CreditsPanel />],
    ...state.planned.map((p): [string, JSX.Element] => [`Modal ${p.code}`, <CourseModal target={{ code: p.code, plannedUid: p.uid }} onClose={() => {}} />]),
    ['Create modal', <CourseModal target={{ code: 'ZZZ AA 101', createInTerm: state.terms[0].id }} onClose={() => {}} />],
  ];
  for (const [name, el] of parts) {
    try {
      renderToString(<PlannerCtx.Provider value={ctx}>{el}</PlannerCtx.Provider>);
    } catch (e) {
      errors++;
      console.log(`✗ ${label} / ${name}: ${(e as Error).message}`);
    }
  }
  return errors;
}

const base = defaultState();
const T = sortTerms(base.terms);
const codes = ['CAS WR 120', 'CAS EC 101', 'CAS MA 123', 'CAS CH 101', 'CAS MA 124', 'CAS EC 102', 'QST SM 131', 'CAS CH 102',
  'CAS MA 225', 'CAS EC 201', 'QST FE 223', 'QST FE 445', 'CAS WS 310E', 'ZZZ AA 300', 'CAS MA 242', 'QST MK 2TR'];
base.planned = codes.map((code, i) => ({ uid: `u${i}`, code, termId: i === codes.length - 1 ? UNSCHEDULED : T[i % T.length].id }));
base.planned.push({ uid: 'dup', code: 'CAS MA 123', termId: T[3].id });
base.customCourses['ZZZ AA 300'] = { code: 'ZZZ AA 300', title: 'Custom', credits: 4, prereq: 'CAS MA 999 &', hub: ['CRT'], custom: true };
base.overrides['CAS EC 201'] = { prereq: 'CAS EC 101 | (CAS MA 123', hub: [] };
for (const exam of AP_EXAMS.slice(0, 6)) {
  const o = exam.outcomes[exam.outcomes.length - 1];
  base.ext.push({ uid: exam.exam, kind: 'AP', label: exam.exam, exam: exam.exam, score: o.scores[0], items: buildAPItems(o.bundles[0], []) });
}
base.ext.push({ uid: 'tr', kind: 'Transfer', label: 'MK', original: 'QST MK 2TR', items: [{ code: 'QST MK 2TR', credits: 4, hub: [] }] });

let errors = renderAll(defaultState(), 'empty state');
errors += renderAll(enableCgs(base), 'CGS on');
errors += renderAll(setCgsSummer(enableCgs(base), 'Summer 2'), 'CGS summer 2');
errors += renderAll({ ...base, hubMode: 'transfer' }, 'transfer hub');
// Every program, one at a time, with every value of each choice.
for (const p of Object.values(ALL_PROGRAMS)) {
  const variants: Record<string, string>[] = [{}];
  for (const c of p.choices ?? []) for (const o of c.options) variants.push({ [c.id]: o.id });
  const extra = p.kind === 'concentration' ? [{ uid: 'b', programId: 'qst-bsba', choices: {} }] : [];
  for (const choices of variants) errors += renderAll({ ...base, programs: [...extra, { uid: 'p', programId: p.id, choices }] }, p.id);
}
console.log(errors ? `${errors} render errors` : `All panels render for ${Object.keys(ALL_PROGRAMS).length} programs`);
if (errors) process.exit(1);
