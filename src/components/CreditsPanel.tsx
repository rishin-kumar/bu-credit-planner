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
import { AP_EXAMS, AP_NO_CREDIT, buildAPItems, findOutcome } from '../data/ap';
import { HUB_AREA_ORDER, HUB_AREAS } from '../data/hub';
import { getCourse, resolveInput } from '../lib/codes';
import { uid } from '../lib/state';
import type { ExtCredit, HubArea } from '../types';
import { usePlanner } from './ctx';

function APForm() {
  const { update, state } = usePlanner();
  const [examName, setExamName] = useState(AP_EXAMS[0].exam);
  const [score, setScore] = useState(5);
  const [bundle, setBundle] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);

  const exam = AP_EXAMS.find((e) => e.exam === examName)!;
  const scores = useMemo(() => [...new Set(exam.outcomes.flatMap((o) => o.scores))].sort((a, b) => b - a), [exam]);
  const outcome = findOutcome(exam, score);
  const already = state.ext.some((e) => e.kind === 'AP' && e.exam === exam.exam);
  const slots = outcome?.bundles[Math.min(bundle, (outcome?.bundles.length ?? 1) - 1)] ?? [];

  const add = () => {
    if (!outcome) return;
    const items = buildAPItems(slots, picks);
    const e: ExtCredit = {
      uid: uid(),
      kind: 'AP',
      label: `AP ${exam.exam} (${score})`,
      exam: exam.exam,
      score,
      items,
    };
    update((s) => ({ ...s, ext: [...s.ext, e] }));
  };

  return (
    <div className="form-row wrap">
      <label>
        Exam
        <select
          value={examName}
          onChange={(e) => {
            setExamName(e.target.value);
            setBundle(0);
            setPicks([]);
            const ex = AP_EXAMS.find((x) => x.exam === e.target.value)!;
            const best = Math.max(...ex.outcomes.flatMap((o) => o.scores));
            setScore(best);
          }}
        >
          {AP_EXAMS.map((e) => (
            <option key={e.exam}>{e.exam}</option>
          ))}
        </select>
      </label>
      <label>
        Score
        <select value={score} onChange={(e) => (setScore(Number(e.target.value)), setBundle(0), setPicks([]))}>
          {scores.map((s) => (
            <option key={s} value={s}>
              {s}
              {findOutcome(exam, s)?.label ? ` (${findOutcome(exam, s)!.label})` : ''}
            </option>
          ))}
        </select>
      </label>
      {outcome && outcome.bundles.length > 1 && (
        <label>
          Equivalent
          <select value={bundle} onChange={(e) => (setBundle(Number(e.target.value)), setPicks([]))}>
            {outcome.bundles.map((b, i) => (
              <option key={i} value={i}>
                {b.map((sl) => sl.choices[0]).join(' + ')}
              </option>
            ))}
          </select>
        </label>
      )}
      {slots.map(
        (sl, i) =>
          sl.choices.length > 1 && (
            <label key={i}>
              Course
              <select
                value={picks[i] ?? 0}
                onChange={(e) => {
                  const p = [...picks];
                  p[i] = Number(e.target.value);
                  setPicks(p);
                }}
              >
                {sl.choices.map((c, j) => (
                  <option key={c} value={j}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          ),
      )}
      <div className="ap-preview">
        {outcome ? (
          <>
            →{' '}
            {slots.map((sl, i) => (
              <span key={i} className="pre-tag">
                {sl.choices[picks[i] ?? 0]} · {sl.credits} cr{sl.hub.length ? ` · ${sl.hub.join(', ')}` : ''}
              </span>
            ))}
          </>
        ) : (
          <span className="muted">No credit for this score.</span>
        )}
      </div>
      <button className="btn primary" disabled={!outcome || already} onClick={add} title={already ? 'This exam is already added' : undefined}>
        {already ? 'Already added' : 'Add AP credit'}
      </button>
    </div>
  );
}

function TransferForm() {
  const { update, state } = usePlanner();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [credits, setCredits] = useState(4);
  const [countsAs, setCountsAs] = useState('');
  const [kind, setKind] = useState<'Transfer' | 'Other'>('Transfer');
  const [hub, setHub] = useState<HubArea[]>([]);
  const [showHub, setShowHub] = useState(false);

  const add = () => {
    if (!code.trim()) return;
    // Resolve short codes ("EC 101" -> "CAS EC 101", "MK 2TR" -> "QST MK 2TR").
    const original = resolveInput(code, state);
    const eq = countsAs.trim() ? resolveInput(countsAs, state) : original;
    const e: ExtCredit = {
      uid: uid(),
      kind,
      label: title || original,
      original,
      items: [{ code: eq, title: title || (eq !== original ? `${original} → ${eq}` : undefined), credits, hub }],
    };
    update((s) => ({ ...s, ext: [...s.ext, e] }));
    setCode('');
    setTitle('');
    setCountsAs('');
    setHub([]);
  };

  return (
    <>
      <div className="form-row wrap">
        <label>
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value as 'Transfer' | 'Other')}>
            <option value="Transfer">Transfer credit</option>
            <option value="Other">Other (dual enrollment, IB, etc.)</option>
          </select>
        </label>
        <label>
          Code as shown on your BU transcript
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="QST MK 2TR or CAS EC 101" />
        </label>
        <label>
          Title (optional)
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Intro to Marketing" />
        </label>
        <label className="narrow">
          Credits
          <input type="number" min={0} max={20} value={credits} onChange={(e) => setCredits(Number(e.target.value))} />
        </label>
        <label>
          Counts as BU course (optional)
          <input value={countsAs} onChange={(e) => setCountsAs(e.target.value)} placeholder="e.g. QST MK 223" />
        </label>
        <button className="btn primary" onClick={add}>
          Add
        </button>
      </div>
      <button className="btn-link" onClick={() => setShowHub(!showHub)}>
        {showHub ? '▾' : '▸'} Hub units (usually none for transfer credit)
      </button>
      {showHub && (
        <div className="hub-grid">
          {HUB_AREA_ORDER.map((h) => (
            <label key={h} className="hub-check">
              <input
                type="checkbox"
                checked={hub.includes(h)}
                onChange={() => setHub((c) => (c.includes(h) ? c.filter((x) => x !== h) : [...c, h]))}
              />
              <b>{h}</b> {HUB_AREAS[h].name}
            </label>
          ))}
        </div>
      )}
    </>
  );
}

export function CreditsPanel() {
  const { state, update, usage } = usePlanner();
  const ap = state.ext.filter((e) => e.kind === 'AP');
  const tr = state.ext.filter((e) => e.kind !== 'AP');
  const total = (list: ExtCredit[]) => list.reduce((s, e) => s + e.items.reduce((a, i) => a + i.credits, 0), 0);
  const remove = (id: string) => update((s) => ({ ...s, ext: s.ext.filter((e) => e.uid !== id) }));

  const Row = ({ e }: { e: ExtCredit }) => (
    <tr>
      <td>
        <b>{e.label}</b>
      </td>
      <td>
        {e.items.map((i, k) => {
          const used = usage.get(i.code);
          return (
            <div key={k}>
              <span className="pre-tag">{i.code}</span> {i.title ?? getCourse(i.code, state).title} · {i.credits} cr
              {i.hub.length ? <> · Hub: {i.hub.join(', ')}</> : null}
              {used?.length ? <span className="ok-text small"> ✓ {used.join('; ')}</span> : <span className="muted small"> · counts as elective credit</span>}
            </div>
          );
        })}
      </td>
      <td>
        <button className="icon-btn" onClick={() => remove(e.uid)} title="Remove">
          ×
        </button>
      </td>
    </tr>
  );

  return (
    <div className="credits-panel">
      <section className="card">
        <h3>AP credit · {total(ap)} credits</h3>
        <p className="muted small">
          From BU's Advanced Credit Guide 2026–27. Most exams need a 4 or 5. You can't get duplicate credit for exams that
          map to the same BU course, and each school or college decides how AP credit applies. Exams with no BU credit on
          the chart: {AP_NO_CREDIT.join(', ')}.
        </p>
        <APForm />
        {ap.length > 0 && (
          <table className="ext-table">
            <tbody>
              {ap.map((e) => (
                <Row key={e.uid} e={e} />
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h3>Transfer & other credit · {total(tr)} credits</h3>
        <p className="muted small">
          Enter the code exactly as BU posted it. Generic credit like <code>QST MK 2TR</code> (a 200-level marketing transfer
          course) counts toward total credits and any elective slot it fits, such as free electives. If BU equated it to a
          specific course, fill in "Counts as" and it will also satisfy that course's requirements and prerequisites. BU
          accepts at most 68 transfer credits.
        </p>
        <TransferForm />
        {tr.length > 0 && (
          <table className="ext-table">
            <tbody>
              {tr.map((e) => (
                <Row key={e.uid} e={e} />
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
