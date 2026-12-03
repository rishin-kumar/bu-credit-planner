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

import type { Match, Program, Req, Section } from '../types';
import generatedPrograms from './generated/programs.json';

/*
 * Program requirements, transcribed from the BU Bulletin (read 2026-12-02):
 *  - BA Mathematics       https://www.bu.edu/academics/cas/programs/mathematics-statistics/ba
 *  - BA Economics         https://www.bu.edu/academics/cas/programs/economics/ba
 *  - BA Econ & Math       https://www.bu.edu/academics/cas/programs/economics/ba-mathematics
 *  - Questrom BSBA        https://www.bu.edu/academics/questrom/programs/undergrad/bsba
 *  - BA Computer Science  https://www.bu.edu/academics/cas/programs/computer-science/ba/ (read 2026-12-03)
 *  - Minors: see each program's `url`.
 */

// ---------- helpers ----------
const pre = (school: string, dept: string) => (...nums: (number | string)[]) =>
  nums.map((n) => `${school} ${dept} ${n}`);
const MA = pre('CAS', 'MA');
const EC = pre('CAS', 'EC');
const CS = pre('CAS', 'CS');
const DS = pre('CDS', 'DS');
const PS = pre('CAS', 'PS');
const PO = pre('CAS', 'PO');
const IR = pre('CAS', 'IR');
const AC = pre('QST', 'AC');
const BA = pre('QST', 'BA');
const BE = pre('QST', 'BE');
const FE = pre('QST', 'FE');
const IM = pre('QST', 'IM');
const IS = pre('QST', 'IS');
const LA = pre('QST', 'LA');
const MK = pre('QST', 'MK');
const MO = pre('QST', 'MO');
const OM = pre('QST', 'OM');
const SI = pre('QST', 'SI');
const SM = pre('QST', 'SM');

let reqSeq = 0;
/** A requirement satisfied by one (or `count`) of the listed courses. */
const one = (label: string, options: string[], note?: string): Req => ({
  id: `r${++reqSeq}`,
  label,
  count: 1,
  options,
  note,
});
const pick = (label: string, count: number, options: string[], note?: string): Req => ({
  id: `r${++reqSeq}`,
  label,
  count,
  options,
  note,
});
const pat = (label: string, count: number, match: Match, note?: string, options?: string[]): Req => ({
  id: `r${++reqSeq}`,
  label,
  count,
  match,
  note,
  options,
});
const req = (code: string, note?: string): Req => ({ id: `r${++reqSeq}`, label: code, count: 1, options: [code], note });

const CALC1 = MA(123, 121);
const CALC2 = MA(124, 129, 127, 122);

// Action Learning ("X-list") courses, shared by several concentrations.
const XLIST = [...AC(431), ...BA(325), ...FE(325), ...IS(474), ...LA(325), ...MK(447), ...OM(365), ...SI(360)];

// =====================================================================
// MAJORS
// =====================================================================

const MATH_BA: Program = {
  id: 'cas-math-ba',
  name: 'BA in Mathematics',
  kind: 'major',
  school: 'CAS',
  url: 'https://www.bu.edu/academics/cas/programs/mathematics-statistics/ba',
  creditTarget: 128,
  choices: [
    {
      id: 'track',
      label: 'Track',
      options: [
        { id: 'pure', label: 'Pure Mathematics' },
        { id: 'applied', label: 'Applied Mathematics' },
        { id: 'stats', label: 'Statistics' },
      ],
    },
    {
      id: 'focus1',
      label: 'Applied focus area #1',
      options: [
        { id: 'analysis', label: 'Mathematical analysis' },
        { id: 'bio', label: 'Biological / life sciences' },
        { id: 'phys', label: 'Physical sciences modeling' },
        { id: 'numerical', label: 'Numerical analysis & computation' },
        { id: 'prob', label: 'Probability & mathematical statistics' },
      ],
    },
    {
      id: 'focus2',
      label: 'Applied focus area #2',
      options: [
        { id: 'prob', label: 'Probability & mathematical statistics' },
        { id: 'analysis', label: 'Mathematical analysis' },
        { id: 'bio', label: 'Biological / life sciences' },
        { id: 'phys', label: 'Physical sciences modeling' },
        { id: 'numerical', label: 'Numerical analysis & computation' },
      ],
    },
  ],
  sections: [
    {
      title: 'Lower division (all tracks)',
      reqs: [
        one('Calculus I', CALC1),
        one('Calculus II', CALC2),
        one('Multivariate calculus', MA(225, 230)),
        one('Linear algebra', MA(242, 442)),
        one('Intro to computer science', [...CS(111), ...DS(110)]),
      ],
    },
    {
      title: 'Lower division (Pure / Applied)',
      when: { track: ['pure', 'applied'] },
      reqs: [
        pat('One additional MA or CS course (chosen with a math advisor)', 1, { prefixes: ['CAS MA', 'CAS CS'], min: 100 }),
      ],
    },
    {
      title: 'Lower division (Applied)',
      when: { track: 'applied' },
      reqs: [one('Differential equations', MA(226, 231))],
    },
    {
      title: 'Lower division (Statistics)',
      when: { track: 'stats' },
      reqs: [req('CAS MA 213'), req('CAS MA 214')],
    },
    {
      title: 'Upper division (Pure)',
      when: { track: 'pure' },
      reqs: [
        req('CAS MA 511'),
        req('CAS MA 541'),
        one('Complex variables', MA(412, 713), 'MA 713 only if taken after MA 511 & MA 512 (or with MA 512).'),
        pat('Two MA courses numbered 500+', 2, { prefixes: ['CAS MA'], min: 500, exclude: MA(411) }),
        pat('Four more MA courses numbered 200+', 4, { prefixes: ['CAS MA'], min: 200, exclude: MA(411) }),
      ],
    },
    // Applied focus areas: two chosen areas, two courses each.
    ...(
      [
        ['analysis', 'Focus: Mathematical analysis', MA(411, 412, 511, 512)],
        ['bio', 'Focus: Biological / life sciences', MA(565, 573, 579)],
        ['phys', 'Focus: Physical sciences modeling', MA(561, 562, 573)],
        ['numerical', 'Focus: Numerical analysis & computation', MA(539, 555, 556, 589)],
        ['prob', 'Focus: Probability & mathematical statistics', MA(581, 582, 583)],
      ] as [string, string, string[]][]
    ).flatMap(([id, title, opts]): Section[] => [
      { title, when: { track: 'applied', focus1: id }, reqs: [pick(`${title.replace('Focus: ', '')} (2 courses)`, 2, opts)] },
      {
        title: `${title} (2nd area)`,
        when: { track: 'applied', focus2: id },
        reqs: [pick(`${title.replace('Focus: ', '')} (2 courses)`, 2, opts)],
      },
    ]),
    {
      title: 'Upper division (Applied)',
      when: { track: 'applied' },
      reqs: [
        pat('One additional course numbered 500+', 1, { prefixes: ['CAS MA'], min: 500 }),
        pat('Three additional courses numbered 200+', 3, { prefixes: ['CAS MA'], min: 200 }),
      ],
    },
    {
      title: 'Upper division (Statistics)',
      when: { track: 'stats' },
      reqs: [
        req('CAS MA 416'),
        req('CAS MA 575'),
        pick('Two of Probability / Math Stats / Stochastic Processes', 2, MA(581, 582, 583)),
        pat('Two MA courses numbered 500–599', 2, { prefixes: ['CAS MA'], min: 500, max: 599 }),
        pat('Two MA courses numbered 200+', 2, { prefixes: ['CAS MA'], min: 200, exclude: MA(681) }),
      ],
    },
  ],
  exclusive: [MA(411, 511)],
  notes: [
    'Courses count toward the major only with a grade of C or higher.',
    'Applied track: only one of MA 411 and MA 511 may count. Pure track: MA 411 may not be used.',
    'Applied track: an advisor may approve one roughly equivalent upper-level course as a focus-area substitute.',
    'Honors: 3.3+ major GPA plus a senior thesis (MA 401–402).',
  ],
};

const ECON_BA: Program = {
  id: 'cas-econ-ba',
  name: 'BA in Economics',
  kind: 'major',
  school: 'CAS',
  url: 'https://www.bu.edu/academics/cas/programs/economics/ba',
  creditTarget: 128,
  sections: [
    {
      title: 'Prerequisites',
      reqs: [
        one('Intro Microeconomics', [...EC(101), ...BE(101)]),
        one('Intro Macroeconomics', [...EC(102), ...BE(102)]),
        one('Calculus (MA 121/122/123/124/127/129 or AP 4+)', MA(123, 121, 124, 122, 127, 129)),
      ],
    },
    {
      title: 'Intermediate core',
      reqs: [
        one('Intermediate Micro', EC(201, 221)),
        one('Intermediate Macro', EC(202, 222)),
        one('Empirical Economics 1 / statistics', [...EC(203, 223), ...BA(221), 'QST QM 221', ...MA(115, 213)],
          'QST QM 221 (now BA 221), CAS MA 115, or MA 213 substitute for EC 203.'),
        one('Empirical Economics 2', EC(204, 224), 'No transfer credit accepted for EC 204.'),
      ],
    },
    {
      title: 'Electives',
      reqs: [
        pat('Five EC electives (EC 320–599)', 5, { prefixes: ['CAS EC'], min: 320, max: 599 },
          '500-level courses are graduate-level and need instructor permission. Honors EC 401/402 may count as two.'),
      ],
    },
  ],
  notes: [
    'Nine principal courses with grades of C or higher.',
    'EC 201–204 should be finished before senior year. Students with strong math may take EC 221–224 instead.',
    'At most four 200+ level econ courses may be transferred in after matriculation.',
  ],
};

const ECON_MATH_BA: Program = {
  id: 'cas-econ-math-ba',
  name: 'BA in Economics & Mathematics',
  kind: 'major',
  school: 'CAS',
  url: 'https://www.bu.edu/academics/cas/programs/economics/ba-mathematics',
  creditTarget: 128,
  sections: [
    {
      title: 'Prerequisites',
      reqs: [
        one('Intro Microeconomics', [...EC(101), ...BE(101)]),
        one('Intro Macroeconomics', [...EC(102), ...BE(102)]),
        one('Calculus I', CALC1),
        one('Calculus II', MA(124, 129)),
      ],
    },
    {
      title: 'Economics core',
      reqs: [
        req('CAS EC 221', 'Requires MA 225 first.'),
        req('CAS EC 222'),
        req('CAS EC 223'),
        req('CAS EC 224', 'No transfer credit accepted.'),
      ],
    },
    {
      title: 'Economics electives',
      reqs: [
        pat('Three EC electives at the 400/500 level', 3,
          { prefixes: ['CAS EC'], min: 400, max: 599, exclude: EC(501, 502, 505, 507, 508) },
          'EC 501, 502, 505, 507, 508 cannot count. 500-level courses need instructor permission.'),
        pat('Two more EC electives (300+)', 2,
          { prefixes: ['CAS EC'], min: 300, max: 599, exclude: EC(501, 502, 505, 507, 508) }),
      ],
    },
    {
      title: 'Mathematics core',
      reqs: [
        one('Multivariate calculus', MA(225, 230)),
        one('Linear algebra', MA(242, 442)),
        req('CAS MA 569'),
      ],
    },
    {
      // The Bulletin lists this under "Mathematics (and Computer Science)": it counts as one of the 7 math courses.
      title: 'Computer science (counts toward the math courses)',
      reqs: [one('Intro to computer science', [...CS(111), ...DS(110)])],
    },
    {
      title: 'Mathematics electives',
      reqs: [
        pick('One math elective numbered above 400 (from list)', 1, MA(511, 512, 568, 570, 577, 581, 582, 583, 584, 585)),
        pick('Two more math electives (from list)', 2,
          [...MA(226, 231, 415, 416, 433, 511, 512, 568, 570, 577, 581, 582, 583, 584, 585), ...CS(112)]),
      ],
    },
  ],
  exclusive: [MA(226, 231)],
  notes: [
    'Twenty courses total (4 prerequisites + 16 principal). Principal courses need a C or higher.',
    'At most four 200+ level courses may be transferred in after matriculation (EC 101/102, CS 111, MA 123/124, DS 110 not counted).',
    'Honors: EC 401/402 may count as two EC electives (3.7+ major GPA, EC 221–224 first).',
  ],
};

// BA in Computer Science: 15 courses in Groups A–D (Bulletin, read 2026-12-03).
const CS_BA: Program = {
  id: 'cas-cs-ba',
  name: 'BA in Computer Science',
  kind: 'major',
  school: 'CAS',
  url: 'https://www.bu.edu/academics/cas/programs/computer-science/ba/',
  creditTarget: 128,
  sections: [
    {
      title: 'Group A: Foundational courses (all five)',
      reqs: [req('CAS CS 111'), req('CAS CS 112'), req('CAS CS 131'), req('CAS CS 210'), req('CAS CS 330')],
    },
    {
      title: 'Group B: Formal tools',
      reqs: [
        pick(
          'Two of CS 132, CS 235, CS 237',
          2,
          [...CS(132, 235, 237), ...MA(242, 294, 581)],
          'MA 242 may substitute for CS 132, MA 294 for CS 235, and MA 581 for CS 237.',
        ),
      ],
    },
    {
      title: 'Group C: Central topics',
      reqs: [pick('Two of CS 320, CS 332, CS 350', 2, CS(320, 332, 350), 'Group C courses must be taken at BU.')],
    },
    {
      title: 'Group D: Electives',
      reqs: [
        pat(
          'Six more CS courses at the 300–500 level (to reach 15)',
          6,
          { prefixes: ['CAS CS'], min: 300, max: 599 },
          'Also counts: a CS 132/235/237 not used for Group B, or a Group C course not used there.',
          CS(132, 235, 237),
        ),
      ],
    },
  ],
  notes: [
    'All 15 major courses need a grade of C or higher.',
    'Students are expected to know calculus at the level of CAS MA 123.',
    'Group C courses must be taken at BU and cannot be transferred.',
    'You may petition to count up to two courses outside CS toward Group D (e.g. CS 600+, MA 500-level, ENG computer engineering), with instructor consent and Undergraduate Director approval.',
    'No CS major credit for Metropolitan College (MET) courses.',
    'Honors in the major: two terms of research (CAS CS 401/402), a written document, and an oral presentation.',
  ],
};

const BSBA: Program = {
  id: 'qst-bsba',
  name: 'Questrom BSBA (Business Administration)',
  kind: 'major',
  school: 'QST',
  url: 'https://www.bu.edu/academics/questrom/programs/undergrad/bsba',
  creditTarget: 133,
  sections: [
    {
      title: 'Questrom core',
      reqs: [
        req('QST SM 131'),
        req('QST SM 275'),
        req('QST AC 221'),
        one('Data & Business Analytics', [...BA(221), 'QST QM 221']),
        one('Business Modeling (BA 222 or BA 223, not both)', [...BA(222, 223), 'QST QM 222']),
        req('QST FE 223'),
        req('QST IS 223'),
        req('QST LA 245'),
        req('QST MK 223'),
        req('QST MO 221'),
        req('QST OM 223'),
        req('QST XP 298', 'Core Innovation Project, typically sophomore year.'),
        req('QST SI 422', 'Capstone, junior/senior year.'),
      ],
    },
    {
      title: 'Global & career',
      reqs: [
        req('QST XP 301', 'Also satisfiable via approved study abroad reflection, global internship, or Global Business course.'),
        one('Career: Explore Your Career', [...pre('QST', 'ES')(110, 215)]),
        one('Career: Build Your Career Toolkit', [...pre('QST', 'ES')(210, 215)], 'Transfers take ES 215 (2 cr) for ES 110 + ES 210.'),
        req('QST ES 310'),
      ],
    },
    {
      title: 'Required non-business courses',
      reqs: [
        one('Microeconomics', [...BE(101), ...EC(101)]),
        one('Macroeconomics', [...BE(102), ...EC(102)]),
        one('Calculus', MA(121, 123)),
        one('First-Year Writing Seminar', ['CAS WR 120', 'CAS WR 100']),
      ],
    },
    // Concentration sections are appended dynamically from the chosen concentration(s).
    {
      title: 'Electives',
      reqs: [
        pat('Seven non-management electives (outside Questrom)', 7, { notPrefixes: ['QST'] },
          'Questrom curriculum page phrases this as 5 CAS courses + 3 non-Questrom courses.'),
        pat('Three free electives (anywhere at BU)', 3, { any: true }),
      ],
    },
  ],
  notes: [
    'Bulletin minimum is 132 units; the Questrom curriculum page says 133. The app uses 133 to be safe.',
    'Gateway: you need a C in four and at least a C- in the fifth of EC 101/BE 101, MA 121/123, WR 120, SM 131, AC 221 before taking 300-level Questrom courses.',
    'All required Questrom courses and concentration courses need a C- or better.',
    'Every BSBA student must complete at least one concentration (5 courses / 20 units for students entering Fall 2025+).',
  ],
};

// =====================================================================
// QUESTROM CONCENTRATIONS (Fall 2025+ five-course model)
// =====================================================================

const conc = (id: string, name: string, reqs: Req[], notes: string[] = []): Program => ({
  id: `qst-conc-${id}`,
  name,
  kind: 'concentration',
  school: 'QST',
  url: 'https://www.bu.edu/academics/questrom/programs/undergrad/bsba',
  sections: [{ title: `Concentration: ${name}`, reqs }],
  notes,
});

export const CONCENTRATIONS: Program[] = [
  conc('accounting', 'Accounting', [
    req('QST AC 322'),
    req('QST AC 347'),
    one('Action Learning (X-list)', [...AC(431), ...FE(325)]),
    pick('Two B-list electives', 2, [...AC(348, 414, 420, 498, 530, 565, 569), ...BA(576), ...FE(449), ...IS(565), ...LA(450)]),
  ], ['No more than one B-list course outside AC.']),
  conc('analytics', 'Business Analytics', [
    req('QST BA 305'),
    req('QST IS 565'),
    req('QST BA 325'),
    pick('Two B-list electives', 2, [...AC(420), ...BA(320, 498, 510, 572, 576), ...FE(459), ...MK(542), ...MO(520)]),
  ], ['Take BA 222 rather than BA 223 (or BA 223 plus CS 111 / DS 110).']),
  conc('law', 'Business Law & Policy', [
    req('QST LA 450'),
    req('QST LA 325'),
    pick('Three B-list electives', 3, [
      ...BE(325, 350), ...LA(333, 346, 355, 360, 365, 430, 498), ...MO(356, 441, 448), ...SI(445, 464, 469),
    ]),
  ], ['No more than one B-list course outside BE/LA/PL.']),
  conc('finance', 'Finance', [
    req('QST FE 445'),
    req('QST FE 325'),
    pick('Three B-list electives', 3, [
      ...AC(322, 414, 420),
      ...FE(342, 427, 429, 430, 433, 449, 454, 455, 456, 457, 458, 459, 460, 469, 498, 550, 555, 560, 562),
      ...IS(579), ...LA(333, 365), ...SI(432),
    ]),
  ], [
    'No more than one B-list course outside FE.',
    'The Questrom curriculum page mentions Finance tracks (Banking, Corporate Finance, Investment Management, General Finance). Confirm with your advisor.',
  ]),
  conc('global', 'Global Business', [
    req('QST IM 345'),
    one('Action Learning (X-list)', XLIST),
    pick('Three B-list electives', 3, [
      'CAS EC 391', ...IR(322, 349, 399), ...FE(427), ...IM(430, 445, 471, 475), ...MK(467), ...MO(448), ...OM(467), ...SI(471),
    ]),
  ], ['No more than two B-list courses outside Questrom. You can petition other global courses in EC, IR, or SO.']),
  conc('independent', 'Independent Concentration', [
    one('Action Learning (X-list)', XLIST),
    pat('Four Questrom 300/400-level electives (approved theme)', 4, { prefixes: ['QST'], min: 300, max: 499 }),
  ], ['Needs approval from the UDC Academic Advisor and a Faculty Concentration Advisor.']),
  conc('is', 'Information Systems', [
    req('QST IS 467'),
    req('QST IS 565'),
    one('Action Learning (X-list)', [...FE(325), ...IS(474), ...MK(447), ...SI(360)]),
    pick('Two B-list electives', 2, [
      ...AC(420), ...BA(576), ...FE(449, 459), ...IS(428, 469, 479, 498, 579), ...LA(333), ...MK(542), ...MO(520), ...OM(441), ...SI(344, 482),
    ]),
  ], ['No more than one B-list course outside IS.']),
  conc('ie', 'Innovation & Entrepreneurship', [
    req('QST SI 344'),
    one('Action Learning (X-list)', [...FE(325), ...IS(474), ...LA(325), ...SI(360)]),
    pick('Three B-list electives', 3, [...FE(455), ...IS(467), ...MO(356, 448), ...SI(348, 445, 451, 464, 471, 482, 498)]),
  ], ['No more than one B-list course outside S&I.']),
  conc('mo', 'Management & Organizations', [
    req('QST MO 460'),
    one('Action Learning (X-list)', XLIST),
    pick('Three B-list electives', 3, [
      ...BE(350), ...IM(430, 475), ...IS(467), ...LA(355), ...MK(345), ...MO(356, 441, 448, 498, 520), ...OM(353),
      ...SI(250, 340, 432, 445, 451),
    ]),
  ], ['No more than one B-list course outside MO (SI 250 and SI 451 count as MO).']),
  conc('marketing', 'Marketing', [
    one('Consumer Insights or Digital Marketing Analytics', MK(345, 542)),
    req('QST MK 447'),
    pick('Three B-list electives', 3, [
      ...BA(572, 576), ...BE(350), ...IS(565), ...MK(345, 435, 467, 470, 475, 478, 487, 498, 542), ...SI(348, 432),
    ]),
  ], ['No more than one B-list course outside MK.']),
  conc('oscm', 'Operations & Supply Chain Management', [
    req('QST OM 440'),
    one('Action Learning (X-list)', [...BA(325), ...OM(365)]),
    pick('Three B-list electives', 3, [...AC(322), ...BA(305), ...IS(467), ...MO(448), ...OM(351, 353, 441, 467, 498), ...SI(451)]),
  ], ['No more than one B-list course outside OSCM.']),
  conc('realestate', 'Real Estate', [
    req('QST FE 469'),
    req('QST FE 325'),
    pick('Three B-list electives', 3, [
      'CAS AH 201', 'CAS AH 399', 'CAS EE 201', 'CAS EE 304', 'CAS IR 304', 'CAS SO 244', 'CAS SO 306', 'CAS SO 483',
      ...FE(456), ...LA(360), ...MO(448), ...SI(469), 'SHA HF 314', 'SHA HF 315',
    ]),
  ], ['No more than two B-list courses outside Questrom. SHA HF 314/315 are 2 units each.']),
  conc('strategy', 'Strategy', [
    req('QST SI 432'),
    req('QST SI 360'),
    pick('Three B-list electives', 3, [
      ...AC(322), ...BA(305), ...BE(325), ...FE(460), ...IM(345, 475), ...LA(333), ...MO(441), ...SI(348, 451, 464, 482, 498, 553),
    ]),
  ], ['No more than one B-list course outside S&I (IM 345 and IM 475 count as S&I).']),
];

// =====================================================================
// MINORS
// =====================================================================

const minor = (p: Omit<Program, 'kind'>): Program => ({ ...p, kind: 'minor' });

export const MINORS: Program[] = [
  minor({
    id: 'minor-math',
    name: 'Mathematics',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/mathematics-statistics/minors/',
    sections: [
      {
        title: 'Minor in Mathematics',
        reqs: [
          one('Calculus II prerequisite (MA 124, 127 or 129)', MA(124, 127, 129)),
          one('Multivariate calculus', MA(225, 230)),
          one('Differential equations', MA(226, 231)),
          one('Linear algebra', MA(242, 442)),
          pat('Two MA courses numbered 400+', 2, { prefixes: ['CAS MA'], min: 400 }),
        ],
      },
    ],
    notes: ['Minimum grade C. CS 111 strongly recommended.'],
  }),
  minor({
    id: 'minor-stats-math',
    name: 'Statistics (Mathematical Statistics track)',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/mathematics-statistics/minors/',
    sections: [
      {
        title: 'Minor in Statistics: Mathematical Statistics',
        reqs: [
          one('Calculus II prerequisite', MA(124, 127, 129)),
          req('CAS MA 213'),
          req('CAS MA 214'),
          one('Multivariate calculus', MA(225, 230)),
          pick('Two of MA 581 / 582 / 583', 2, MA(581, 582, 583)),
        ],
      },
    ],
    notes: ['Minimum grade C.'],
  }),
  minor({
    id: 'minor-stats-methods',
    name: 'Statistics (Statistical Methods track)',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/mathematics-statistics/minors/',
    sections: [
      {
        title: 'Minor in Statistics: Statistical Methods',
        reqs: [
          one('Statistics I', MA(115, 213)),
          one('Statistics II', MA(116, 214)),
          req('CAS MA 416'),
          req('CAS MA 684'),
          pat('One MA/CS course at the 400–600 level (advisor approved)', 1, { prefixes: ['CAS MA', 'CAS CS'], min: 400, max: 699 }),
          pat('One more MA or CS course (advisor approved)', 1, { prefixes: ['CAS MA', 'CAS CS'] }),
        ],
      },
    ],
    notes: ['Minimum grade C. At most one of MA 581 / MA 681 may count.'],
  }),
  minor({
    id: 'minor-econ',
    name: 'Economics',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/economics/minor/',
    sections: [
      {
        title: 'Minor in Economics',
        reqs: [
          one('Intro Microeconomics', [...EC(101), ...BE(101)]),
          one('Intro Macroeconomics', [...EC(102), ...BE(102)]),
          one('Intermediate Micro', EC(201, 221)),
          one('Intermediate Macro', EC(202, 222)),
          pat('Three more EC courses (EC 203/223, 204/224, or 320–599)', 3, { prefixes: ['CAS EC'], min: 320, max: 599 },
            'If you took QST BA/QM 221, MA 115, or MA 213, EC 203/223 cannot count as an elective.', EC(203, 223, 204, 224)),
        ],
      },
    ],
    notes: ['Minimum grade C. At most two 200+ courses transferred in after matriculation.'],
  }),
  minor({
    id: 'minor-bam',
    name: 'Business Administration & Management',
    school: 'QST',
    url: 'https://www.bu.edu/academics/questrom/programs/minor-in-business-administration-management/',
    sections: [
      {
        title: 'Minor in Business Administration & Management',
        reqs: [
          one('Microeconomics', [...EC(101), ...BE(101)]),
          req('QST AC 221'),
          req('QST SM 131'),
          pick('Four electives', 4, [
            ...EC(102), ...BE(102), ...AC(322), ...BA(221, 222, 223), 'QST QM 222', ...BE(325, 350), ...FE(223), ...IM(345, 475),
            ...IS(223), ...LA(245), ...MK(223, 345), ...MO(221, 356, 448, 460), ...OM(223, 353),
            ...SI(250, 340, 344, 348, 451, 453, 464, 480), ...SM(275),
          ]),
        ],
      },
    ],
    exclusive: [[...EC(102), ...BE(102)], [...BA(222, 223), 'QST QM 222']],
    notes: [
      'Minimum grade C-. Max 8 units from any one department; max 2 transfer courses; 12+ units unique to the minor.',
    ],
  }),
  minor({
    id: 'minor-ie',
    name: 'Innovation & Entrepreneurship',
    school: 'QST',
    url: 'https://www.bu.edu/academics/questrom/programs/minor-in-innovation-entrepreneurship/',
    sections: [
      {
        title: 'Minor in Innovation & Entrepreneurship',
        reqs: [
          req('QST SI 250'),
          pick('Entrepreneurship elective (at least 1)', 1, [
            'CAS EC 332', ...FE(455), ...SI(344, 445, 464, 471),
            'COM FT 552', 'COM FT 591', 'ENG ME 502', 'HUB XC 433', ...MO(356), ...SI(340, 480, 482), 'SHA HF 150', 'SHA HF 303', 'SHA HF 307',
          ]),
          pick('Three more electives (Entrepreneurship / Creating Impact / Innovator’s Toolkit / Communication)', 3, [
            'CAS EC 332', ...FE(455), ...SI(344, 445, 464, 471), 'COM FT 552', 'COM FT 591', 'ENG ME 502', ...MO(356), ...SI(340, 480, 482),
            'SHA HF 150', 'SHA HF 303', 'SHA HF 307',
            'CAS AN 348', ...EC(320, 387), 'CAS EE 150', 'CAS EE 519', 'CAS EE 524', 'CAS HI 291', 'CAS HI 292', 'CAS HI 316',
            ...IR(304, 593, 594, 599), 'CAS SO 215', 'CFA FA 510', 'CFA FA 520', 'HUB XC 410', 'HUB XC 420', 'HUB XC 422', 'HUB XC 433',
            ...BE(325), ...SI(453),
            'CAS CS 103', 'CAS CS 501', ...EC(323), 'CAS WR 318', 'CFA FA 369', 'COM CM 215', 'COM CM 217', 'HUB IC 203', 'HUB XC 475',
            ...LA(245), ...MO(221, 460), ...SI(348, 451), ...SM(275),
            'COM CM 211', 'COM CO 101', 'COM CO 201', 'COM JO 205',
          ]),
        ],
      },
    ],
    notes: ['20 units total, 12+ units unique to the minor. At most one Communication course.'],
  }),
  minor({
    id: 'minor-cs',
    name: 'Computer Science',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/computer-science/minor/',
    sections: [
      {
        title: 'Minor in Computer Science',
        reqs: [
          req('CAS CS 111'),
          req('CAS CS 112'),
          one('Theory / math foundation', CS(131, 132, 235, 237)),
          pat('Two of CS 210 or CS 300+', 2, { prefixes: ['CAS CS'], min: 300 }, undefined, CS(210)),
          pat('One more CS course', 1, { prefixes: ['CAS CS'] }),
        ],
      },
    ],
    notes: ['Grade C or higher. At least four courses from the CS department.'],
  }),
  minor({
    id: 'minor-ds',
    name: 'Data Science',
    school: 'CDS',
    url: 'https://www.bu.edu/academics/cds/programs/minor-in-data-science/',
    sections: [
      {
        title: 'Minor in Data Science',
        reqs: [
          req('CDS DS 110'),
          one('Mathematical foundation', DS(120, 121, 122)),
          pick('Three core courses (2+ subjects)', 3, [...DS(210, 310, 320, 340, 380), ...MA(214)]),
          pat('One more CDS elective or practicum', 1, { prefixes: ['CDS DS'], min: 200 }),
        ],
      },
    ],
    notes: [
      '24 units total; at least 16 must be CDS-offered; up to 8 units of practicum/directed study.',
      'Electives: any "methodology" or "in-the-field" course from the BS in Data Science.',
    ],
  }),
  minor({
    id: 'minor-philosophy',
    name: 'Philosophy',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/philosophy/minor/',
    sections: [
      {
        title: 'Minor in Philosophy',
        reqs: [
          req('CAS PH 300'),
          req('CAS PH 310'),
          pat('One 400-level PH course', 1, { prefixes: ['CAS PH'], min: 400, max: 499 }),
          pat('One PH course at the 200 level or higher', 1, { prefixes: ['CAS PH'], min: 200 }),
          pat('One other PH course', 1, { prefixes: ['CAS PH'] }),
        ],
      },
    ],
    notes: ['Grade C or higher.'],
  }),
  minor({
    id: 'minor-psych',
    name: 'Psychology',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/psychology/minor/',
    sections: [
      {
        title: 'Minor in Psychology',
        reqs: [
          req('CAS PS 101'),
          one('Group A course', PS(222, 231, 234, 333, 336, 337, 338, 339)),
          one('Group B course', PS(241, 251, 261, 370, 371)),
          pat('Three more PS courses at 300+', 3, { prefixes: ['CAS PS'], min: 300, exclude: PS(211, 212) },
            'Bulletin: five principal courses at 200+, at least three at 300+. This app requires the three non-group courses to be 300+.'),
          one('Related statistics course', [...MA(115, 213), ...PS(211, 212)]),
        ],
      },
    ],
    notes: ['At most 2 transfer courses outside CAS toward the five principal courses.'],
  }),
  minor({
    id: 'minor-polisci',
    name: 'Political Science',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/political-science/minor/',
    sections: [
      {
        title: 'Minor in Political Science',
        reqs: [
          pick('Two intro courses', 2, PO(111, 141, 151, 171, 191)),
          pat('Four PO courses numbered 200–599', 4, { prefixes: ['CAS PO'], min: 200, max: 599 }),
        ],
      },
    ],
    notes: ['Grade C or higher.'],
  }),
  minor({
    id: 'minor-history',
    name: 'History',
    school: 'CAS',
    url: 'https://www.bu.edu/academics/cas/programs/history/minor/',
    sections: [
      {
        title: 'Minor in History',
        reqs: [
          pat('One seminar (HI 400/500 level)', 1, { prefixes: ['CAS HI'], min: 400, max: 599 }),
          pat('Three HI courses at 200+', 3, { prefixes: ['CAS HI'], min: 200 }),
          pat('Two more HI courses (any level)', 2, { prefixes: ['CAS HI'] }),
        ],
      },
    ],
    notes: ['Grade C or higher. At least three courses taken at BU.'],
  }),
  minor({
    id: 'minor-ir',
    name: 'International Relations',
    school: 'Pardee',
    url: 'https://www.bu.edu/academics/cas/programs/international-relations/minor/',
    sections: [
      {
        title: 'Minor in International Relations',
        reqs: [
          req('CAS IR 271'),
          one('International economics', [...IR(292, 399), ...EC(392), ...IM(345)], 'EC 101 & 102 are prerequisites.'),
          req('CAS IR 349'),
          req('CAS IR 350'),
          pat('Two IR track electives', 2, { prefixes: ['CAS IR'], min: 200 },
            'Must come from one of the BA in IR track lists. The app accepts any IR 200+ course.'),
        ],
      },
    ],
    notes: ['Grade C or higher.'],
  }),
];

/** Hand-verified majors (requirements transcribed and checked against the Bulletin). */
// =====================================================================
// COLLEGE OF GENERAL STUDIES (two-year core; turned on by the CGS checkbox, not the program pickers)
// Sources (read 2026-12-02):
//  - Bulletin, Program of Study: https://www.bu.edu/academics/cgs/programs/program-of-study/
//  - CGS Curriculum Guide: https://www.bu.edu/cgs/resources/academic-advising/academics/cgs-curriculum/
//  - Class of 2029 / 2030 registration guidelines (term placement, summer teams, CGS-specific AP credit):
//    https://www.bu.edu/cgs/resources/academic-advising/registration/
// The Bulletin lists the summer courses as HU/RH/SS 104; the course catalog has them as 104E (abroad).
// Both codes are accepted.
// =====================================================================

const CGS = (dept: string) => pre('CGS', dept);
const CGS_RH = CGS('RH');
const CGS_HU = CGS('HU');
const CGS_SS = CGS('SS');

export const CGS_PROGRAM: Program = {
  id: 'cgs-core',
  name: 'College of General Studies program',
  kind: 'core',
  school: 'CGS',
  url: 'https://www.bu.edu/academics/cgs/programs/program-of-study/',
  sections: [
    {
      title: 'Rhetoric (required, first year)',
      reqs: [req('CGS RH 103'), one('CGS RH 104 (summer term)', CGS_RH('104E', 104))],
    },
    {
      title: 'Humanities (3 courses)',
      reqs: [
        one('CGS HU 104 (summer term, required)', CGS_HU('104E', 104)),
        pick('Two of CGS HU 103, HU 201, HU 202', 2, CGS_HU(103, 201, 202)),
      ],
    },
    {
      title: 'Social Sciences (3 courses)',
      reqs: [
        one('CGS SS 104 (summer term, required)', CGS_SS('104E', 104)),
        pick('Two of CGS SS 103, SS 201, SS 202', 2, CGS_SS(103, 201, 202)),
      ],
    },
    {
      title: 'Natural Sciences (required, sophomore year)',
      reqs: [req('CGS NS 201'), req('CGS NS 202')],
    },
    {
      title: 'Electives outside CGS',
      reqs: [
        pat('20 elective units in other BU schools (5 courses)', 5, { notPrefixes: ['CGS'] },
          'Taken during your two CGS years (at least one per fall and spring term), usually toward your intended major.'),
      ],
    },
  ],
  notes: [
    'To continue into a BU degree program after sophomore year: complete all CGS requirements, at least 63 units in total (at least 43 in CGS plus 20 elective units elsewhere at BU), and a cumulative GPA of 2.00 or higher.',
    'Continuing into CFA also requires an audition or portfolio review.',
    'The 20 elective units must be taken during your two CGS years. The app counts any non-CGS course, so check that yours are in your first four terms.',
    'Summer term: Team A is in Boston (Summer 1, New England Studies). Teams C–E are in London for Summer 1, and teams F–H are in London for Summer 2. Your spring CGS team decides it, and a spot on a particular team is not guaranteed.',
    'All your CGS course sections must start with the same team letter.',
    'CGS-specific AP/IB credit (confirm with your CGS advisor): AP Biology 4 counts as NS 201 (SI1), and AP Biology 5 as NS 201 + NS 202 (SI1, SI2). AP English Literature 4–5 counts as HU 103 (no Hub units). IB Philosophy HL 5+ counts as HU 201 (PLM).',
    'Students in some science majors may substitute required science courses for one or both CGS Natural Science courses (see the CGS Academic Pathways and your advisor).',
    'CGS courses earned elsewhere count only with a grade of C or higher, and outside courses never satisfy BU Hub requirements.',
  ],
};
export const CGS_ID = CGS_PROGRAM.id;

export const VERIFIED_MAJORS: Program[] = [MATH_BA, ECON_BA, ECON_MATH_BA, CS_BA, BSBA];
export const VERIFIED_MINORS: Program[] = MINORS;

// ---------------------------------------------------------------------------
// Auto-imported programs (scripts/scrape_bulletin.py). Requirements are parsed
// heuristically from Bulletin prose, so they are flagged `auto` in the UI.
// Hand-verified programs win when both exist for the same Bulletin page.
// ---------------------------------------------------------------------------
const normUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '').toLowerCase();
const verifiedUrls = new Set([...VERIFIED_MAJORS, ...CONCENTRATIONS, ...VERIFIED_MINORS].map((p) => normUrl(p.url)));
// The Math/Stats minors page holds both minors; the curated versions cover it.
const AUTO: Program[] = (generatedPrograms as unknown as Program[])
  .filter((p) => !verifiedUrls.has(normUrl(p.url)))
  .map((p) => ({ ...p, auto: true }));

export const AUTO_MAJORS = AUTO.filter((p) => p.kind === 'major');
export const AUTO_MINORS = AUTO.filter((p) => p.kind === 'minor');

export const MAJORS: Program[] = [...VERIFIED_MAJORS, ...AUTO_MAJORS];
export const ALL_MINORS: Program[] = [...VERIFIED_MINORS, ...AUTO_MINORS];

export const ALL_PROGRAMS: Record<string, Program> = Object.fromEntries(
  [...MAJORS, ...CONCENTRATIONS, ...ALL_MINORS, CGS_PROGRAM].map((p) => [p.id, p]),
);

export const BSBA_ID = BSBA.id;
