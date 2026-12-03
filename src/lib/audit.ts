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

import { PREREQ_EQUIVALENTS } from '../data/courses';
import { HUB_FIRST_YEAR, HUB_TRANSFER } from '../data/hub';
import { ALL_PROGRAMS, BSBA_ID } from '../data/programs';
import type { AppState, Course, HubArea, HubReq, Match, Program, Req, Section, SelectedProgram } from '../types';
import { UNSCHEDULED } from '../types';
import { getCourse, parseCode } from './codes';
import { evalPrereq, parsePrereq, type AtomResult } from './prereq';
import { sortTerms, termLabel } from './terms';

export const PRE_BU_INDEX = -1;
export const UNSCHEDULED_INDEX = 9999;

export interface Item {
  key: string;
  code: string;
  title: string;
  credits: number;
  termIndex: number;
  termLabel: string;
  source: 'plan' | 'AP' | 'Transfer' | 'Other';
  hub: HubArea[];
  hubKnown: boolean;
  plannedUid?: string;
  extUid?: string;
}

/** Codes that may legitimately appear more than once (generic credit, directed study). */
const isRepeatable = (code: string) => /\dTR$/.test(code) || code.startsWith('AP ELECTIVE') || / \d98$/.test(code);

export interface Built {
  all: Item[];
  /** De-duplicated: one item per non-repeatable code (the earliest). */
  effective: Item[];
  duplicates: { code: string; items: Item[] }[];
}

export function buildItems(state: AppState): Built {
  const terms = sortTerms(state.terms);
  const idx = new Map(terms.map((t, i) => [t.id, i]));
  const labels = new Map(terms.map((t) => [t.id, termLabel(t)]));
  const all: Item[] = [];

  for (const e of state.ext) {
    e.items.forEach((it, i) => {
      all.push({
        key: `${e.uid}:${i}`,
        code: it.code,
        title: it.title ?? getCourse(it.code, state).title,
        credits: it.credits,
        termIndex: PRE_BU_INDEX,
        termLabel: e.kind === 'AP' ? `AP: ${e.exam ?? e.label}` : `${e.kind}: ${e.original ?? e.label}`,
        source: e.kind,
        hub: it.hub,
        hubKnown: true,
        extUid: e.uid,
      });
    });
  }
  for (const p of state.planned) {
    const c = getCourse(p.code, state);
    const ti = p.termId === UNSCHEDULED ? UNSCHEDULED_INDEX : idx.get(p.termId) ?? UNSCHEDULED_INDEX;
    all.push({
      key: p.uid,
      code: p.code,
      title: c.title,
      credits: c.credits,
      termIndex: ti,
      termLabel: ti === UNSCHEDULED_INDEX ? 'Unscheduled' : labels.get(p.termId) ?? '?',
      source: 'plan',
      hub: c.hub ?? [],
      hubKnown: c.hub !== undefined,
      plannedUid: p.uid,
    });
  }
  all.sort((a, b) => a.termIndex - b.termIndex);

  const seen = new Map<string, Item[]>();
  const effective: Item[] = [];
  for (const it of all) {
    if (isRepeatable(it.code)) {
      effective.push(it);
      continue;
    }
    const list = seen.get(it.code);
    if (list) list.push(it);
    else {
      seen.set(it.code, [it]);
      effective.push(it);
    }
  }
  const duplicates = [...seen.entries()].filter(([, v]) => v.length > 1).map(([code, items]) => ({ code, items }));
  return { all, effective, duplicates };
}

// ---------------------------------------------------------------------------
// Prerequisites
// ---------------------------------------------------------------------------

export type ChipStatus = 'ok' | 'late' | 'missing' | 'unknown' | 'unscheduled';

export interface PrereqReport {
  status: ChipStatus;
  atoms: AtomResult[];
  standing?: { need: number; have: number; label: string };
  creditsBefore: number;
}

const STANDING: Record<2 | 3 | 4, { need: number; label: string }> = {
  2: { need: 32, label: 'sophomore' },
  3: { need: 64, label: 'junior' },
  4: { need: 96, label: 'senior' },
};

export function prereqReport(course: Course, termIndex: number, built: Built): PrereqReport {
  const creditsBefore = built.effective.filter((i) => i.termIndex < termIndex).reduce((s, i) => s + i.credits, 0);
  if (termIndex === UNSCHEDULED_INDEX) return { status: 'unscheduled', atoms: [], creditsBefore };

  const node = parsePrereq(course.prereq);
  let status: ChipStatus = 'ok';
  let atoms: AtomResult[] = [];
  if (node) {
    const r = evalPrereq(node, (code, concurrent) => {
      const sat = new Set([code, ...(PREREQ_EQUIVALENTS[code] ?? [])]);
      const hits = built.all.filter((i) => sat.has(i.code));
      const before = hits.find((i) => i.termIndex < termIndex || (concurrent && i.termIndex <= termIndex));
      if (before) return { status: 'ok', where: before.termLabel };
      if (hits.length) return { status: 'late', where: hits[0].termLabel };
      return { status: 'missing' };
    });
    status = r.status;
    atoms = r.atoms;
  } else if (course.prereqUnknown) {
    status = 'unknown';
  }

  let standing: PrereqReport['standing'];
  if (course.standing) {
    const s = STANDING[course.standing];
    standing = { need: s.need, have: creditsBefore, label: s.label };
    if (creditsBefore < s.need && status === 'ok') status = 'late';
  }
  return { status, atoms, standing, creditsBefore };
}

// ---------------------------------------------------------------------------
// Program requirements (bipartite matching of courses to requirement slots)
// ---------------------------------------------------------------------------

export function matchesPattern(m: Match, code: string): boolean {
  if (m.exclude?.includes(code)) return false;
  if (m.any) return true;
  const p = parseCode(code);
  if (m.notPrefixes && m.notPrefixes.some((x) => p.school === x || p.prefix === x)) return false;
  if (m.prefixes && !m.prefixes.includes(p.prefix)) return false;
  if (m.min != null || m.max != null) {
    if (p.num == null) return false;
    if (m.min != null && p.num < m.min) return false;
    if (m.max != null && p.num > m.max) return false;
  }
  return true;
}

export function reqAccepts(r: Req, code: string): boolean {
  if (r.options?.includes(code)) return true;
  if (r.match) return matchesPattern(r.match, code);
  return false;
}

export interface ReqResult {
  req: Req;
  filled: Item[];
  need: number;
}
export interface SectionResult {
  title: string;
  reqs: ReqResult[];
}
export interface ProgramResult {
  sel: SelectedProgram;
  program: Program;
  sections: SectionResult[];
  done: number;
  total: number;
  concentrations: Program[];
}

function sectionActive(s: Section, choices: Record<string, string>): boolean {
  if (!s.when) return true;
  return Object.entries(s.when).every(([k, v]) => (Array.isArray(v) ? v.includes(choices[k]) : choices[k] === v));
}

export function defaultChoices(p: Program): Record<string, string> {
  return Object.fromEntries((p.choices ?? []).map((c) => [c.id, c.options[0].id]));
}

function matchSlots(sections: SectionResult[], pool: Item[]) {
  type Slot = { rr: ReqResult };
  const slots: Slot[] = [];
  for (const s of sections) for (const rr of s.reqs) for (let k = 0; k < rr.need; k++) slots.push({ rr });

  const adj: number[][] = slots.map((s) =>
    pool.map((it, j) => (reqAccepts(s.rr.req, it.code) ? j : -1)).filter((j) => j >= 0),
  );
  const itemToSlot = new Array<number>(pool.length).fill(-1);

  const tryKuhn = (v: number, seen: boolean[]): boolean => {
    for (const j of adj[v]) {
      if (seen[j]) continue;
      seen[j] = true;
      if (itemToSlot[j] === -1 || tryKuhn(itemToSlot[j], seen)) {
        itemToSlot[j] = v;
        return true;
      }
    }
    return false;
  };
  for (let v = 0; v < slots.length; v++) tryKuhn(v, new Array(pool.length).fill(false));

  itemToSlot.forEach((v, j) => {
    if (v >= 0) slots[v].rr.filled.push(pool[j]);
  });
  for (const s of sections) for (const rr of s.reqs) rr.filled.sort((a, b) => a.termIndex - b.termIndex);
}

export function auditProgram(sel: SelectedProgram, state: AppState, built: Built): ProgramResult | null {
  const program = ALL_PROGRAMS[sel.programId];
  if (!program) return null;
  const choices = { ...defaultChoices(program), ...sel.choices };

  // A BSBA audit includes the chosen concentration(s) so a course can't count twice
  // (core, concentration, and electives share one pool).
  const concentrations =
    program.id === BSBA_ID
      ? state.programs
          .map((p) => ALL_PROGRAMS[p.programId])
          .filter((p): p is Program => !!p && p.kind === 'concentration')
      : [];

  let sections: Section[] = program.sections.filter((s) => sectionActive(s, choices));
  if (concentrations.length) {
    const idx = sections.findIndex((s) => s.title === 'Electives');
    const concSecs = concentrations.flatMap((c) => c.sections);
    sections = idx >= 0 ? [...sections.slice(0, idx), ...concSecs, ...sections.slice(idx)] : [...sections, ...concSecs];
  }

  const results: SectionResult[] = sections.map((s) => ({
    title: s.title,
    reqs: s.reqs.map((r) => ({ req: r, filled: [], need: r.count ?? 1 })),
  }));

  // Exclusive groups: only the earliest course in each group is available.
  let pool = built.effective;
  for (const group of [...(program.exclusive ?? []), ...concentrations.flatMap((c) => c.exclusive ?? [])]) {
    const inGroup = pool.filter((i) => group.includes(i.code));
    if (inGroup.length > 1) {
      const keep = inGroup[0];
      pool = pool.filter((i) => !group.includes(i.code) || i === keep);
    }
  }
  matchSlots(results, pool);

  let done = 0;
  let total = 0;
  for (const s of results)
    for (const rr of s.reqs) {
      total += rr.need;
      done += Math.min(rr.need, rr.filled.length);
    }
  return { sel, program, sections: results, done, total, concentrations };
}

// ---------------------------------------------------------------------------
// Hub
// ---------------------------------------------------------------------------

export interface HubResult {
  reqs: { req: HubReq; fills: { item: Item; area: HubArea }[] }[];
  overflow: { item: Item; area: HubArea }[];
  done: number;
  total: number;
  unknownCourses: Item[];
}

export function hubAudit(state: AppState, built: Built): HubResult {
  const defs = state.hubMode === 'transfer' ? HUB_TRANSFER : HUB_FIRST_YEAR;
  const reqs = defs.map((req) => ({ req, fills: [] as { item: Item; area: HubArea }[] }));
  const overflow: { item: Item; area: HubArea }[] = [];
  for (const item of built.effective) {
    for (const area of item.hub) {
      const slot = reqs.find((r) => r.req.areas.includes(area) && r.fills.length < r.req.count);
      if (slot) slot.fills.push({ item, area });
      else overflow.push({ item, area });
    }
  }
  const total = defs.reduce((s, r) => s + r.count, 0);
  const done = reqs.reduce((s, r) => s + Math.min(r.fills.length, r.req.count), 0);
  const unknownCourses = built.effective.filter((i) => i.source === 'plan' && !i.hubKnown);
  return { reqs, overflow, done, total, unknownCourses };
}

// ---------------------------------------------------------------------------
// Credits & warnings
// ---------------------------------------------------------------------------

export function creditTarget(state: AppState): { target: number; reason: string } {
  if (state.creditTargetOverride) return { target: state.creditTargetOverride, reason: 'Custom target' };
  const majors = state.programs.map((p) => ALL_PROGRAMS[p.programId]).filter((p) => p?.kind === 'major');
  const schools = new Set(majors.map((m) => m.school));
  const max = Math.max(128, ...majors.map((m) => m.creditTarget ?? 128));
  if (schools.size > 1)
    return {
      target: max,
      reason: 'Majors span two schools (dual degree). Dual degrees usually require more credits than either degree alone. Set a custom target after you confirm with an advisor.',
    };
  if (schools.has('QST')) return { target: max, reason: 'Questrom BSBA: 133 credits (Bulletin says 132)' };
  return { target: max, reason: 'CAS BA: 128 credits' };
}

export function creditsByTerm(built: Built): Map<number, number> {
  const m = new Map<number, number>();
  for (const i of built.effective) m.set(i.termIndex, (m.get(i.termIndex) ?? 0) + i.credits);
  return m;
}

export function warnings(state: AppState, built: Built): string[] {
  const out: string[] = [];
  for (const d of built.duplicates)
    out.push(`${d.code} appears ${d.items.length}× (${d.items.map((i) => i.termLabel).join(', ')}). BU gives credit once.`);

  const terms = sortTerms(state.terms);
  const byTerm = creditsByTerm(built);
  terms.forEach((t, i) => {
    const c = byTerm.get(i) ?? 0;
    const regular = t.season === 'Fall' || t.season === 'Spring';
    if (regular && c > 18) out.push(`${termLabel(t)}: ${c} credits is over 18. That's an overload and needs approval plus extra tuition.`);
    if (regular && c > 0 && c < 12) out.push(`${termLabel(t)}: ${c} credits is below full-time (12).`);
  });

  const sel = state.programs.map((p) => ALL_PROGRAMS[p.programId]).filter(Boolean);
  const hasBSBA = sel.some((p) => p.id === BSBA_ID);
  const concs = sel.filter((p) => p.kind === 'concentration');
  if (hasBSBA && concs.length === 0) out.push('The Questrom BSBA requires at least one concentration. Pick one in the sidebar.');
  if (!hasBSBA && concs.length) out.push('Concentrations only apply to the Questrom BSBA.');

  const math = state.programs.find((p) => p.programId === 'cas-math-ba');
  if (math && (math.choices.track ?? 'pure') === 'applied' && math.choices.focus1 && math.choices.focus1 === math.choices.focus2)
    out.push('Math BA (Applied): choose two different focus areas.');

  if (state.cgs) {
    if (state.startSeason !== 'Spring')
      out.push(`CGS starts in January (a spring term), but your plan starts in ${state.startSeason} ${state.startYear}.`);
    const summer = state.terms.find((t) => t.id === `${state.startYear}-${(state.cgsSummer ?? 'Summer 1').replace(' ', '')}`);
    if (state.startSeason === 'Spring' && !summer) out.push('CGS includes a summer term after your first spring, but it is not in your plan.');
  }

  const transferCredits = state.ext.filter((e) => e.kind !== 'AP').reduce((s, e) => s + e.items.reduce((a, i) => a + i.credits, 0), 0);
  if (transferCredits > 68) out.push(`Transfer credits (${transferCredits}) exceed BU's 68-credit maximum.`);

  return out;
}
