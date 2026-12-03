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

import type { Course, HubArea } from '../types';
import generatedCourses from './generated/courses.json';

/*
 * Course catalog.
 *
 * Titles, prerequisites and Hub units marked as loaded came from the BU Bulletin
 * course pages (https://www.bu.edu/academics/<school>/courses/<code>/) read on
 * 2026-12-02. Courses built with `U()` were referenced by a program's
 * requirements but their course page was not read: their Hub units and
 * prerequisites are unknown, and the app shows that. Any course can be edited
 * in the app (Hub units, credits, prerequisites), and the edit is saved as an override.
 *
 * Prereq syntax: `&` and, `|` or, parentheses, `~` = may be taken concurrently.
 * Two-part codes ("MA 123") are expanded with the course's own school.
 */

function expandPrereq(expr: string, school: string): string {
  // Expand atoms like "MA 123" -> "CAS MA 123" (keep 3-part codes as-is).
  return expr.replace(/(~?)(\b[A-Z]{3,4} )?(\b[A-Z]{2} \d{3}[A-Z0-9]*)/g, (_m, tilde, sch, rest) =>
    `${tilde}${sch ? sch : school + ' '}${rest}`,
  );
}

/** Known course: hub string ("" = none listed on the Bulletin page). */
function C(
  code: string,
  title: string,
  hub: string,
  prereq = '',
  extra: Partial<Course> = {},
): Course {
  const school = code.split(' ')[0];
  return {
    code,
    title,
    credits: 4,
    hub: hub.split(/\s+/).filter(Boolean) as HubArea[],
    prereq: prereq ? expandPrereq(prereq, school) : '',
    ...extra,
  };
}

/** Referenced course whose Bulletin page wasn't read (hub & prereqs unknown). */
function U(code: string, title: string, extra: Partial<Course> = {}): Course {
  return { code, title, credits: 4, prereqUnknown: true, ...extra };
}

const LIST: Course[] = [
  // ---------------- CAS Mathematics & Statistics ----------------
  U('CAS MA 113', 'Elementary Statistics'),
  C('CAS MA 115', 'Statistics 1', 'CRT QR2'),
  C('CAS MA 116', 'Statistics 2', 'CRT QR2', 'MA 115'),
  C('CAS MA 121', 'Calculus for the Life and Social Sciences 1', 'CRT QR2 SO2'),
  C('CAS MA 122', 'Calculus for the Life and Social Sciences 2', 'CRT QR2 SO2', 'MA 121 | MA 123'),
  C('CAS MA 123', 'Calculus 1', 'CRT QR2'),
  C('CAS MA 124', 'Calculus 2', 'CRT QR2 SI2', 'MA 121 | MA 123'),
  U('CAS MA 127', 'Calculus II (alternate)'),
  U('CAS MA 129', 'Calculus II (for students with AP credit for MA 123)', {
    note: 'May be taken for units by students with AP units for CAS MA 124.',
  }),
  C('CAS MA 193', 'Discrete Mathematics for Engineering', 'CRT', '', { credits: 2 }),
  C('CAS MA 213', 'Basic Statistics and Probability', 'CRT QR2 TWC'),
  C('CAS MA 214', 'Applied Statistics', 'CRT QR2 TWC', 'MA 213 | MA 115 | MA 113 | CDS DS 122 | CAS CS 237'),
  C('CAS MA 225', 'Multivariate Calculus', 'CRT QR2', 'MA 124 | MA 129'),
  C('CAS MA 226', 'Differential Equations', 'CRT', 'MA 225 | MA 230'),
  C('CAS MA 230', 'Honors-Level Vector Calculus', 'CRT', 'MA 124 | MA 129'),
  C('CAS MA 231', 'Honors-Level Differential Equations', 'CRT', 'MA 225 | MA 230'),
  C('CAS MA 242', 'Linear Algebra', 'CRT QR2', 'MA 121 | MA 123 | MA 129'),
  C('CAS MA 293', 'Discrete Mathematics', 'CRT'),
  C('CAS MA 294', 'Applied Abstract Algebra', 'CRT', 'MA 293', {
    note: 'May not be taken after MA 541 or MA 542.',
  }),
  C('CAS MA 411', 'Advanced Calculus', '', '(MA 225 | MA 230) & (MA 242 | MA 442)'),
  C('CAS MA 412', 'Complex Variables', '', 'MA 225 | MA 230'),
  C('CAS MA 415', 'Data Science in R', 'CRT',
    '(CAS CS 111 | CDS DS 110 | ENG EK 125) & (MA 113 | MA 115 | MA 116 | MA 213 | MA 214 | MA 582)'),
  C('CAS MA 416', 'Analysis of Variance', 'CRT', 'MA 116 | MA 214'),
  C('CAS MA 433', 'Graph Theory', '', '(MA 242 | MA 442) & MA 293'),
  C('CAS MA 442', 'Honors-Level Linear Algebra', 'CRT', 'MA 121 | MA 123 | MA 129'),
  C('CAS MA 511', 'Introduction to Analysis I', '', 'MA 225 | MA 230'),
  C('CAS MA 512', 'Introduction to Analysis II', '', 'MA 511'),
  U('CAS MA 539', 'Methods of Scientific Computing'),
  C('CAS MA 541', 'Modern Algebra I', '', 'MA 242 | MA 442'),
  C('CAS MA 542', 'Modern Algebra II', '', 'MA 541'),
  C('CAS MA 555', 'Numerical Analysis I', '', '(MA 225 | MA 230) & (MA 242 | MA 442 | ENG EK 103 | CAS CS 132 | CDS DS 121)'),
  U('CAS MA 556', 'Numerical Analysis II'),
  U('CAS MA 561', 'Methods of Applied Mathematics I'),
  U('CAS MA 562', 'Methods of Applied Mathematics II'),
  U('CAS MA 565', 'Mathematical Models in the Life Sciences'),
  U('CAS MA 568', 'Statistical Analysis of Point Process Data'),
  C('CAS MA 569', 'Optimization Methods of Operations Research', '',
    '(MA 225 | MA 230 | CDS DS 122) & (MA 242 | MA 442 | ENG EK 103)'),
  C('CAS MA 570', 'Stochastic Methods of Operations Research', '',
    '(MA 225 | MA 230 | CDS DS 122) & (MA 242 | MA 442 | ENG EK 103 | CAS CS 132)'),
  C('CAS MA 573', 'Qualitative Theory of Ordinary Differential Equations', '',
    '(MA 225 | MA 230) & (MA 226 | MA 231) & (MA 242 | MA 442)'),
  C('CAS MA 575', 'Linear Models', 'QR2 TWC',
    '(MA 214 | MA 116) & (MA 581 | ENG EK 381 | ENG EK 500 | CAS CS 237) & (MA 242 | MA 442 | ENG EK 103 | CDS DS 121 | CAS CS 132)'),
  C('CAS MA 577', 'Mathematics of Financial Derivatives', '', 'MA 581 | ENG EK 381 | ENG EK 500'),
  U('CAS MA 579', 'Numerical Methods for Biological Sciences'),
  C('CAS MA 581', 'Probability', '', 'MA 225 | MA 230 | CDS DS 122'),
  C('CAS MA 582', 'Mathematical Statistics', '', 'MA 581 | ENG EK 381 | ENG EK 500'),
  C('CAS MA 583', 'Introduction to Stochastic Processes', '', 'MA 581 | ENG EK 381 | ENG EK 500'),
  U('CAS MA 584', 'Multivariate Statistical Analysis'),
  C('CAS MA 585', 'Time Series and Forecasting', '', 'MA 581 | ENG EK 381 | ENG EK 500'),
  C('CAS MA 589', 'Computational Statistics', '', 'MA 575'),
  U('CAS MA 684', 'Applied Multiple Regression and Multivariable Methods'),
  U('CAS MA 713', 'Functions of a Complex Variable I'),

  // ---------------- Computer Science / Data Science ----------------
  U('CAS CS 101', 'Introduction to Computing'),
  U('CAS CS 105', 'Introduction to Databases and Data Mining'),
  U('CAS CS 108', 'Application Programming'),
  C('CAS CS 111', 'Introduction to Computer Science 1', 'CRI CRT QR2'),
  C('CAS CS 112', 'Introduction to Computer Science 2', 'CRI CRT QR2', 'CS 111'),
  C('CAS CS 131', 'Combinatoric Structures', 'CRT QR2'),
  U('CAS CS 132', 'Geometric Algorithms'),
  U('CAS CS 210', 'Computer Systems'),
  U('CAS CS 235', 'Algebraic Algorithms'),
  U('CAS CS 237', 'Probability in Computing'),
  U('CAS CS 330', 'Introduction to Analysis of Algorithms'),
  U('CDS DS 100', 'Data Speak Louder than Words'),
  C('CDS DS 110', 'Introduction to Data Science with Python', 'QR1 TWC'),
  U('CDS DS 120', 'Foundations of Data Science I'),
  U('CDS DS 121', 'Foundations of Data Science II'),
  U('CDS DS 122', 'Foundations of Data Science III'),
  U('CDS DS 210', 'Programming for Data Science'),
  U('CDS DS 310', 'Data Mechanics'),
  U('CDS DS 320', 'Algorithms for Data Science'),
  U('CDS DS 340', 'Introduction to Machine Learning and AI'),
  U('CDS DS 380', 'Data, Society and Ethics'),

  // ---------------- CAS Economics ----------------
  C('CAS EC 101', 'Introductory Microeconomic Analysis', 'CRT ETR SO1'),
  C('CAS EC 102', 'Introductory Macroeconomic Analysis', 'GCI SO1'),
  C('CAS EC 201', 'Intermediate Microeconomic Analysis', 'CRT SO2',
    'EC 101 & (MA 121 | MA 123 | MA 122 | MA 124 | MA 129)', {
      note: 'Calculus (MA 121/122/123/124/127/129 or AP 4+) must be completed first. Dept. recommends not taking EC 201 and EC 202 in the same semester.',
    }),
  C('CAS EC 202', 'Intermediate Macroeconomic Analysis', 'CRT SO2', 'EC 102'),
  C('CAS EC 203', 'Empirical Economics 1', 'QR1', 'EC 101 & EC 102'),
  C('CAS EC 204', 'Empirical Economics 2', 'QR2 RIL', 'EC 101 & EC 102 & EC 203', {
    note: 'No transfer courses accepted for EC 204.',
  }),
  C('CAS EC 221', 'Intermediate Microeconomic Theory', 'CRT QR1 SO2', 'EC 101 & EC 102 & MA 225'),
  C('CAS EC 222', 'Intermediate Macroeconomic Theory', 'CRT QR1 SO2', 'EC 101 & EC 102 & MA 225 & EC 221'),
  C('CAS EC 223', 'Statistical Analysis', 'CRT QR1', 'EC 101 & EC 102 & MA 225'),
  C('CAS EC 224', 'Econometric Analysis', 'CRT QR2', 'EC 101 & EC 102 & EC 223 & MA 225 & MA 242'),
  C('CAS EC 320', 'Economics of Less-Developed Regions', 'ETR SO2', 'EC 101 & EC 102 & EC 201 & EC 203'),
  C('CAS EC 323', 'Behavioral Economics', 'CRT SO2', 'EC 201 & EC 203'),
  C('CAS EC 325', 'The Economics of Poverty and Discrimination in the United States', 'CRT IIC QR2', 'EC 201 & EC 203'),
  U('CAS EC 332', 'Economics of Entrepreneurship'),
  C('CAS EC 333', 'Market Organization and Public Policy', 'CRT ETR HCO', 'EC 201'),
  C('CAS EC 341', 'Monetary and Banking Institutions', 'CRT SO1', 'EC 101 & EC 102 & EC 202'),
  C('CAS EC 363', 'Race and the Development of the American Economy: A Global Perspective', 'HCO SO2', 'EC 101'),
  C('CAS EC 369', 'Economic Development of Latin America', 'CRT GCI HCO', 'EC 101 & EC 102'),
  C('CAS EC 370', 'The Chinese Economy', '', 'EC 201 & EC 202 & EC 203'),
  C('CAS EC 387', 'Introduction to Health Economics', 'QR1 SO2', 'EC 201'),
  C('CAS EC 391', 'International Trade', 'SO2', 'EC 201'),
  C('CAS EC 392', 'International Macroeconomics', 'SO2', 'EC 202 & EC 203 & ~EC 204'),
  C('CAS EC 401', 'Senior Independent Work (Honors I)', 'CRT RIL',
    '(WR 120 | WR 100) & EC 201 & EC 202 & EC 203 & EC 204', {
      note: 'Requires acceptance into the Economics honors program (3.7+ GPA in econ).',
    }),
  C('CAS EC 402', 'Senior Independent Work (Honors II)', 'CRT RIL WIN', 'EC 401'),
  C('CAS EC 445', 'Economics of Risk and Uncertainty', 'QR1 SO2',
    'EC 201 & EC 202 & EC 203 & EC 204 & (MA 121 | MA 123)'),
  C('CAS EC 501', 'Microeconomic Theory', '', 'EC 201 & (EC 505 | MA 225)', {
    note: 'Graduate-level: undergraduates need instructor permission.',
  }),
  C('CAS EC 502', 'Macroeconomic Theory', '', 'EC 202', { note: 'Graduate-level: needs instructor permission.' }),
  C('CAS EC 505', 'Elementary Mathematical Economics', '', 'MA 121', {
    note: 'Graduate-level. Cannot count as an elective in the Economics & Mathematics major.',
  }),
  C('CAS EC 507', 'Statistics for Economists', '', 'EC 203', { note: 'Graduate-level: needs instructor permission.' }),
  C('CAS EC 508', 'Econometrics', '', 'EC 507 & EC 204', { note: 'Graduate-level: needs instructor permission.' }),

  // ---------------- Writing ----------------
  C('CAS WR 100', 'Writing Seminar', 'FYW'),
  C('CAS WR 112', 'Critical Literacies for ELL', 'GCI'),
  C('CAS WR 120', 'First-Year Writing Seminar', 'FYW'),
  C('CAS WR 151', 'Writing, Research & Inquiry with Oral and/or Signed Expression', 'OSC RIL WRI', 'WR 120 | WR 100'),
  C('CAS WR 152', 'Writing, Research & Inquiry with Digital/Multimedia Expression', 'DME RIL WRI', 'WR 120 | WR 100'),
  C('CAS WR 153', 'Writing, Research & Inquiry with Creativity/Innovation', 'CRI RIL WRI', 'WR 120 | WR 100'),

  // ---------------- Questrom core ----------------
  C('QST SM 131', 'Business, Markets, and Society', 'ETR RIL TWC', '', {
    note: 'First-year Questrom students take it in their first term. Open to non-Questrom students after one full-time BU term.',
  }),
  C('QST SM 275', 'Critical and Analytic Thinking for Business', 'OSC RIL WRI', 'CAS WR 120 & ~SM 131'),
  C('QST AC 221', 'Financial Accounting', '', '~SM 131'),
  C('QST BA 221', 'Introduction to Data and Business Analytics', 'QR1', '~SM 131', { note: 'Formerly QST QM 221.' }),
  C('QST BA 222', 'Modeling Business Decisions and Market Outcomes with Spreadsheets and Statistical Programming', 'QR2', 'BA 221', {
    note: 'Cannot take both BA 222 and BA 223. Business Analytics concentrators should take BA 222.',
  }),
  C('QST BA 223', 'Business Modeling with Spreadsheets', 'QR2', 'BA 221', { note: 'Cannot take both BA 222 and BA 223.' }),
  C('QST FE 223', 'Introduction to Corporate Finance', '', 'AC 221', { standing: 2 }),
  C('QST IS 223', 'Information Systems and Emerging Technologies in Business', '', 'SM 131'),
  C('QST LA 245', 'Business Law, Contracts, and Regulation', '', 'SM 131'),
  C('QST MK 223', 'Marketing: Concepts to Consumers', '', 'SM 131 & ~BA 221', { standing: 2 }),
  C('QST MO 221', 'Leading People and Teams', 'TWC', 'SM 131'),
  C('QST OM 223', 'Creating Value through Operations & Supply Chain Management', '',
    'SM 131 & (CAS EC 101 | BE 101) & ~BA 221', { standing: 2 }),
  C('QST XP 298', 'Innovation Project (Core Innovation Project)', 'CRI DME TWC', 'MO 221 & SM 275', {
    note: 'Questrom BSBA students only. Typically taken sophomore year.',
  }),
  C('QST SI 422', 'Strategy, Innovation, and Global Competition', 'CRI GCI WIN', 'FE 223 & MK 223 & OM 223 & XP 298'),
  C('QST XP 301', 'Global Business Experience', '', '', { credits: 1, standing: 2 }),
  C('QST ES 110', 'Explore Your Career', '', '', { credits: 1 }),
  C('QST ES 210', 'Build Your Career Toolkit', '', 'ES 110', { credits: 1 }),
  C('QST ES 215', 'Career Toolkit for Transfer Students', '', '', { credits: 2, prereqUnknown: true }),
  C('QST ES 310', 'Implement Your Career Plan', '', 'ES 210 | ES 215', { credits: 1, standing: 3 }),
  C('QST BE 101', 'Introductory Microeconomics for Business and Strategy', 'CRT ETR SO1', '', {
    note: 'Questrom BSBA first-years only. Take either BE 101 or CAS EC 101, not both.',
  }),
  C('QST BE 102', 'Introduction to Macroeconomics for Business', 'GCI SO1', 'CAS EC 101 | BE 101'),

  // ---------------- Questrom upper-level (concentrations) ----------------
  C('QST AC 322', 'Managerial Accounting', '', '~AC 221', { note: 'Formerly QST AC 222.' }),
  C('QST AC 347', 'Intermediate Accounting 1', '', 'AC 221 & ~AC 322'),
  C('QST AC 348', 'Intermediate Accounting 2', '', 'AC 347'),
  U('QST AC 414', 'Financial Statement Analysis'),
  U('QST AC 420', 'Introduction to Financial Analytics'),
  U('QST AC 431', 'Action Learning Lab: Sustainability Reporting'),
  U('QST AC 498', 'Directed Study: Accounting'),
  U('QST AC 530', 'Gen AI and Financial Research', { credits: 2 }),
  U('QST AC 565', 'Auditing'),
  U('QST AC 569', 'Principles of Income Taxation 1'),
  C('QST BA 305', 'Business Decision-Making with Data', '', 'BA 222 & (CAS CS 111 | CDS DS 110)'),
  U('QST BA 320', 'Health Analytics'),
  C('QST BA 325', 'Action Learning Lab: Applied Analytics', '', 'BA 305 & XP 298', { standing: 3 }),
  U('QST BA 498', 'Directed Study: Business Analytics'),
  U('QST BA 510', 'Neural Networks and AI'),
  U('QST BA 572', 'Business Experiments and Causal Methods'),
  U('QST BA 576', 'Machine Learning for Business Analytics'),
  U('QST BE 325', 'Strategy in the Health and Life Science Sector'),
  U('QST BE 350', 'The Psychology of Decision Making'),
  C('QST FE 325', 'Action Learning Lab: Analysis of Industry Relative Value', '', 'FE 223 & XP 298', { standing: 3 }),
  U('QST FE 342', 'Money, Financial Markets, and Economic Activity'),
  U('QST FE 427', 'International Financial Management'),
  C('QST FE 429', 'Futures, Options, and Financial Risk Management', '', 'FE 445'),
  U('QST FE 430', 'Entertainment Finance (Los Angeles)'),
  U('QST FE 433', 'ESG Investing'),
  C('QST FE 445', 'Investment Analysis and Portfolio Management', '', 'FE 223 & ~XP 298', { standing: 3 }),
  C('QST FE 449', 'Corporate Financial Management', '', 'FE 223 & ~XP 298', { standing: 3 }),
  C('QST FE 454', 'Investment Banking', '', 'FE 223 & ~XP 298', { standing: 3 }),
  U('QST FE 455', 'Financing New Ventures'),
  U('QST FE 456', 'Fixed Income Analysis'),
  U('QST FE 457', 'Credit Analysis'),
  C('QST FE 458', 'Equities and Securities Analysis', '', 'FE 223 & ~XP 298', { standing: 3 }),
  C('QST FE 459', 'Programming for Investments', '', '(CAS CS 108 | CAS CS 111) & FE 445'),
  U('QST FE 460', 'Equity Analysis for Strategic Decisionmaking'),
  C('QST FE 469', 'Real Estate Finance', '', 'FE 223 & ~XP 298', { standing: 3 }),
  U('QST FE 498', 'Directed Study in Finance'),
  U('QST FE 550', 'Private Equity: Leveraged Buyouts'),
  U('QST FE 555', 'AI for Financial Analysis'),
  U('QST FE 560', 'Behavioral Finance'),
  U('QST FE 562', 'Business Valuation'),
  C('QST IM 345', 'Global Business Environment', '', 'CAS EC 101 & CAS EC 102', { standing: 3 }),
  U('QST IM 430', 'Leading in a Global Environment'),
  U('QST IM 445', 'Multinational Management'),
  U('QST IM 471', 'Made in Italy (Padua)'),
  U('QST IM 475', 'Global Management Experience'),
  U('QST IS 428', 'Managing Information Security'),
  C('QST IS 467', 'Agile Development Methodologies', '',
    'IS 223 & (~BA 222 | ~CAS CS 105 | ~CAS CS 108 | ~CAS CS 111 | ~CDS DS 110)'),
  U('QST IS 469', 'Designing Information Systems'),
  C('QST IS 474', 'Action Learning Lab: Platform Strategies', '', 'IS 223 & XP 298', { standing: 3 }),
  U('QST IS 479', 'Innovating with Information Technology (summer)'),
  U('QST IS 498', 'Directed Study: Information Systems'),
  C('QST IS 565', 'Managing Data Resources', '',
    '~IS 223 & (~BA 222 | ~CAS CS 105 | ~CAS CS 108 | ~CAS CS 111 | ~CDS DS 110)'),
  U('QST IS 579', 'Financial Business Modeling with Spreadsheets'),
  C('QST LA 325', 'Action Learning Lab: Legal Foundations of Starting a Business', '', 'LA 245 & XP 298', { standing: 3 }),
  U('QST LA 333', 'Competition Law and Strategy'),
  U('QST LA 346', 'Business, Justice, and Responsibility'),
  U('QST LA 355', 'Employment Law and Public Policy'),
  U('QST LA 360', 'Real Estate Law'),
  U('QST LA 365', 'Securities Regulation'),
  U('QST LA 430', 'Entertainment Law (Los Angeles)'),
  C('QST LA 450', 'Law and Risk Management', '', 'LA 245'),
  U('QST LA 498', 'Directed Study in Law'),
  C('QST MK 345', 'Consumer Insights', '', 'SM 131', { standing: 2 }),
  U('QST MK 435', 'Introduction to the Music Business and Music Marketing (Los Angeles)'),
  C('QST MK 447', 'Action Learning Lab: Marketing Insights', '', 'MK 223 & XP 298', { standing: 3 }),
  U('QST MK 467', 'Global Marketing Management'),
  U('QST MK 470', 'Pricing Strategy and Tactics'),
  U('QST MK 475', 'Luxury Brands'),
  U('QST MK 478', 'Customer Analytics'),
  U('QST MK 487', 'Branding'),
  U('QST MK 498', 'Directed Study in Marketing'),
  C('QST MK 542', 'Digital Marketing Analytics', '', 'MK 223 & XP 298'),
  U('QST MO 356', 'Leadership and Management of Social Enterprises'),
  U('QST MO 441', 'Human Resources: People Strategies to Drive Career Performance'),
  U('QST MO 448', 'Negotiations'),
  C('QST MO 460', 'The Leadership Challenge', 'IIC OSC TWC', '', { standing: 3 }),
  U('QST MO 498', 'Directed Study: Management & Organizations'),
  U('QST MO 520', 'People Analytics'),
  U('QST OM 351', 'Environmentally Sustainable Supply Chains'),
  U('QST OM 353', 'Project Management'),
  C('QST OM 365', 'Action Learning Lab: Improving Business Processes', '', 'BA 221 & XP 298'),
  C('QST OM 440', 'Supply Chain Strategy', '', 'OM 223 & ~XP 298'),
  C('QST OM 441', 'Supply Chain Analysis', '', 'OM 223 & ~XP 298'),
  U('QST OM 467', 'Global Sourcing'),
  U('QST OM 498', 'Directed Study: Operations'),
  U('QST SI 250', 'Ideas to Impact'),
  U('QST SI 340', 'Family Business Management'),
  C('QST SI 344', 'Entrepreneurship: Solving Problems in a Dynamic World', '', 'SM 131 | SI 250', { standing: 2 }),
  U('QST SI 348', 'The Fundamentals of Selling'),
  C('QST SI 360', 'Action Learning Lab: Strategy Consulting', '', 'XP 298'),
  C('QST SI 432', 'Corporate Strategy: Formulation and Implementation', '', 'SI 422'),
  U('QST SI 445', 'Managing a Growing Enterprise'),
  U('QST SI 451', 'Organizing for Design and Innovation'),
  U('QST SI 453', 'Strategies for Environmental Sustainability (old number)'),
  U('QST SI 464', 'Intellectual Property Strategies'),
  U('QST SI 469', 'Real Estate Development'),
  U('QST SI 471', 'International Entrepreneurship'),
  U('QST SI 480', 'Entrepreneurship Elective'),
  U('QST SI 482', 'Strategy for Technology-Based Firms'),
  U('QST SI 498', 'Directed Study in Strategy'),
  U('QST SI 553', 'Strategies for Environmental Sustainability'),

  // ---------------- Other courses referenced by programs ----------------
  U('CAS IR 271', 'Introduction to International Relations'),
  U('CAS IR 292', 'Introduction to International Political Economy'),
  U('CAS IR 322', 'Governing Crises'),
  U('CAS IR 349', 'History of International Relations, 1900–1945'),
  U('CAS IR 350', 'History of International Relations Since 1945'),
  U('CAS IR 399', 'Fundamentals of Global Money'),
  U('CAS PH 300', 'History of Ancient Philosophy'),
  U('CAS PH 310', 'History of Modern Philosophy'),
  U('CAS PS 101', 'General Psychology'),
  U('CAS PO 111', 'Introduction to American Politics'),
  U('CAS PO 141', 'Introduction to Public Policy'),
  U('CAS PO 151', 'Introduction to Comparative Politics'),
  U('CAS PO 171', 'Introduction to International Politics'),
  U('CAS PO 191', 'Introduction to Political Theory'),

  // ---------------- College of General Studies ----------------
  // The CGS Program of Study page lists these as 5 units (the course pages don't state units, so the
  // scrape defaults to 4). Hub units match the "CGS and the BU Hub" chart.
  C('CGS HU 103', 'Literature and Art from the Ancient World to the Enlightenment', 'AEX CRT HCO', '', { credits: 5 }),
  C('CGS HU 104E', 'Literature and Art from the Industrial Revolution to the Digital Revolution', 'AEX CRT HCO', '', { credits: 5 }),
  C('CGS SS 103', 'Politics, Economies, and Social Change in the West: The Ancient World Through the Enlightenment', 'CRT IIC SO1', '', { credits: 5 }),
  C('CGS SS 104E', 'Politics, Economies & Social Change in the West: The Industrial Revolution to the Digital Revolution', 'CRT GCI SO2', '', { credits: 5 }),
  // The Bulletin program page and the Hub chart name the summer courses without the "E" (abroad) suffix,
  // which a Boston summer section may use. No course pages exist; titles/units from the program page,
  // Hub units from the "CGS and the BU Hub" chart.
  C('CGS RH 104', 'Rhetorical Practices from the Industrial Revolution through the Digital Revolution', 'CRT DME FYW'),
  C('CGS HU 104', 'Literature and Art from the Industrial Revolution to the Digital Revolution', 'AEX CRT HCO', '', { credits: 5 }),
  C('CGS SS 104', 'Politics, Economies, and Social Change in the West: The Industrial Revolution to the Digital Revolution', 'CRT GCI SO2', '', { credits: 5 }),

  // ---------------- Named on program pages, but no Bulletin course page (404 on 2026-12-02) ----------------
  // Titles from the Innovation & Entrepreneurship minor page.
  U('ENG ME 502', 'Technology Creation, Protection and Commercialization'),
  U('CAS HI 292', 'Capitalism in America: Economic History of the US'),
  U('CAS HI 316', 'American Urban History'),
  U('CAS IR 599', 'Science, Politics & Climate Change'),
  U('CFA FA 369', 'Art, Community, and Social Engagement'),
  // Retired Questrom codes, still accepted in place of BA 221 / BA 222.
  U('QST QM 221', 'Former Questrom statistics course (now QST BA 221)'),
  U('QST QM 222', 'Former Questrom modeling course (now QST BA 222)'),
];

/** One-way equivalences for prerequisites: key is satisfied by any listed code. */
export const PREREQ_EQUIVALENTS: Record<string, string[]> = {
  'CAS EC 101': ['QST BE 101'],
  'CAS EC 102': ['QST BE 102'],
  'CAS EC 201': ['CAS EC 221'],
  'CAS EC 202': ['CAS EC 222'],
  'CAS EC 203': ['CAS EC 223', 'CAS MA 213', 'CAS MA 115', 'QST BA 221'],
  'CAS EC 204': ['CAS EC 224'],
  'CAS MA 121': ['CAS MA 123'],
  'CAS MA 123': ['CAS MA 129'],
  'CAS MA 124': ['CAS MA 129', 'CAS MA 127'],
  'CAS MA 225': ['CAS MA 230'],
  'CAS MA 226': ['CAS MA 231'],
  'CAS MA 242': ['CAS MA 442'],
  // CGS RH 104 carries the First-Year Writing Seminar Hub unit ("CGS and the BU Hub" chart), so it stands in
  // for WR 120 in "first-year writing" prerequisites. Inferred, not stated as a prereq rule by BU.
  'CAS WR 120': ['CAS WR 100', 'CGS RH 104E', 'CGS RH 104'],
  'QST BA 221': ['QST QM 221'],
  'QST BA 222': ['QST QM 222'],
  'QST AC 322': ['QST AC 222'],
};

interface GeneratedCourse {
  code: string;
  title: string;
  credits?: number;
  hub: string[];
  prereq?: string;
  prereqText?: string;
  prereqUnknown?: boolean;
  standing?: 2 | 3 | 4;
  grad?: boolean;
}

/** Every course in the BU Bulletin, scraped by scripts/scrape_bulletin.py. */
const GENERATED: Record<string, Course> = Object.fromEntries(
  (generatedCourses as GeneratedCourse[]).map((g) => [
    g.code,
    {
      code: g.code,
      title: g.title,
      credits: g.credits ?? 4,
      hub: g.hub as HubArea[],
      prereq: g.prereq ?? '',
      prereqText: g.prereqText,
      prereqUnknown: g.prereqUnknown,
      standing: g.standing,
      grad: g.grad,
    } satisfies Course,
  ]),
);

/**
 * Merge order:
 *  1. scraped Bulletin catalog (every course)
 *  2. hand-verified entries (`C()` above) override the scraped data, keeping the Bulletin's raw prereq text
 *  3. hand-listed `U()` entries are used only when the scrape didn't find the course
 */
function merge(): Record<string, Course> {
  const out: Record<string, Course> = { ...GENERATED };
  for (const c of LIST) {
    const g = GENERATED[c.code];
    if (!g) out[c.code] = c;
    else if (c.hub !== undefined) out[c.code] = { ...c, prereqText: g.prereqText, grad: g.grad };
    else out[c.code] = { ...g, note: c.note ?? g.note, credits: c.credits !== 4 ? c.credits : g.credits };
  }
  return out;
}

export const CATALOG: Record<string, Course> = merge();
export const CATALOG_LIST: Course[] = Object.values(CATALOG).sort((a, b) => a.code.localeCompare(b.code));
