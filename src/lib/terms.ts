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

import type { Season, Term } from '../types';

const SEASON_IDX: Record<Season, number> = { Spring: 0, 'Summer 1': 1, 'Summer 2': 2, Fall: 3 };

export const termId = (season: Season, year: number) => `${year}-${season.replace(' ', '')}`;
export const makeTerm = (season: Season, year: number): Term => ({ id: termId(season, year), season, year });
export const termLabel = (t: Term) => `${t.season} ${t.year}`;
export const termKey = (t: Term) => t.year * 10 + SEASON_IDX[t.season];

export function sortTerms(terms: Term[]): Term[] {
  return [...terms].sort((a, b) => termKey(a) - termKey(b));
}

/** Generate `count` consecutive fall/spring semesters starting at the given term. */
export function generateTerms(startSeason: 'Fall' | 'Spring', startYear: number, count = 8): Term[] {
  const out: Term[] = [];
  let season: 'Fall' | 'Spring' = startSeason;
  let year = startYear;
  for (let i = 0; i < count; i++) {
    out.push(makeTerm(season, year));
    if (season === 'Fall') {
      season = 'Spring';
      year += 1;
    } else season = 'Fall';
  }
  return out;
}

/** The next regular semester after the last regular semester in the list. */
export function nextRegularTerm(terms: Term[]): Term {
  const regular = sortTerms(terms).filter((t) => t.season === 'Fall' || t.season === 'Spring');
  const last = regular[regular.length - 1];
  if (!last) return makeTerm('Fall', new Date().getFullYear());
  return last.season === 'Fall' ? makeTerm('Spring', last.year + 1) : makeTerm('Fall', last.year);
}

/** Expected graduation = last regular semester in the plan. */
export function graduationTerm(terms: Term[]): Term | undefined {
  const regular = sortTerms(terms).filter((t) => t.season === 'Fall' || t.season === 'Spring');
  return regular[regular.length - 1];
}
