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

import { CATALOG, CATALOG_LIST } from '../data/courses';
import type { AppState, Course } from '../types';

const QST_DEPTS = new Set(['AC', 'BA', 'BE', 'FE', 'IM', 'IS', 'LA', 'MK', 'MO', 'OM', 'SI', 'SM', 'XP', 'ES', 'QM', 'PL', 'HM']);
const CDS_DEPTS = new Set(['DS']);
const ENG_DEPTS = new Set(['EK', 'ME', 'EC_ENG', 'BE_ENG']);

/** "qst mk-2tr" -> "QST MK 2TR", "ma123" -> "MA 123". */
const SCHOOLS = 'CAS|CDS|CFA|CGS|COM|ENG|KHC|MET|QST|SAR|SHA|WED|SPH|SSW|HUB|GMS|STH|LAW';

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[-_/.]+/g, ' ')
    .replace(/([A-Z])(\d{3}|\dTR)/g, '$1 $2')
    .replace(new RegExp(`^(${SCHOOLS})([A-Z]{2}) `), '$1 $2 ') // "CASMA 123" -> "CAS MA 123"
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedCode {
  school: string;
  dept: string;
  prefix: string; // "CAS MA"
  num: number | null;
  tr: boolean;
}

export function parseCode(code: string): ParsedCode {
  const parts = code.split(' ');
  const school = parts[0] ?? '';
  const dept = parts[1] ?? '';
  const n = parts[2] ?? '';
  let num: number | null = null;
  let tr = false;
  const trm = /^(\d)TR$/.exec(n);
  if (trm) {
    // Generic transfer credit at a given level, e.g. 2TR ~ "200-level".
    num = Number(trm[1]) * 100 + 50;
    tr = true;
  } else {
    const m = /^(\d{3})/.exec(n);
    if (m) num = Number(m[1]);
  }
  return { school, dept, prefix: `${school} ${dept}`, num, tr };
}

/** Best guess of the school for a department code. */
function guessSchool(dept: string): string {
  if (QST_DEPTS.has(dept)) return 'QST';
  if (CDS_DEPTS.has(dept)) return 'CDS';
  if (ENG_DEPTS.has(dept)) return 'ENG';
  return 'CAS';
}

/** Turn whatever the user typed into a canonical course code. */
export function resolveInput(raw: string, state?: AppState): string {
  const n = normalizeCode(raw);
  if (!n) return n;
  if (CATALOG[n] || state?.customCourses[n]) return n;
  const parts = n.split(' ');
  if (parts.length === 2) {
    const suffix = ` ${n}`;
    const all = [...Object.keys(CATALOG), ...Object.keys(state?.customCourses ?? {})];
    const hits = all.filter((c) => c.endsWith(suffix));
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return hits.find((h) => h.startsWith('CAS')) ?? hits[0];
    return `${guessSchool(parts[0])} ${n}`;
  }
  return n;
}

/** Catalog + custom courses + per-course overrides. Unknown codes get a stub. */
export function getCourse(code: string, state: AppState): Course {
  const base: Course =
    state.customCourses[code] ??
    CATALOG[code] ?? {
      code,
      title: code.startsWith('AP ELECTIVE') ? 'General elective credit' : /\dTR$/.test(code) ? 'Transfer credit' : 'Course not in database',
      credits: 4,
      prereqUnknown: true,
      custom: true,
    };
  const ov = state.overrides[code];
  return ov ? { ...base, ...ov, code } : base;
}

export function allKnownCodes(state: AppState): Course[] {
  const map: Record<string, Course> = { ...CATALOG, ...state.customCourses };
  return Object.keys(map)
    .sort()
    .map((c) => getCourse(c, state));
}

/** Rank catalog + custom courses for a search query (code or title words). */
export function searchCourses(query: string, state: AppState, limit = 12): Course[] {
  const q = query.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!q) return [];
  const qc = q.replace(/[\s-]/g, '');
  const words = q.toLowerCase().split(' ').filter(Boolean);
  const pool: Course[] = [...Object.values(state.customCourses), ...CATALOG_LIST];
  const scored: { c: Course; s: number }[] = [];
  for (const c of pool) {
    const cc = c.code.replace(/\s/g, '');
    let s: number | null = null;
    if (cc === qc) s = 0;
    else if (cc.endsWith(qc)) s = 1;
    else if (cc.startsWith(qc)) s = 1.5;
    else if (cc.includes(qc)) s = 2;
    else {
      const t = `${c.code} ${c.title}`.toLowerCase();
      if (words.every((w) => t.includes(w))) s = 3;
    }
    if (s === null) continue;
    if (c.grad) s += 0.5;
    if (!c.code.startsWith('CAS') && !c.code.startsWith('QST')) s += 0.1;
    scored.push({ c, s });
  }
  scored.sort((a, b) => a.s - b.s || a.c.code.localeCompare(b.c.code));
  const seen = new Set<string>();
  const out: Course[] = [];
  for (const { c } of scored) {
    if (seen.has(c.code)) continue;
    seen.add(c.code);
    out.push(getCourse(c.code, state));
    if (out.length >= limit) break;
  }
  return out;
}
