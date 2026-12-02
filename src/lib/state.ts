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

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (s && s.version === 1) return { ...defaultState(), ...s };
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
export function withStart(s: AppState, season: 'Fall' | 'Spring', year: number, globalGateway: boolean): AppState {
  const regularCount = Math.max(8, s.terms.filter((t) => t.season === 'Fall' || t.season === 'Spring').length);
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
