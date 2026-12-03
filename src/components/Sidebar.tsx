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
import { ALL_PROGRAMS, AUTO_MAJORS, AUTO_MINORS, BSBA_ID, CGS_ID, CONCENTRATIONS, VERIFIED_MAJORS, VERIFIED_MINORS } from '../data/programs';
import { cgsAutoCount, disableCgs, enableCgs, setCgsSummer } from '../lib/cgs';
import { defaultChoices, warnings } from '../lib/audit';
import { GLOBAL_GATEWAY_START, STANDARD_START, uid, withStart } from '../lib/state';
import { graduationTerm, termLabel } from '../lib/terms';
import type { AppState, Program, SelectedProgram } from '../types';
import { pickerLabel, programLabel, schoolName } from '../lib/programNames';
import { usePlanner } from './ctx';

function ProgramPicker({ verified, auto, label }: { verified: Program[]; auto: Program[]; label: string }) {
  const { state, update } = usePlanner();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const taken = new Set(state.programs.map((p) => p.programId));
  const verifiedIds = new Set(verified.map((p) => p.id));
  const all = [...verified, ...auto].filter((p) => !taken.has(p.id));

  // Group by school, then sort by subject. Every word typed must appear in the name, degree, or school.
  const groups = (() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = all.filter((p) => {
      const hay = `${pickerLabel(p)} ${p.name} ${p.school} ${schoolName(p.school)}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const bySchool = new Map<string, Program[]>();
    for (const p of hits) bySchool.set(p.school, [...(bySchool.get(p.school) ?? []), p]);
    return [...bySchool.entries()]
      .sort(([a], [b]) => schoolName(a).localeCompare(schoolName(b)))
      .map(([school, ps]) => ({ school, ps: ps.sort((x, y) => pickerLabel(x).localeCompare(pickerLabel(y))) }));
  })();
  const flat = groups.flatMap((g) => g.ps);
  if (!all.length) return null;

  const choose = (p: Program | undefined) => {
    if (!p) return;
    update((s) => ({ ...s, programs: [...s.programs, { uid: uid(), programId: p.id, choices: defaultChoices(p) }] }));
    setQ('');
    setOpen(false);
    setHi(0);
  };

  let n = -1;
  return (
    <div className="prog-picker">
      <input
        value={q}
        placeholder={label}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setHi(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setHi((h) => Math.min(h + 1, flat.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            choose(flat[hi]);
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {open && (
        <div className="pp-list">
          {!flat.length && <div className="pp-empty">No program matches “{q}”.</div>}
          {groups.map((g) => (
            <div key={g.school}>
              <div className="pp-school">{schoolName(g.school)}</div>
              {g.ps.map((p) => {
                n++;
                const i = n;
                return (
                  <div
                    key={p.id}
                    ref={i === hi ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                    className={`pp-item${i === hi ? ' hi' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(p);
                    }}
                    onMouseEnter={() => setHi(i)}
                  >
                    {pickerLabel(p)}
                    {verifiedIds.has(p.id) ? (
                      <span className="verified-badge" title="Requirements hand-checked against the Bulletin">✓ verified</span>
                    ) : (
                      <span className="auto-badge" title="Requirements auto-imported from the Bulletin. Double-check them.">auto</span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SelectedRow({ sel, removable = true }: { sel: SelectedProgram; removable?: boolean }) {
  const { update, programResults } = usePlanner();
  const p = ALL_PROGRAMS[sel.programId];
  if (!p) return null;
  const res = programResults.find((r) => r.sel.uid === sel.uid);
  const pct = res && res.total ? Math.round((res.done / res.total) * 100) : null;
  const choices = { ...defaultChoices(p), ...sel.choices };
  // Show a choice when it affects at least one section whose other conditions currently hold
  // (e.g. Math BA focus areas only appear on the Applied track).
  const visibleChoices = (p.choices ?? []).filter((c) => {
    const secs = p.sections.filter((s) => s.when && c.id in s.when);
    return (
      !secs.length ||
      secs.some((s) =>
        Object.entries(s.when!).every(([k, v]) => k === c.id || (Array.isArray(v) ? v.includes(choices[k]) : choices[k] === v)),
      )
    );
  });

  return (
    <div className="sel-prog">
      <div className="sel-head">
        <span className="sel-name" title={p.name}>
          {programLabel(p)}
          {p.auto && <span className="auto-badge" title="Requirements auto-imported from the Bulletin. Double-check them.">auto</span>}
        </span>
        {pct != null && <span className="sel-pct">{pct}%</span>}
        {removable && (
          <button
            className="icon-btn"
            title="Remove"
            onClick={() => update((s) => ({ ...s, programs: s.programs.filter((x) => x.uid !== sel.uid) }))}
          >
            ×
          </button>
        )}
      </div>
      {visibleChoices.map((c) => (
        <label key={c.id} className="choice">
          {c.label}
          <select
            value={choices[c.id]}
            onChange={(e) =>
              update((s) => ({
                ...s,
                programs: s.programs.map((x) =>
                  x.uid === sel.uid ? { ...x, choices: { ...choices, [c.id]: e.target.value } } : x,
                ),
              }))
            }
          >
            {c.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {pct != null && (
        <div className="bar thin">
          <div className="bar-fill" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const { state, update, built } = usePlanner();
  const sel = state.programs.map((s) => ({ s, p: ALL_PROGRAMS[s.programId] })).filter((x) => x.p);
  const majors = sel.filter((x) => x.p.kind === 'major');
  const concs = sel.filter((x) => x.p.kind === 'concentration');
  const minors = sel.filter((x) => x.p.kind === 'minor');
  const cgsSel = state.programs.find((p) => p.programId === CGS_ID);
  const hasBSBA = majors.some((x) => x.p.id === BSBA_ID);
  const warns = warnings(state, built);
  const grad = graduationTerm(state.terms);
  const years = [...new Set([...Array.from({ length: 6 }, (_, i) => 2025 + i), state.startYear])].sort();
  // The Global Gateway box reflects the start term: picking another start unchecks it. (CGS also starts in
  // Spring 2027, so with CGS on, picking Spring 2027 by hand doesn't check Global Gateway.)
  const isGG = (s: AppState, season: string, year: number) =>
    !s.cgs && season === GLOBAL_GATEWAY_START.season && year === GLOBAL_GATEWAY_START.year;

  const toggleGG = (on: boolean) =>
    update((s) => {
      const base = on && s.cgs ? disableCgs(s) : s;
      return on
        ? withStart(base, GLOBAL_GATEWAY_START.season, GLOBAL_GATEWAY_START.year, true)
        : withStart(base, STANDARD_START.season, STANDARD_START.year, false);
    });
  const toggleCGS = (on: boolean) => {
    if (on) return update((s) => enableCgs(s));
    const n = cgsAutoCount(state);
    if (n && !confirm(`Turn off CGS? The ${n} CGS course(s) it added will be removed and the start goes back to Fall 2026.`)) return;
    update((s) => disableCgs(s));
  };

  return (
    <aside className="sidebar">
      <section>
        <h3>Start term</h3>
        <label className="toggle gg">
          <input
            type="checkbox"
            checked={state.globalGateway}
            onChange={(e) => toggleGG(e.target.checked)}
          />
          <span>
            <b>CAS Global Gateway Program</b>
            <br />
            <span className="muted small">Starts on campus in Spring 2027, graduates Spring 2030 (7 semesters)</span>
          </span>
        </label>
        <label className="toggle gg">
          <input type="checkbox" checked={!!state.cgs} onChange={(e) => toggleCGS(e.target.checked)} />
          <span>
            <b>College of General Studies (CGS)</b>
            <br />
            <span className="muted small">Starts in January (Spring 2027), then a summer term. Adds the required CGS courses.</span>
          </span>
        </label>
        {state.cgs && (
          <label className="choice">
            CGS summer term
            <select
              value={state.cgsSummer ?? 'Summer 1'}
              onChange={(e) => {
                const v = e.target.value as 'Summer 1' | 'Summer 2';
                update((s) => setCgsSummer(s, v));
              }}
            >
              <option value="Summer 1">Summer 1 · London (C–E) or Boston (A)</option>
              <option value="Summer 2">Summer 2 · London (F–H)</option>
            </select>
          </label>
        )}
        {cgsSel && <SelectedRow sel={cgsSel} removable={false} />}
        <div className="form-row">
          <select
            value={state.startSeason}
            onChange={(e) => {
              const season = e.target.value as 'Fall' | 'Spring';
              update((s) => withStart(s, season, s.startYear, isGG(s, season, s.startYear)));
            }}
          >
            <option>Fall</option>
            <option>Spring</option>
          </select>
          <select
            value={state.startYear}
            onChange={(e) => {
              const year = Number(e.target.value);
              update((s) => withStart(s, s.startSeason, year, isGG(s, s.startSeason, year)));
            }}
          >
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </div>
        {grad && <div className="muted small">Last semester in plan: {termLabel(grad)}</div>}
      </section>

      <section>
        <h3>Majors</h3>
        {majors.map(({ s }) => (
          <SelectedRow key={s.uid} sel={s} />
        ))}
        <ProgramPicker verified={VERIFIED_MAJORS} auto={AUTO_MAJORS} label="+ Add a major (type to search)…" />
      </section>

      {(hasBSBA || concs.length > 0) && (
        <section>
          <h3>Questrom concentrations</h3>
          {concs.map(({ s }) => (
            <SelectedRow key={s.uid} sel={s} />
          ))}
          <ProgramPicker verified={CONCENTRATIONS} auto={[]} label="+ Add a concentration…" />
          <div className="muted small">Uses the five-course model for students entering Fall 2025 or later.</div>
        </section>
      )}

      <section>
        <h3>Minors</h3>
        {minors.map(({ s }) => (
          <SelectedRow key={s.uid} sel={s} />
        ))}
        <ProgramPicker verified={VERIFIED_MINORS} auto={AUTO_MINORS} label="+ Add a minor (type to search)…" />
      </section>

      {warns.length > 0 && (
        <section>
          <h3>Heads up</h3>
          <ul className="warns">
            {warns.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
