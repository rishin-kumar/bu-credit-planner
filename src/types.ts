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

// ---------- Hub ----------
export type HubArea =
  | 'PLM' | 'AEX' | 'HCO'
  | 'SI1' | 'SO1' | 'SI2' | 'SO2'
  | 'QR1' | 'QR2'
  | 'IIC' | 'GCI' | 'ETR'
  | 'FYW' | 'WRI' | 'WIN' | 'OSC' | 'DME'
  | 'CRT' | 'RIL' | 'TWC' | 'CRI';

export interface HubReq {
  id: string;
  label: string;
  capacity: string;
  count: number;
  /** Any of these areas fills this requirement. */
  areas: HubArea[];
}

// ---------- Courses ----------
export interface Course {
  code: string; // canonical, e.g. "CAS MA 123"
  title: string;
  credits: number;
  /**
   * Prerequisite expression. Atoms are course codes; `&` = and, `|` = or,
   * parentheses group. Prefix an atom with `~` for "previous OR concurrent".
   */
  prereq?: string;
  /** Minimum class standing: 2 = sophomore, 3 = junior, 4 = senior. */
  standing?: 2 | 3 | 4;
  /** undefined = Hub units unknown (not loaded from the Bulletin). */
  hub?: HubArea[];
  /** True when prerequisites were not loaded from the Bulletin. */
  prereqUnknown?: boolean;
  note?: string;
  custom?: boolean;
  /** Raw prerequisite text from the Bulletin (shown when the parsed expression may be incomplete). */
  prereqText?: string;
  /** Graduate-level course (6xx+ or marked graduate-only). */
  grad?: boolean;
}

// ---------- Terms / plan ----------
export type Season = 'Spring' | 'Summer 1' | 'Summer 2' | 'Fall';

export interface Term {
  id: string; // e.g. "2027-Spring"
  season: Season;
  year: number;
}

export interface PlannedCourse {
  uid: string;
  code: string;
  termId: string; // or UNSCHEDULED
  /** Added automatically by a program toggle (removed again when it's turned off). */
  auto?: 'cgs';
}

export const UNSCHEDULED = 'unscheduled';

// ---------- AP / transfer ----------
export interface ExtItem {
  code: string;
  title?: string;
  credits: number;
  hub: HubArea[];
}

export interface ExtCredit {
  uid: string;
  kind: 'AP' | 'Transfer' | 'Other';
  label: string;
  /** For AP: the exam name & score so it can be re-derived. */
  exam?: string;
  score?: number;
  /** For transfer: what the student originally typed (e.g. "QST MK 2TR"). */
  original?: string;
  items: ExtItem[];
}

// ---------- Programs ----------
export interface Match {
  /** Course prefixes like "CAS MA". */
  prefixes?: string[];
  /** Exclude course prefixes (e.g. ["QST"] for "outside Questrom"). */
  notPrefixes?: string[];
  min?: number;
  max?: number;
  exclude?: string[];
  /** Any course at all (free elective). */
  any?: boolean;
}

export interface Req {
  id: string;
  label: string;
  /** Number of courses needed. Default 1. */
  count?: number;
  /** Specific courses that satisfy this requirement. */
  options?: string[];
  /** Pattern of courses that satisfy this requirement (OR'd with options). */
  match?: Match;
  note?: string;
}

export interface Section {
  title: string;
  reqs: Req[];
  /** Only include this section when every listed choice has the given value. */
  when?: Record<string, string | string[]>;
}

export interface Choice {
  id: string;
  label: string;
  options: { id: string; label: string }[];
}

/** 'core' = a school-wide program that isn't a major or minor (the CGS two-year core). */
export type ProgramKind = 'major' | 'minor' | 'concentration' | 'core';

export interface Program {
  id: string;
  name: string;
  kind: ProgramKind;
  school: string;
  url: string;
  creditTarget?: number;
  choices?: Choice[];
  sections: Section[];
  notes?: string[];
  /** Groups of courses where only one may count toward this program. */
  exclusive?: string[][];
  /** Auto-imported from the Bulletin by scripts/scrape_bulletin.py (heuristic; verify). */
  auto?: boolean;
}

export interface SelectedProgram {
  uid: string;
  programId: string;
  choices: Record<string, string>;
}

// ---------- App state ----------
export interface AppState {
  version: 1;
  startSeason: 'Fall' | 'Spring';
  startYear: number;
  globalGateway: boolean;
  /** College of General Studies: January start + summer term + the CGS core (see lib/cgs.ts). */
  cgs?: boolean;
  /** Which summer session the CGS summer term is in (London teams run in both; Boston in Summer 1). */
  cgsSummer?: 'Summer 1' | 'Summer 2';
  terms: Term[];
  planned: PlannedCourse[];
  ext: ExtCredit[];
  programs: SelectedProgram[];
  overrides: Record<string, Partial<Course>>;
  customCourses: Record<string, Course>;
  hubMode: 'firstYear' | 'transfer';
  creditTargetOverride?: number;
}
