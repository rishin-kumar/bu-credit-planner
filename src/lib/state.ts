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

import { useCallback, useEffect, useState } from 'react';
import type { AppState, Term } from '../types';
import { UNSCHEDULED } from '../types';
import { generateTerms, sortTerms, termKey } from './terms';

const KEY = 'bu-degree-planner:v1';

export const uid = () => Math.random().toString(36).slice(2, 10);

export const GLOBAL_GATEWAY_START = { season: 'Spring' as const, year: 2027 };
export const STANDARD_START = { season: 'Fall' as const, year: 2026 };

export function defaultState(): AppState {
  const start = STANDARD_START;
  return {
    version: 1,
    startSeason: start.season,
    startYear: start.year,
    globalGateway: false,
    cgs: false,
    terms: generateTerms(start.season, start.year, 8),
    planned: [],
    ext: [],
    programs: [],
    overrides: {},
    customCourses: {},
    hubMode: 'firstYear',
  };
}

/**
 * Plans saved before Global Gateway got 7 semesters still end in the fall after graduation. Drop that
 * last semester if it's empty (one with courses is left for the user to decide).
 */
export function migrate(s: AppState): AppState {
  if (!s.globalGateway) return s;
  const regular = sortTerms(s.terms).filter((t) => t.season === 'Fall' || t.season === 'Spring');
  const last = regular[regular.length - 1];
  if (regular.length !== baseSemesters(true) + 1 || !last || s.planned.some((p) => p.termId === last.id)) return s;
  return { ...s, terms: s.terms.filter((t) => t.id !== last.id) };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (s && s.version === 1) return migrate({ ...defaultState(), ...s });
    }
  } catch {
    /* ignore */
  }
  return defaultState();
}

export function useAppState() {
  const [state, setState] = useState<AppState>(load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
  const update = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);
  return [state, update, setState] as const;
}

/**
 * Change the start term and regenerate the 8 regular semesters. Courses keep their
 * term when it still exists; summers are kept when they fall inside the new range;
 * everything else moves to "Unscheduled".
 */
/**
 * Regular (fall/spring) semesters in a default plan. Global Gateway students start in January but graduate
 * with their class (Spring 2030), because the program gives them credit for the fall before. So they get 7.
 */
export const baseSemesters = (globalGateway: boolean) => (globalGateway ? 7 : 8);

export function withStart(s: AppState, season: 'Fall' | 'Spring', year: number, globalGateway: boolean): AppState {
  // Keep semesters the user added ("+ Add semester at end") beyond the current mode's default.
  // (Plans saved before Global Gateway got 7 semesters are fixed up by `migrate` on load.)
  const current = s.terms.filter((t) => t.season === 'Fall' || t.season === 'Spring').length;
  const extra = Math.max(0, current - baseSemesters(s.globalGateway));
  const regularCount = baseSemesters(globalGateway) + extra;
  const regular = generateTerms(season, year, regularCount);
  const first = regular[0];
  const last = regular[regular.length - 1];
  // A summer is kept if it comes after the first semester and no later than the
  // summer right after the last semester's academic year.
  const inRange = (t: Term) => termKey(t) > termKey(first) && t.year <= last.year;
  const summers = s.terms.filter((t) => t.season.startsWith('Summer') && inRange(t));
  const terms = sortTerms([...regular, ...summers]);
  const ids = new Set(terms.map((t) => t.id));
  return {
    ...s,
    startSeason: season,
    startYear: year,
    globalGateway,
    terms,
    planned: s.planned.map((p) => (ids.has(p.termId) ? p : { ...p, termId: UNSCHEDULED })),
  };
}
