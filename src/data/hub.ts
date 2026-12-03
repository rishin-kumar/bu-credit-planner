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

import type { HubArea, HubReq } from '../types';

// Source: BU Bulletin — https://www.bu.edu/academics/hub and the Hub Area Key
// https://www.bu.edu/hub/about-the-hub/key/ (read 2026-12-02).

export const HUB_AREAS: Record<HubArea, { name: string; capacity: string }> = {
  PLM: { name: "Philosophical Inquiry and Life's Meanings", capacity: 'Philosophical, Aesthetic & Historical Interpretation' },
  AEX: { name: 'Aesthetic Exploration', capacity: 'Philosophical, Aesthetic & Historical Interpretation' },
  HCO: { name: 'Historical Consciousness', capacity: 'Philosophical, Aesthetic & Historical Interpretation' },
  SI1: { name: 'Scientific Inquiry I', capacity: 'Scientific & Social Inquiry' },
  SO1: { name: 'Social Inquiry I', capacity: 'Scientific & Social Inquiry' },
  SI2: { name: 'Scientific Inquiry II', capacity: 'Scientific & Social Inquiry' },
  SO2: { name: 'Social Inquiry II', capacity: 'Scientific & Social Inquiry' },
  QR1: { name: 'Quantitative Reasoning I', capacity: 'Quantitative Reasoning' },
  QR2: { name: 'Quantitative Reasoning II', capacity: 'Quantitative Reasoning' },
  IIC: { name: 'The Individual in Community', capacity: 'Diversity, Civic Engagement & Global Citizenship' },
  GCI: { name: 'Global Citizenship & Intercultural Literacy', capacity: 'Diversity, Civic Engagement & Global Citizenship' },
  ETR: { name: 'Ethical Reasoning', capacity: 'Diversity, Civic Engagement & Global Citizenship' },
  FYW: { name: 'First-Year Writing Seminar', capacity: 'Communication' },
  WRI: { name: 'Writing, Research & Inquiry', capacity: 'Communication' },
  WIN: { name: 'Writing-Intensive Course', capacity: 'Communication' },
  OSC: { name: 'Oral and/or Signed Communication', capacity: 'Communication' },
  DME: { name: 'Digital/Multimedia Expression', capacity: 'Communication' },
  CRT: { name: 'Critical Thinking', capacity: 'Intellectual Toolkit' },
  RIL: { name: 'Research & Information Literacy', capacity: 'Intellectual Toolkit' },
  TWC: { name: 'Teamwork/Collaboration', capacity: 'Intellectual Toolkit' },
  CRI: { name: 'Creativity/Innovation', capacity: 'Intellectual Toolkit' },
};

export const HUB_AREA_ORDER = Object.keys(HUB_AREAS) as HubArea[];

const r = (id: string, label: string, count: number, areas: HubArea[]): HubReq => ({
  id,
  label,
  count,
  areas,
  capacity: HUB_AREAS[areas[0]].capacity,
});

/** Students entering as first-years: 26 requirements. */
export const HUB_FIRST_YEAR: HubReq[] = [
  r('PLM', HUB_AREAS.PLM.name, 1, ['PLM']),
  r('AEX', HUB_AREAS.AEX.name, 1, ['AEX']),
  r('HCO', HUB_AREAS.HCO.name, 1, ['HCO']),
  r('SI1', HUB_AREAS.SI1.name, 1, ['SI1']),
  r('SO1', HUB_AREAS.SO1.name, 1, ['SO1']),
  r('SI2SO2', 'Scientific Inquiry II or Social Inquiry II', 1, ['SI2', 'SO2']),
  r('QR1', HUB_AREAS.QR1.name, 1, ['QR1']),
  r('QR2', HUB_AREAS.QR2.name, 1, ['QR2']),
  r('IIC', HUB_AREAS.IIC.name, 1, ['IIC']),
  r('GCI', HUB_AREAS.GCI.name, 2, ['GCI']),
  r('ETR', HUB_AREAS.ETR.name, 1, ['ETR']),
  r('FYW', HUB_AREAS.FYW.name, 1, ['FYW']),
  r('WRI', HUB_AREAS.WRI.name, 1, ['WRI']),
  r('WIN', HUB_AREAS.WIN.name, 2, ['WIN']),
  r('OSC', HUB_AREAS.OSC.name, 1, ['OSC']),
  r('DME', HUB_AREAS.DME.name, 1, ['DME']),
  r('CRT', HUB_AREAS.CRT.name, 2, ['CRT']),
  r('RIL', HUB_AREAS.RIL.name, 2, ['RIL']),
  r('TWC', HUB_AREAS.TWC.name, 2, ['TWC']),
  r('CRI', HUB_AREAS.CRI.name, 2, ['CRI']),
];

/** Students entering BU as transfers (fall 2020+): 10 requirements. */
export const HUB_TRANSFER: HubReq[] = [
  r('PAH', 'One of: Philosophical / Aesthetic / Historical', 1, ['PLM', 'AEX', 'HCO']),
  r('SCI', 'Scientific Inquiry I or II', 1, ['SI1', 'SI2']),
  r('SOC', 'Social Inquiry I or II', 1, ['SO1', 'SO2']),
  r('QR2', HUB_AREAS.QR2.name, 1, ['QR2']),
  r('DCG', 'One of: Individual in Community / Global Citizenship / Ethical Reasoning', 1, ['IIC', 'GCI', 'ETR']),
  r('COM', 'Writing, Research & Inquiry or Writing-Intensive', 1, ['WRI', 'WIN']),
  r('CRT', HUB_AREAS.CRT.name, 1, ['CRT']),
  r('RIL', HUB_AREAS.RIL.name, 1, ['RIL']),
  r('TWC', HUB_AREAS.TWC.name, 1, ['TWC']),
  r('CRI', HUB_AREAS.CRI.name, 1, ['CRI']),
];

export function parseHub(s: string): HubArea[] {
  return s.split(/[\s,]+/).filter(Boolean) as HubArea[];
}
