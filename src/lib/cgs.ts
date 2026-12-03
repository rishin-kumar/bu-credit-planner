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

import { CGS_ID } from '../data/programs';
import type { AppState, PlannedCourse, Term } from '../types';
import { STANDARD_START, uid, withStart } from './state';
import { makeTerm, sortTerms } from './terms';

/*
 * College of General Studies (sources in data/programs.ts → CGS_PROGRAM):
 *  - Term 1: Spring (January start), Boston: RH 103, HU 103, SS 103 (+ elective)
 *  - Term 2: six-week summer term (London Summer 1 or 2, or Boston Summer 1): RH 104, HU 104, SS 104
 *  - Sophomore fall: NS 201 (+ HU/SS 201 if chosen); sophomore spring: NS 202 (+ HU/SS 202 if chosen)
 * Only the courses every CGS student registers for are added. The choice of 2 of HU 103/201/202 and
 * 2 of SS 103/201/202 is left to the student (HU/SS 103 are the standard first-term courses).
 */
export const CGS_START = { season: 'Spring' as const, year: 2027 };

type Slot = 'first' | 'summer' | 'sophFall' | 'sophSpring';
export const CGS_COURSES: { code: string; slot: Slot; alt?: string }[] = [
  { code: 'CGS RH 103', slot: 'first' },
  { code: 'CGS HU 103', slot: 'first' },
  { code: 'CGS SS 103', slot: 'first' },
  { code: 'CGS RH 104E', slot: 'summer', alt: 'CGS RH 104' },
  { code: 'CGS HU 104E', slot: 'summer', alt: 'CGS HU 104' },
  { code: 'CGS SS 104E', slot: 'summer', alt: 'CGS SS 104' },
  { code: 'CGS NS 201', slot: 'sophFall' },
  { code: 'CGS NS 202', slot: 'sophSpring' },
];

/** Turn CGS on: January start, the summer term, the CGS requirements card, and the required courses. */
export function enableCgs(s: AppState, summer: 'Summer 1' | 'Summer 2' = s.cgsSummer ?? 'Summer 1'): AppState {
  let n = withStart(s, CGS_START.season, CGS_START.year, false);
  const summerTerm = makeTerm(summer, CGS_START.year);
  if (!n.terms.some((t) => t.id === summerTerm.id)) n = { ...n, terms: sortTerms([...n.terms, summerTerm]) };

  const regular = sortTerms(n.terms).filter((t) => t.season === 'Fall' || t.season === 'Spring');
  const termFor: Record<Slot, Term> = { first: regular[0], summer: summerTerm, sophFall: regular[1], sophSpring: regular[2] };
  const have = new Set(n.planned.map((p) => p.code));
  const added: PlannedCourse[] = CGS_COURSES.filter((c) => !have.has(c.code) && !(c.alt && have.has(c.alt))).map((c) => ({
    uid: uid(),
    code: c.code,
    termId: termFor[c.slot].id,
    auto: 'cgs',
  }));

  return {
    ...n,
    cgs: true,
    cgsSummer: summer,
    planned: [...n.planned, ...added],
    programs: n.programs.some((p) => p.programId === CGS_ID) ? n.programs : [...n.programs, { uid: uid(), programId: CGS_ID, choices: {} }],
  };
}

/** Turn CGS off: remove what enableCgs added (the auto-added courses, an emptied summer term, the card). */
export function disableCgs(s: AppState): AppState {
  const planned = s.planned.filter((p) => p.auto !== 'cgs');
  const summerId = makeTerm(s.cgsSummer ?? 'Summer 1', CGS_START.year).id;
  const terms = planned.some((p) => p.termId === summerId) ? s.terms : s.terms.filter((t) => t.id !== summerId);
  const n = { ...s, cgs: false, planned, terms, programs: s.programs.filter((p) => p.programId !== CGS_ID) };
  return withStart(n, STANDARD_START.season, STANDARD_START.year, false);
}

/**
 * Move the CGS summer courses between Summer 1 and Summer 2. Other courses stay put; the old
 * summer term is removed only if nothing is left in it.
 */
export function setCgsSummer(s: AppState, summer: 'Summer 1' | 'Summer 2'): AppState {
  const from = makeTerm(s.cgsSummer ?? 'Summer 1', CGS_START.year);
  const to = makeTerm(summer, CGS_START.year);
  if (from.id === to.id) return { ...s, cgsSummer: summer };
  const summerCodes = new Set(CGS_COURSES.filter((c) => c.slot === 'summer').flatMap((c) => [c.code, c.alt ?? c.code]));
  const planned = s.planned.map((p) => (p.termId === from.id && summerCodes.has(p.code) ? { ...p, termId: to.id } : p));
  let terms = s.terms.some((t) => t.id === to.id) ? s.terms : [...s.terms, to];
  if (!planned.some((p) => p.termId === from.id)) terms = terms.filter((t) => t.id !== from.id);
  return { ...s, cgsSummer: summer, terms: sortTerms(terms), planned };
}

/** Courses enableCgs would remove on disable (for the confirmation prompt). */
export const cgsAutoCount = (s: AppState) => s.planned.filter((p) => p.auto === 'cgs').length;
