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

import { useCallback, useMemo, useRef, useState } from 'react';
import { CourseModal } from './components/CourseModal';
import { CreditsPanel } from './components/CreditsPanel';
import { PlannerCtx, usePlanner, type Ctx, type CourseModalTarget } from './components/ctx';
import { HubPanel } from './components/HubPanel';
import { newPlanned, Planner } from './components/Planner';
import { Requirements } from './components/Requirements';
import { CourseSearch } from './components/CourseSearch';
import { Sidebar } from './components/Sidebar';
import { CATALOG } from './data/courses';
import { auditProgram, buildItems, creditTarget, hubAudit, type ProgramResult } from './lib/audit';
import { getCourse, resolveInput } from './lib/codes';
import { programLabel } from './lib/programNames';
import { defaultState, migrate, useAppState } from './lib/state';
import { sortTerms, termLabel } from './lib/terms';
import type { AppState } from './types';
import { UNSCHEDULED } from './types';

type Tab = 'plan' | 'reqs' | 'hub' | 'credits';

function AddDialog({ code, onClose }: { code: string; onClose: () => void }) {
  const { state, addCourse } = usePlanner(); // rendered inside the provider
  const terms = sortTerms(state.terms);
  const [v, setV] = useState(code);
  const [term, setTerm] = useState(terms[0]?.id ?? UNSCHEDULED);
  const resolved = v ? resolveInput(v, state) : '';
  const known = resolved && (CATALOG[resolved] || state.customCourses[resolved]);
  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal small-modal" onMouseDown={(e) => e.stopPropagation()}>
        <h3>Add to plan</h3>
        <label>
          Course
          {v ? (
            <div className="picked">
              <b>{resolved}</b>
              <span>{known ? getCourse(resolved, state).title : '(not in catalog: you can describe it next)'}</span>
              <button className="btn-link" onClick={() => setV('')}>
                change
              </button>
            </div>
          ) : (
            <CourseSearch autoFocus onPick={(c) => setV(c)} placeholder="Search by code or title" />
          )}
        </label>
        <label>
          Term
          <select value={term} onChange={(e) => setTerm(e.target.value)}>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {termLabel(t)}
              </option>
            ))}
            <option value={UNSCHEDULED}>Unscheduled</option>
          </select>
        </label>
        <div className="modal-actions">
          <button
            className="btn primary"
            disabled={!v.trim()}
            onClick={() => {
              addCourse(v, term);
              onClose();
            }}
          >
            Add
          </button>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [state, update, setState] = useAppState();
  const [tab, setTab] = useState<Tab>('plan');
  const [modal, setModal] = useState<CourseModalTarget | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const built = useMemo(() => buildItems(state), [state]);
  const programResults = useMemo(
    () => state.programs.map((p) => auditProgram(p, state, built)).filter((r): r is ProgramResult => !!r && r.program.kind !== 'concentration'),
    [state, built],
  );
  const hub = useMemo(() => hubAudit(state, built), [state, built]);
  const usage = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const r of programResults)
      for (const s of r.sections)
        for (const rr of s.reqs)
          for (const it of rr.filled) {
            const short = r.program.kind === 'core' ? r.program.school : programLabel(r.program);
            const label = `${short}: ${rr.req.label}`;
            m.set(it.code, [...(m.get(it.code) ?? []), label]);
          }
    return m;
  }, [programResults]);

  const addCourse = useCallback(
    (raw: string, termId: string) => {
      const code = resolveInput(raw, state);
      if (!code) return;
      if (CATALOG[code] || state.customCourses[code]) {
        update((s) => ({ ...s, planned: [...s.planned, newPlanned(code, termId)] }));
      } else {
        setModal({ code, createInTerm: termId });
      }
    },
    [state, update],
  );

  const ctx: Ctx = {
    state,
    update,
    built,
    programResults,
    hub,
    usage,
    openCourse: setModal,
    addCourse,
    promptAdd: (code) => setAdding(code),
  };

  const total = built.effective.reduce((s, i) => s + i.credits, 0);
  const { target, reason } = creditTarget(state);
  const plannedCount = built.all.filter((i) => i.source === 'plan').length;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bu-degree-plan.json';
    a.click();
  };
  const importJson = (f: File) => {
    f.text().then((t) => {
      try {
        const s = JSON.parse(t) as AppState;
        const isObj = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x);
        if (
          !isObj(s) ||
          s.version !== 1 ||
          ![s.terms, s.planned, s.ext, s.programs].every(Array.isArray) ||
          ![s.overrides ?? {}, s.customCourses ?? {}].every(isObj)
        )
          throw new Error('bad plan file');
        setState(migrate({ ...defaultState(), ...s }));
      } catch {
        alert("That file isn't a plan exported from this app.");
      }
    });
  };

  return (
    <PlannerCtx.Provider value={ctx}>
      <div className="app">
        <header className="top">
          <div className="brand">
            <span className="logo">BU</span>
            <div>
              <div className="brand-title">Degree Planner</div>
              <div className="muted small">Majors, minors, Hub, and credits in one place</div>
            </div>
          </div>
          <div className="stats">
            <div className="stat" title={reason}>
              <div className="stat-num">
                {total}
                <span className="muted">/{target}</span>
              </div>
              <div className="stat-label">credits</div>
              <div className="bar thin">
                <div className="bar-fill" style={{ width: `${Math.min(100, (total / target) * 100)}%` }} />
              </div>
            </div>
            <div className="stat" onClick={() => setTab('hub')}>
              <div className="stat-num">
                {hub.done}
                <span className="muted">/{hub.total}</span>
              </div>
              <div className="stat-label">Hub</div>
              <div className="bar thin">
                <div className="bar-fill" style={{ width: `${(hub.done / hub.total) * 100}%` }} />
              </div>
            </div>
            <div className="stat">
              <div className="stat-num">{plannedCount}</div>
              <div className="stat-label">planned courses</div>
            </div>
          </div>
          <div className="top-actions">
            <label className="target">
              Credit goal{' '}
              <input
                type="number"
                min={0}
                placeholder={String(target)}
                value={state.creditTargetOverride ?? ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  update((s) => ({ ...s, creditTargetOverride: e.target.value && n > 0 ? n : undefined }));
                }}
              />
            </label>
            <button className="btn" onClick={exportJson}>
              Export
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Import
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              hidden
              onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])}
            />
            <button
              className="btn"
              onClick={() => confirm('Clear your whole plan and start over?') && setState(defaultState())}
            >
              Reset
            </button>
          </div>
        </header>

        <div className="body">
          <Sidebar />
          <main>
            <nav className="tabs">
              {(
                [
                  ['plan', 'Planner'],
                  ['reqs', `Requirements${programResults.length ? ` (${programResults.length})` : ''}`],
                  ['hub', `BU Hub ${hub.done}/${hub.total}`],
                  ['credits', `AP & Transfer${state.ext.length ? ` (${state.ext.length})` : ''}`],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <button key={id} className={`tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </nav>
            {tab === 'plan' && <Planner />}
            {tab === 'reqs' && <Requirements />}
            {tab === 'hub' && <HubPanel />}
            {tab === 'credits' && <CreditsPanel />}
            <footer className="muted small foot">
              Requirements come from the BU Bulletin (2025–26/2026–27, read Dec 2026). Always confirm with your academic
              advisor and your official degree audit. Your plan is saved in this browser; use Export to back it up.
            </footer>
          </main>
        </div>

        {modal && <CourseModal key={modal.code + (modal.plannedUid ?? '')} target={modal} onClose={() => setModal(null)} />}
        {adding !== null && <AddDialog code={adding} onClose={() => setAdding(null)} />}
      </div>
    </PlannerCtx.Provider>
  );
}
