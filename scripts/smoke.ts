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

// Smoke test of the audit engine: npx tsx scripts/smoke.ts
import { buildItems, auditProgram, hubAudit, prereqReport, warnings, creditTarget } from '../src/lib/audit';
import { defaultState, withStart } from '../src/lib/state';
import { getCourse, normalizeCode, resolveInput } from '../src/lib/codes';
import { AP_EXAMS, buildAPItems, findOutcome } from '../src/data/ap';
import { sortTerms } from '../src/lib/terms';
import type { AppState } from '../src/types';

let s: AppState = defaultState();
const T = sortTerms(s.terms).map((t) => t.id);
console.log('terms', T.join(', '));

const ap = (exam: string, score: number) => {
  const e = AP_EXAMS.find((x) => x.exam === exam)!;
  const o = findOutcome(e, score)!;
  return { uid: exam, kind: 'AP' as const, label: exam, exam, score, items: buildAPItems(o.bundles[0], []) };
};
s.ext.push(ap('Calculus BC', 5), ap('Economics: Micro', 5), ap('United States History', 5));
s.ext.push({ uid: 't1', kind: 'Transfer', label: 'MK', original: 'QST MK 2TR', items: [{ code: normalizeCode('qst mk-2tr'), credits: 4, hub: [] }] });

const add = (code: string, ti: number) => s.planned.push({ uid: code + ti, code: resolveInput(code, s), termId: T[ti] });
['WR 120', 'EC 102', 'MA 225', 'SM 131'].forEach((c) => add(c, 0));
['MA 242', 'EC 221', 'CS 111', 'AC 221'].forEach((c) => add(c, 1));
['EC 222', 'EC 223', 'MA 581', 'BA 221'].forEach((c) => add(c, 2));
['EC 224', 'MA 569', 'FE 223', 'EC 401'].forEach((c) => add(c, 3));
add('FE 445', 4); // prereq XP 298 missing -> red
add('MA 512', 2); // MA 511 later -> amber
add('MA 511', 5);

s.programs = [
  { uid: 'a', programId: 'cas-econ-math-ba', choices: {} },
  { uid: 'b', programId: 'qst-bsba', choices: {} },
  { uid: 'c', programId: 'qst-conc-finance', choices: {} },
  { uid: 'd', programId: 'minor-math', choices: {} },
];
const built = buildItems(s);
for (const p of s.planned) {
  const it = built.all.find((i) => i.plannedUid === p.uid)!;
  const r = prereqReport(getCourse(p.code, s), it.termIndex, built);
  console.log(p.code.padEnd(12), it.termLabel.padEnd(12), r.status, r.atoms.filter(a=>a.status!=='ok').map((a) => `${a.code}:${a.status}`).join(' '), r.standing ? `standing ${r.standing.have}/${r.standing.need}` : '');
}
for (const sel of s.programs) {
  const r = auditProgram(sel, s, built);
  if (!r || r.program.kind === 'concentration') continue;
  console.log(`\n== ${r.program.name}: ${r.done}/${r.total}`);
  for (const sec of r.sections) for (const rr of sec.reqs) console.log(`  [${rr.filled.length}/${rr.need}] ${rr.req.label}: ${rr.filled.map((i) => i.code).join(', ')}`);
}
const h = hubAudit(s, built);
console.log(`\nHub ${h.done}/${h.total}`);
for (const r of h.reqs) console.log(`  ${r.req.id} ${r.fills.length}/${r.req.count} ${r.fills.map((f) => f.item.code).join(', ')}`);
console.log('warnings', warnings(s, built));
console.log('target', creditTarget(s));
s = withStart(s, 'Fall', 2026, false);
console.log('after toggling GG off:', sortTerms(s.terms).map((t) => t.id).join(', '), 'unscheduled:', s.planned.filter(p=>p.termId==='unscheduled').length);
