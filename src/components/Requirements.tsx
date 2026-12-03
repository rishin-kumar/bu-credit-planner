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
import type { ProgramResult, ReqResult } from '../lib/audit';
import { getCourse } from '../lib/codes';
import { programLabel, schoolName } from '../lib/programNames';
import { usePlanner } from './ctx';

function describeMatch(rr: ReqResult): string {
  const m = rr.req.match;
  if (!m) return '';
  if (m.any) return 'Any course';
  const parts: string[] = [];
  if (m.prefixes) parts.push(m.prefixes.join(' / '));
  if (m.notPrefixes) parts.push(`not ${m.notPrefixes.join('/')}`);
  if (m.min != null && m.max != null) parts.push(`${m.min}–${m.max}`);
  else if (m.min != null) parts.push(`${m.min}+`);
  else if (m.max != null) parts.push(`≤${m.max}`);
  if (m.exclude?.length) parts.push(`excl. ${m.exclude.map((c) => c.split(' ').slice(1).join(' ')).join(', ')}`);
  return parts.join(' · ');
}

function ReqRow({ rr }: { rr: ReqResult }) {
  const { state, openCourse, promptAdd, built } = usePlanner();
  const [open, setOpen] = useState(false);
  const done = rr.filled.length >= rr.need;
  const planCodes = new Set(built.effective.map((i) => i.code));
  const options = (rr.req.options ?? []).filter((c) => !planCodes.has(c));

  return (
    <div className={`req ${done ? 'req-done' : rr.filled.length ? 'req-partial' : 'req-todo'}`}>
      <div className="req-head" onClick={() => setOpen(!open)}>
        <span className="req-check">{done ? '✓' : `${rr.filled.length}/${rr.need}`}</span>
        <span className="req-label">{rr.req.label}</span>
        <span className="req-filled">
          {rr.filled.map((i) => (
            <span
              key={i.key}
              className={`fill-tag src-${i.source}`}
              title={`${i.title} · ${i.termLabel}`}
              onClick={(e) => {
                e.stopPropagation();
                openCourse({ code: i.code, plannedUid: i.plannedUid });
              }}
            >
              {i.code}
              <small> {i.source === 'plan' ? i.termLabel : i.source}</small>
            </span>
          ))}
        </span>
        {!done && <span className="req-toggle">{open ? '▾' : '▸'} options</span>}
      </div>
      {open && !done && (
        <div className="req-options">
          {rr.req.match && <div className="muted small">Pattern: {describeMatch(rr)}</div>}
          {options.length > 0 && (
            <div className="opt-list">
              {options.map((c) => (
                <button key={c} className="opt" onClick={() => promptAdd(c)} title={getCourse(c, state).title}>
                  + {c}
                  <small>{getCourse(c, state).title}</small>
                </button>
              ))}
            </div>
          )}
          {rr.req.match && !rr.req.match.any && (
            <button className="btn-sm" onClick={() => promptAdd('')}>
              + add a course…
            </button>
          )}
        </div>
      )}
      {rr.req.note && <div className="req-note">{rr.req.note}</div>}
    </div>
  );
}

export function ProgramCard({ res }: { res: ProgramResult }) {
  const pct = res.total ? Math.round((res.done / res.total) * 100) : 0;
  const title =
    programLabel(res.program) +
    (res.concentrations.length ? ` · ${res.concentrations.map((c) => c.name).join(' + ')} concentration` : '');
  const notes = [...(res.program.notes ?? []), ...res.concentrations.flatMap((c) => c.notes ?? [])];
  return (
    <div className="program">
      <div className="program-head">
        <div>
          <div className="program-kind">
            {res.program.kind === 'major' ? 'Major' : res.program.kind === 'core' ? 'College requirements' : 'Minor'} ·{' '}
            {schoolName(res.program.school)}
          </div>
          <h3>{title}</h3>
          {res.program.auto && (
            <div className="auto-note">
              Auto-imported from the BU Bulletin. These requirements were parsed by a script from the program page's
              text, so some rules (tracks, "at least N at the 400 level", footnotes) may be simplified or missing.
              Check them against the official page linked below.
            </div>
          )}
        </div>
        <div className="program-pct">
          <div className="big-num">{pct}%</div>
          <div className="muted small">
            {res.done}/{res.total} courses
          </div>
        </div>
      </div>
      <div className="bar">
        <div className="bar-fill" style={{ width: `${pct}%` }} />
      </div>
      {res.sections.map((s, i) => (
        <div key={i} className="section">
          <h4>{s.title}</h4>
          {s.reqs.map((rr) => (
            <ReqRow key={rr.req.id} rr={rr} />
          ))}
        </div>
      ))}
      {notes.length > 0 && (
        <details className="notes">
          <summary>Rules the app can't check automatically ({notes.length})</summary>
          <ul>
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </details>
      )}
      <a className="small" href={res.program.url} target="_blank" rel="noreferrer">
        Official Bulletin page ↗
      </a>
    </div>
  );
}

export function Requirements() {
  const { programResults } = usePlanner();
  if (!programResults.length)
    return <div className="empty">Add a major or minor in the sidebar and its requirements show up here.</div>;
  return (
    <div className="programs">
      {programResults.map((r) => (
        <ProgramCard key={r.sel.uid} res={r} />
      ))}
      <p className="muted small">
        A course counts at most once inside a program (and once across a BSBA plus its concentrations). The app picks the
        assignment that fills the most requirements. Courses may count toward more than one program, but BU limits how much
        majors and minors can overlap, so check with your advisor.
      </p>
    </div>
  );
}
