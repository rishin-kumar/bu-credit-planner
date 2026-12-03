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

import { createContext, useContext } from 'react';
import type { Built, HubResult, ProgramResult } from '../lib/audit';
import type { AppState } from '../types';

export interface CourseModalTarget {
  code: string;
  plannedUid?: string;
  /** When set, the modal is creating a new custom course to add to this term. */
  createInTerm?: string;
}

export interface Ctx {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  built: Built;
  programResults: ProgramResult[];
  hub: HubResult;
  /** code -> requirement labels it is currently counting toward */
  usage: Map<string, string[]>;
  openCourse: (t: CourseModalTarget) => void;
  /** Resolve user input and add to a term. Opens the custom-course dialog for unknown codes. */
  addCourse: (raw: string, termId: string) => void;
  /** Ask the user which term to add a course to. */
  promptAdd: (code: string) => void;
}

export const PlannerCtx = createContext<Ctx | null>(null);

export function usePlanner(): Ctx {
  const c = useContext(PlannerCtx);
  if (!c) throw new Error('PlannerCtx missing');
  return c;
}
