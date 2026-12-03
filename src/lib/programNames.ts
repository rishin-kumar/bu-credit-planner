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

// Display names for programs: "Computer Science (BA)" instead of "BA in Computer Science", grouped by school,
// so the program picker can be searched by subject.
import type { Program } from '../types';

export const SCHOOL_NAMES: Record<string, string> = {
  CAS: 'College of Arts & Sciences (CAS)',
  QST: 'Questrom School of Business',
  CDS: 'Computing & Data Sciences (CDS)',
  CFA: 'College of Fine Arts (CFA)',
  COM: 'College of Communication (COM)',
  ENG: 'College of Engineering (ENG)',
  SAR: 'Sargent College (SAR)',
  SHA: 'Hospitality Administration (SHA)',
  WED: 'Wheelock College of Education (WED)',
  SPH: 'School of Public Health (SPH)',
  MET: 'Metropolitan College (MET)',
  CGS: 'College of General Studies (CGS)',
  SSW: 'School of Social Work (SSW)',
  KHC: 'Kilachand Honors College (KHC)',
  PARDEE: 'Pardee School of Global Studies',
};

export const schoolName = (s: string) => SCHOOL_NAMES[s.toUpperCase()] ?? s;

const BACHELOR: Record<string, string> = {
  arts: 'BA',
  science: 'BS',
  'fine arts': 'BFA',
  music: 'BMus',
  'liberal studies': 'BLS',
  'business administration': 'BSBA',
  'applied science': 'BAS',
  'social work': 'BSW',
};

/** Split a Bulletin program name into its subject and degree, e.g. "BA in Biology" → ["Biology", "BA"]. */
export function splitProgramName(p: Pick<Program, 'name' | 'kind'>): { subject: string; degree: string } {
  const n = p.name.trim();
  let m: RegExpMatchArray | null;
  if ((m = n.match(/^Minors?\s+(?:in\s+)?(.+)$/i))) return { subject: m[1], degree: 'Minor' };
  if ((m = n.match(/^Questrom BSBA\s*\((.+)\)$/i))) return { subject: m[1], degree: 'BSBA' };
  if ((m = n.match(/^(BA|BS|BFA|BM|BMus|BSBA|BAS|BSW|BSN|BLS|BSEd)\s+in\s+(.+)$/)))
    return { subject: m[2], degree: m[1] };
  if ((m = n.match(/^(BA|BS|BFA|BM|BMus|BSBA|BAS|BSW|BSN|BLS)\s*[–—-]\s*(.+)$/))) return { subject: m[2], degree: m[1] };
  if ((m = n.match(/^Bachelor of ([A-Za-z ]+?) in (.+)$/i))) {
    const d = BACHELOR[m[1].toLowerCase()];
    if (d) return { subject: m[2], degree: d };
  }
  if ((m = n.match(/^Bachelor of ([A-Za-z ]+)$/i))) {
    const d = BACHELOR[m[1].toLowerCase()];
    if (d) return { subject: m[1], degree: d };
  }
  if ((m = n.match(/^(.+?)\s*\((BA|BS|BFA|BSBA|BMus|BLS)\)$/))) return { subject: m[1], degree: m[2] };
  return { subject: n, degree: p.kind === 'minor' ? 'Minor' : '' };
}

/** "Computer Science (BA)". Minors and concentrations are shown by subject alone. */
export function programLabel(p: Pick<Program, 'name' | 'kind'>): string {
  const { subject, degree } = splitProgramName(p);
  if (p.kind === 'minor') return `${subject} minor`;
  if (p.kind !== 'major' || !degree) return subject;
  return `${subject} (${degree})`;
}

/** Name shown inside a picker whose kind is already known (no "minor" suffix). */
export function pickerLabel(p: Pick<Program, 'name' | 'kind'>): string {
  const { subject, degree } = splitProgramName(p);
  return p.kind === 'major' && degree ? `${subject} (${degree})` : subject;
}
