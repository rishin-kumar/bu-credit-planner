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

// "Courses to place": the side panel next to the planner. It lists the courses each selected program still
// needs, so they can be dragged into a term, and decides where a course dragged *out* of a term goes.
import { ALL_PROGRAMS } from '../data/programs';
import type { AppState, Req } from '../types';
import { UNSCHEDULED } from '../types';
import { auditProgram, buildItems, type Built, type ProgramResult, type ReqResult } from './audit';
import { programLabel } from './programNames';

export interface CoreReq {
  req: Req;
  /** Slots still open. */
  remaining: number;
  /** The courses to show first (one per open slot). */
  main: string[];
  /** Listed equivalents of the main courses (e.g. BE 101 for EC 101). */
  alts: string[];
}

export interface ChoiceReq {
  req: Req;
  /** Slots still open. */
  remaining: number;
  /** Listed options that aren't in the plan yet. */
  options: string[];
  /** The requirement is (also) a pattern, e.g. "any CAS EC 320–599". */
  pattern: boolean;
}

export interface PlaceGroup {
  uid: string;
  label: string;
  kind: string;
  /** Required courses: a specific course, or one of a couple of listed equivalents. */
  core: CoreReq[];
  /** Pick-N-of-a-list and pattern requirements that are still open. */
  choices: ChoiceReq[];
}

/**
 * "Core" = a specific course list with at most two alternatives beyond the slots it needs: `req('CAS MA 123')`,
 * `one('Intro Micro', [EC 101, BE 101])`. Longer lists ("two of these 16") and patterns are choices.
 */
export const MAX_CORE_ALTS = 2;
export const isCoreReq = (rr: ReqResult) =>
  !!rr.req.options?.length && !rr.req.match && rr.req.options.length <= rr.need + MAX_CORE_ALTS;

export function coursesToPlace(results: ProgramResult[], built: Built): PlaceGroup[] {
  const inPlan = new Set(built.effective.map((i) => i.code));
  return results.map((r) => {
    const core: CoreReq[] = [];
    const choices: ChoiceReq[] = [];
    for (const s of r.sections)
      for (const rr of s.reqs) {
        const remaining = rr.need - rr.filled.length;
        if (remaining <= 0) continue;
        const open = (rr.req.options ?? []).filter((c) => !inPlan.has(c));
        if (isCoreReq(rr)) {
          if (open.length) core.push({ req: rr.req, remaining, main: open.slice(0, remaining), alts: open.slice(remaining) });
        } else if (open.length || rr.req.match) {
          choices.push({ req: rr.req, remaining, options: open, pattern: !!rr.req.match });
        }
      }
    const label =
      programLabel(r.program) +
      (r.concentrations.length ? ` + ${r.concentrations.map((c) => programLabel(c)).join(', ')}` : '');
    return { uid: r.sel.uid, label, kind: r.program.kind, core, choices };
  });
}

/** Every course code the panel offers as a draggable chip. */
export function placeableCodes(groups: PlaceGroup[]): Set<string> {
  const out = new Set<string>();
  for (const g of groups) {
    for (const c of g.core) for (const o of [...c.main, ...c.alts]) out.add(o);
    for (const ch of g.choices) for (const o of ch.options) out.add(o);
  }
  return out;
}

export function auditAll(state: AppState, built: Built = buildItems(state)): ProgramResult[] {
  return state.programs
    .map((p) => auditProgram(p, state, built))
    .filter((r): r is ProgramResult => !!r && ALL_PROGRAMS[r.sel.programId]?.kind !== 'concentration');
}

/**
 * A planned course dragged out of its term onto the side panel. If, once it's gone, a selected program would
 * list it again (as a core course or as an option of an open requirement), it's removed from the plan so it
 * reappears there. Otherwise it isn't needed by any program, so it's kept in the Unscheduled / wishlist bin.
 */
export function unplanCourse(state: AppState, plannedUid: string): AppState {
  const p = state.planned.find((x) => x.uid === plannedUid);
  if (!p) return state;
  const without: AppState = { ...state, planned: state.planned.filter((x) => x.uid !== plannedUid) };
  const built = buildItems(without);
  if (placeableCodes(coursesToPlace(auditAll(without, built), built)).has(p.code)) return without;
  return { ...state, planned: state.planned.map((x) => (x.uid === plannedUid ? { ...x, termId: UNSCHEDULED } : x)) };
}
