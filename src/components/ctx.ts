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
