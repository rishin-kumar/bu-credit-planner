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

import type { ExtItem, HubArea } from '../types';

/*
 * BU Advanced Credit Guide 2026–2027 (Registrar), AP exam chart.
 * https://www.bu.edu/reg/files/2026/09/Final-AP-Guide-2026-2027-1.pdf
 *
 * Key policy points from the guide:
 *  - AP Hub units are granted per this chart (may differ from the BU course's own Hub units).
 *  - No duplicate credit for exams equated to the same BU course.
 *  - Courses taken at other universities do NOT meet Hub requirements, even if equated to a BU course.
 *  - Credit is accepted at the discretion of each School/College.
 *  - Max 68 transfer credits.
 */

export interface APSlot {
  /** One or more alternative codes. The user picks one if there are several. */
  choices: string[];
  credits: number;
  hub: HubArea[];
  title?: string;
}

/** Each outcome is one way the exam can be awarded. */
export interface APOutcome {
  scores: number[];
  label?: string;
  /** Alternative bundles. For example, AP Bio 5 offers three pairs. */
  bundles: APSlot[][];
}

export interface APExam {
  exam: string;
  outcomes: APOutcome[];
}

const slot = (choices: string | string[], credits: number, hub: HubArea[] = [], title?: string): APSlot => ({
  choices: Array.isArray(choices) ? choices : [choices],
  credits,
  hub,
  title,
});

const elective = (exam: string) => slot(`AP ELECTIVE (${exam})`, 4, [], `General elective credit (AP ${exam})`);

const simple = (exam: string, scores: number[], s: APSlot): APExam => ({
  exam,
  outcomes: [{ scores, bundles: [[s]] }],
});

export const AP_EXAMS: APExam[] = [
  simple('African American Studies', [4, 5], elective('African American Studies')),
  simple('Art History', [4, 5], slot('CAS AH 1TR', 4, [], 'Art History (transfer elective)')),
  {
    exam: 'Biology',
    outcomes: [
      { scores: [4], bundles: [[slot(['CAS BI 105', 'CAS BI 107', 'CAS BI 108'], 4, ['SI1'])]] },
      {
        scores: [5],
        bundles: [
          [slot('CAS BI 107', 4, ['SI1']), slot('CAS BI 108', 4, ['SI2'])],
          [slot('CAS BI 105', 4, ['SI1']), slot('CAS BI 107', 4, ['SI2'])],
          [slot('CAS BI 1TR', 4, ['SI1']), slot('CAS BI 108', 4, ['SI2'])],
        ],
      },
    ],
  },
  simple('Calculus AB', [4, 5], slot('CAS MA 123', 4, ['QR2'])),
  {
    exam: 'Calculus BC',
    outcomes: [
      { scores: [4, 5], bundles: [[slot('CAS MA 123', 4, ['QR2']), slot('CAS MA 124', 4, ['QR2'])]] },
      {
        scores: [1, 2, 3],
        label: 'BC score 1–3 with AB subscore 4–5',
        bundles: [[slot('CAS MA 123', 4, ['QR2'])]],
      },
    ],
  },
  simple('Chemistry', [4, 5], slot('CAS CH 131', 4, ['SI1'])),
  {
    exam: 'Chinese Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LC 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LC 311', 4, ['GCI'])]] },
    ],
  },
  simple('Computer Science A', [4, 5], slot('CAS CS 111', 4, ['QR2'])),
  simple('Computer Science Principles', [4, 5], slot(['CAS CS 101', 'CDS DS 100'], 4, ['QR1'])),
  simple('Economics: Macro', [4, 5], slot('CAS EC 102', 4, ['SO1'])),
  simple('Economics: Micro', [4, 5], slot('CAS EC 101', 4, ['SO1'])),
  simple('English Language & Composition', [4, 5], elective('English Language')),
  simple('English Literature & Composition', [4, 5], slot('CAS EN 100', 4, [])),
  simple('Environmental Science', [4, 5], slot('CAS EE 100', 4, ['SO1'])),
  simple('European History', [4, 5], elective('European History')),
  {
    exam: 'French Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LF 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LF 3TR', 4, ['GCI'])]] },
    ],
  },
  {
    exam: 'German Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LG 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LG 3TR', 4, ['GCI'])]] },
    ],
  },
  simple('Government & Politics: Comparative', [4, 5], slot('CAS PO 151', 4, ['SO1'])),
  simple('Government & Politics: United States', [4, 5], slot('CAS PO 111', 4, ['SO1'])),
  simple('Human Geography', [4, 5], slot('CAS EE 100', 4, ['SO1'])),
  {
    exam: 'Italian Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LI 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LI 3TR', 4, ['GCI'])]] },
    ],
  },
  {
    exam: 'Japanese Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LJ 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LJ 303', 4, ['GCI'])]] },
    ],
  },
  {
    exam: 'Latin',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS CL 212', 4, [])]] },
      { scores: [5], bundles: [[slot('CAS CL 212', 4, []), slot('CAS CL 3TR', 4, [])]] },
    ],
  },
  simple('Music Theory', [4, 5], slot('CAS MT 105', 4, ['AEX'])),
  simple('Physics 1', [4, 5], slot('CAS PY 105', 4, ['SI1'])),
  simple('Physics 2', [4, 5], slot('CAS PY 106', 4, ['SI2'])),
  simple('Physics C: Mechanics', [4, 5], slot(['CAS PY 211', 'CAS PY 251'], 4, ['SI1'])),
  simple('Physics C: Electricity & Magnetism', [4, 5], slot(['CAS PY 212', 'CAS PY 252'], 4, ['SI2'])),
  simple('Psychology', [4, 5], slot('CAS PS 101', 4, ['SO1'])),
  {
    exam: 'Spanish Language & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LS 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LS 3TR', 4, ['GCI'])]] },
    ],
  },
  {
    exam: 'Spanish Literature & Culture',
    outcomes: [
      { scores: [4], bundles: [[slot('CAS LS 212', 4, ['GCI'])]] },
      { scores: [5], bundles: [[slot('CAS LS 307', 4, ['GCI'])]] },
    ],
  },
  simple('Statistics', [4, 5], slot('CAS MA 115', 4, ['QR2'])),
  simple('United States History', [4, 5], elective('US History')),
];

/** Exams that exist but carry no BU credit on the 2026–27 chart. */
export const AP_NO_CREDIT = [
  'World History: Modern',
  'Precalculus',
  'AP Seminar',
  'AP Research',
  'Studio Art: 2-D / 3-D / Drawing',
];

export function findOutcome(exam: APExam, score: number): APOutcome | undefined {
  return exam.outcomes.find((o) => o.scores.includes(score));
}

/** Build credit items from an exam outcome, a bundle index and per-slot choices. */
export function buildAPItems(slots: APSlot[], picks: number[]): ExtItem[] {
  return slots.map((s, i) => ({
    code: s.choices[picks[i] ?? 0] ?? s.choices[0],
    title: s.title,
    credits: s.credits,
    hub: s.hub,
  }));
}
