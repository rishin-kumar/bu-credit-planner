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

import { useMemo, useState } from 'react';
import { UNSCHEDULED_INDEX, creditsByTerm } from '../lib/audit';
import { getCourse } from '../lib/codes';
import { coursesToPlace, unplanCourse, type ChoiceReq } from '../lib/placement';
import { usePlanner } from './ctx';
import { DRAG_CODE, DRAG_UID, TermCard } from './Planner';

/** A catalog course that isn't in the plan yet: drag it into a term, or click to pick a term. */
function PlaceChip({ code, note, mini }: { code: string; note?: string; mini?: boolean }) {
  const { state, promptAdd } = usePlanner();
  const c = getCourse(code, state);
  return (
    <div
      className={`place-chip${mini ? ' mini' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_CODE, code);
        e.dataTransfer.setData('text/plain', code);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onClick={() => promptAdd(code)}
      title={`${code}: ${c.title}${note ? `\n${note}` : ''}\nDrag into a term, or click to choose one.`}
    >
      {mini ? (
        <span className="chip-code">{code}</span>
      ) : (
        <>
          <div className="chip-top">
            <span className="chip-code">{code}</span>
            <span className="chip-cr">{c.credits}</span>
          </div>
          <div className="chip-title">{c.title}</div>
        </>
      )}
    </div>
  );
}

function ChoiceBlock({ ch }: { ch: ChoiceReq }) {
  const { promptAdd } = usePlanner();
  const [open, setOpen] = useState(ch.options.length <= 4);
  return (
    <div className="place-choice">
      <div className="place-choice-head" onClick={() => setOpen(!open)}>
        <span className="place-need">{ch.remaining}×</span>
        <span className="place-choice-label">{ch.req.label}</span>
        {ch.options.length > 0 && <span className="req-toggle">{open ? '▾' : `▸ ${ch.options.length}`}</span>}
      </div>
      {open && ch.options.length > 0 && (
        <div className="place-list">
          {ch.options.map((c) => (
            <PlaceChip key={c} code={c} note={ch.req.label} />
          ))}
        </div>
      )}
      {ch.pattern && (
        <button className="btn-link" onClick={() => promptAdd('')}>
          {ch.options.length ? 'or search for another matching course…' : 'search for a matching course…'}
        </button>
      )}
    </div>
  );
}

export function PlacePanel() {
  const { programResults, built, update } = usePlanner();
  const [over, setOver] = useState(false);
  const groups = useMemo(() => coursesToPlace(programResults, built), [programResults, built]);
  const byTerm = creditsByTerm(built);

  return (
    <aside
      className={`place-panel${over ? ' drop' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(DRAG_UID)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        const pu = e.dataTransfer.getData(DRAG_UID);
        if (!pu) return;
        e.preventDefault();
        update((s) => unplanCourse(s, pu));
      }}
    >
      <div className="place-head">
        <h3>Courses to place</h3>
        <div className="muted small">
          Drag a course into a semester. Drag one back here to take it out: required courses return to their program,
          anything else goes to the wishlist.
        </div>
      </div>

      {!groups.length && (
        <div className="muted small place-empty">Add a major or minor in the sidebar and its courses show up here.</div>
      )}

      {groups.map((g) => {
        const done = !g.core.length && !g.choices.length;
        return (
          <section key={g.uid} className="place-group">
            <h4>{g.label}</h4>
            {done && <div className="ok-text small">✓ Every requirement has a course in your plan.</div>}
            {g.core.length > 0 && (
              <>
                <div className="place-sub">Required ({g.core.reduce((n, c) => n + c.remaining, 0)})</div>
                <div className="place-list">
                  {g.core.map((c, i) => (
                    <div key={`${i}:${c.req.id}`} className="place-core">
                      {c.main.map((code) => (
                        <PlaceChip key={code} code={code} note={c.req.label} />
                      ))}
                      {c.alts.length > 0 && (
                        <div className="place-alts">
                          <span className="muted small">or</span>
                          {c.alts.map((code) => (
                            <PlaceChip key={code} code={code} note={`${c.req.label} (alternative)`} mini />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {g.choices.length > 0 && (
              <>
                <div className="place-sub">Choose from</div>
                {g.choices.map((ch, i) => (
                  <ChoiceBlock key={`${i}:${ch.req.id}`} ch={ch} />
                ))}
              </>
            )}
          </section>
        );
      })}

      <section className="place-group">
        <h4>Wishlist / unscheduled</h4>
        <TermCard term={null} index={UNSCHEDULED_INDEX} credits={byTerm.get(UNSCHEDULED_INDEX) ?? 0} />
      </section>
    </aside>
  );
}
