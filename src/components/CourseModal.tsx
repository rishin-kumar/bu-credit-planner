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

import { useState } from 'react';
import { HUB_AREA_ORDER, HUB_AREAS } from '../data/hub';
import { CATALOG } from '../data/courses';
import { prereqReport, UNSCHEDULED_INDEX } from '../lib/audit';
import { getCourse, resolveInput } from '../lib/codes';
import { sortTerms, termLabel } from '../lib/terms';
import type { Course, HubArea } from '../types';
import { UNSCHEDULED } from '../types';
import type { CourseModalTarget } from './ctx';
import { usePlanner } from './ctx';
import { newPlanned } from './Planner';

const SCHOOL_SLUG: Record<string, string> = {
  CAS: 'cas', QST: 'questrom', CDS: 'cds', ENG: 'eng', COM: 'com', SHA: 'sha', CFA: 'cfa', SAR: 'sar', WED: 'wheelock', CGS: 'cgs', MET: 'met',
  KHC: 'khc', SPH: 'sph', SSW: 'ssw', HUB: 'hub', GMS: 'gms', STH: 'sth', LAW: 'law',
};

export function bulletinUrl(code: string): string | null {
  const [school, dept, num] = code.split(' ');
  const slug = SCHOOL_SLUG[school];
  if (!slug || !dept || !num || !/^\d{3}[A-Z]?$/.test(num)) return null;
  return `https://www.bu.edu/academics/${slug}/courses/${school.toLowerCase()}-${dept.toLowerCase()}-${num.toLowerCase()}/`;
}

export function CourseModal({ target, onClose }: { target: CourseModalTarget; onClose: () => void }) {
  const { state, update, built, usage, addCourse } = usePlanner();
  const creating = !!target.createInTerm;
  const base = getCourse(target.code, state);
  const isCatalog = !!CATALOG[target.code];

  const [title, setTitle] = useState(creating ? '' : base.title);
  const [credits, setCredits] = useState(base.credits);
  const [prereq, setPrereq] = useState(base.prereq ?? '');
  const [hub, setHub] = useState<HubArea[]>(base.hub ?? []);
  const [hubTouched, setHubTouched] = useState(false);
  const [editing, setEditing] = useState(creating);

  const planned = target.plannedUid ? state.planned.find((p) => p.uid === target.plannedUid) : undefined;
  const item = planned ? built.all.find((i) => i.plannedUid === planned.uid) : undefined;
  const rep = item ? prereqReport(base, item.termIndex, built) : null;
  const terms = sortTerms(state.terms);
  const used = usage.get(target.code) ?? [];
  const url = bulletinUrl(target.code);

  const toggleHub = (h: HubArea) => {
    setHubTouched(true);
    setHub((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]));
  };

  const normalizePrereq = (p: string) =>
    p
      .split(/([&|()])/)
      .map((tok) => {
        const t = tok.trim();
        if (!t || /^[&|()]$/.test(t)) return tok;
        const tilde = t.startsWith('~') ? '~' : '';
        return ` ${tilde}${resolveInput(t.replace(/^~/, ''), state)} `;
      })
      .join('')
      .replace(/\s+/g, ' ')
      .trim();

  const save = () => {
    const np = normalizePrereq(prereq);
    if (creating) {
      const c: Course = {
        code: target.code,
        title: title || target.code,
        credits,
        prereq: np,
        hub,
        custom: true,
      };
      update((s) => ({
        ...s,
        customCourses: { ...s.customCourses, [c.code]: c },
        planned: [...s.planned, newPlanned(c.code, target.createInTerm!)],
      }));
      onClose();
      return;
    }
    const ov: Partial<Course> = {};
    if (title !== base.title) ov.title = title;
    if (credits !== base.credits) ov.credits = credits;
    if (np !== (base.prereq ?? '')) {
      ov.prereq = np;
      ov.prereqUnknown = false;
    }
    if (hubTouched) ov.hub = hub;
    if (state.customCourses[target.code]) {
      update((s) => ({ ...s, customCourses: { ...s.customCourses, [target.code]: { ...s.customCourses[target.code], ...ov } } }));
    } else if (Object.keys(ov).length) {
      update((s) => ({ ...s, overrides: { ...s.overrides, [target.code]: { ...s.overrides[target.code], ...ov } } }));
    }
    setEditing(false);
  };

  const resetOverride = () => {
    update((s) => {
      const o = { ...s.overrides };
      delete o[target.code];
      return { ...s, overrides: o };
    });
    onClose();
  };

  const moveTo = (termId: string) =>
    update((s) => ({ ...s, planned: s.planned.map((p) => (p.uid === target.plannedUid ? { ...p, termId } : p)) }));

  const remove = () => {
    update((s) => ({ ...s, planned: s.planned.filter((p) => p.uid !== target.plannedUid) }));
    onClose();
  };

  // For a missing prereq, offer to add it to the term before this course.
  const prevTermId = (() => {
    if (!item || item.termIndex === UNSCHEDULED_INDEX || item.termIndex <= 0) return terms[0]?.id ?? UNSCHEDULED;
    return terms[item.termIndex - 1].id;
  })();

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="modal-code">{target.code}</div>
            {!editing && <div className="modal-title">{base.title}</div>}
            {creating && <div className="muted">This course isn't in the database yet. Fill in what you know.</div>}
          </div>
          <button className="icon-btn big" onClick={onClose}>
            ×
          </button>
        </div>

        {!editing && (
          <>
            <div className="kv">
              <span>Credits</span>
              <b>{base.credits}</b>
              {base.standing && (
                <>
                  <span>Standing</span>
                  <b>{['', '', 'Sophomore', 'Junior', 'Senior'][base.standing]} (≥{[0, 0, 32, 64, 96][base.standing]} cr)</b>
                </>
              )}
              {url && (
                <>
                  <span>Bulletin</span>
                  <a href={url} target="_blank" rel="noreferrer">
                    View course page ↗
                  </a>
                </>
              )}
            </div>

            <h4>Hub units</h4>
            {base.hub === undefined ? (
              <p className="warn-text">Hub units for this course aren't in the database. Click Edit to add them (check MyBU Class Search).</p>
            ) : base.hub.length === 0 ? (
              <p className="muted">None listed.</p>
            ) : (
              <div className="hub-list">
                {base.hub.map((h) => (
                  <span key={h} className="hub-tag lg">
                    {h} · {HUB_AREAS[h]?.name ?? 'unknown Hub area'}
                  </span>
                ))}
              </div>
            )}

            <h4>Prerequisites</h4>
            {base.prereqText && (
              <p className="bulletin-text">
                <span className="muted small">Bulletin says:</span> {base.prereqText}
              </p>
            )}
            {!base.prereq ? (
              <p className="muted">{base.prereqUnknown
                  ? base.prereqText
                    ? "Couldn't convert this text automatically, so the app doesn't check it. Click Edit to enter it as an expression."
                    : 'Not in the database (click Edit to add).'
                  : 'None listed.'}</p>
            ) : (
              <>
                <code className="prereq-expr">{base.prereq}</code>
                {rep && (
                  <ul className="atoms">
                    {rep.atoms.map((a, i) => (
                      <li key={i} className={`atom-${a.status}`}>
                        <b>{a.code}</b>
                        {a.concurrent && <span className="muted"> (may be concurrent)</span>}:{' '}
                        {a.status === 'ok' && <>✓ {a.where}</>}
                        {a.status === 'late' && <>in plan ({a.where}) but not before this term</>}
                        {a.status === 'missing' && (
                          <>
                            not in plan{' '}
                            <button className="btn-sm" onClick={() => addCourse(a.code, prevTermId)}>
                              + add to {prevTermId === UNSCHEDULED ? 'Unscheduled' : termLabel(terms.find((t) => t.id === prevTermId)!)}
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted small">"&" = and, "|" = or, "~" = may be taken concurrently. Equivalents (e.g. MA 230 for MA 225) are accepted.</p>
              </>
            )}
            {rep?.standing && (
              <p className={rep.standing.have >= rep.standing.need ? 'ok-text' : 'warn-text'}>
                Needs {rep.standing.label} standing ({rep.standing.need} credits). You'll have {rep.standing.have} credits before this term.
              </p>
            )}

            {base.note && (
              <>
                <h4>Notes</h4>
                <p>{base.note}</p>
              </>
            )}

            <h4>Counting toward</h4>
            {used.length ? (
              <ul className="used">
                {used.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">No selected requirement. It still counts toward total credits and Hub.</p>
            )}

            {planned && (
              <div className="modal-row">
                <label>
                  Term{' '}
                  <select value={planned.termId} onChange={(e) => moveTo(e.target.value)}>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {termLabel(t)}
                      </option>
                    ))}
                    <option value={UNSCHEDULED}>Unscheduled</option>
                  </select>
                </label>
              </div>
            )}

            <div className="modal-actions">
              <button className="btn" onClick={() => setEditing(true)}>
                Edit course info
              </button>
              {state.overrides[target.code] && isCatalog && (
                <button className="btn" onClick={resetOverride}>
                  Reset to Bulletin data
                </button>
              )}
              {planned && (
                <button className="btn danger" onClick={remove}>
                  Remove from plan
                </button>
              )}
            </div>
          </>
        )}

        {editing && (
          <div className="edit-form">
            <label>
              Title
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Course title" />
            </label>
            <label>
              Credits
              <input type="number" min={0} max={20} value={credits} onChange={(e) => setCredits(Number(e.target.value))} />
            </label>
            <label>
              Prerequisites
              <input
                value={prereq}
                onChange={(e) => setPrereq(e.target.value)}
                placeholder="e.g. (MA 225 | MA 230) & ~QST XP 298"
              />
              <span className="muted small">Use & (and), | (or), parentheses, and ~ for "may be concurrent". Short codes like "EC 101" are fine.</span>
            </label>
            <div>
              <div className="label">Hub units this course carries</div>
              <div className="hub-grid">
                {HUB_AREA_ORDER.map((h) => (
                  <label key={h} className="hub-check" title={HUB_AREAS[h].capacity}>
                    <input type="checkbox" checked={hub.includes(h)} onChange={() => toggleHub(h)} />
                    <b>{h}</b> {HUB_AREAS[h].name}
                  </label>
                ))}
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn primary" onClick={save}>
                {creating ? 'Add course' : 'Save'}
              </button>
              <button className="btn" onClick={creating ? onClose : () => setEditing(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
