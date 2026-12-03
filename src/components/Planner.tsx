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

import { useEffect, useState } from 'react';
import { creditsByTerm, prereqReport, type ChipStatus, type Item } from '../lib/audit';
import { getCourse } from '../lib/codes';
import { uid } from '../lib/state';
import { makeTerm, nextRegularTerm, sortTerms, termLabel } from '../lib/terms';
import type { Term } from '../types';
import { UNSCHEDULED } from '../types';
import { CourseSearch } from './CourseSearch';
import { PlacePanel } from './PlacePanel';
import { unplanCourse } from '../lib/placement';
import { usePlanner } from './ctx';

/** Drag payloads: a planned course (moved between terms) or a catalog code (added from the side panel). */
export const DRAG_UID = 'application/x-bu-planned';
export const DRAG_CODE = 'application/x-bu-code';

const STATUS_TEXT: Record<ChipStatus, string> = {
  ok: 'Prerequisites satisfied by earlier courses',
  late: 'Prerequisite is in your plan but not in an earlier term (or class standing not met yet)',
  missing: 'Prerequisite missing from your entire plan',
  unknown: 'Prerequisites not in the database. Click to add them.',
  unscheduled: 'Not scheduled yet',
};

export function CourseChip({ item }: { item: Item }) {
  const { state, built, openCourse, usage } = usePlanner();
  const course = getCourse(item.code, state);
  const rep = prereqReport(course, item.termIndex, built);
  const dup = built.duplicates.some((d) => d.code === item.code);
  const used = usage.get(item.code);
  const tip = [
    `${item.code}: ${course.title}`,
    STATUS_TEXT[rep.status],
    ...rep.atoms.filter((a) => a.status !== 'ok').map((a) => `• ${a.code}: ${a.status === 'missing' ? 'not in plan' : `in ${a.where} (too late)`}`),
    rep.standing && rep.standing.have < rep.standing.need
      ? `• Needs ${rep.standing.label} standing (${rep.standing.need} cr); you'll have ${rep.standing.have}`
      : '',
    used?.length ? `Counts toward: ${used.join('; ')}` : 'Not counting toward any selected program requirement',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div
      className={`chip chip-${rep.status}${dup ? ' chip-dup' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_UID, item.plannedUid ?? '');
        e.dataTransfer.setData('text/plain', item.code);
        e.dataTransfer.effectAllowed = 'move';
        document.body.classList.add('dragging-planned');
      }}
      onDragEnd={() => document.body.classList.remove('dragging-planned')}
      onClick={() => openCourse({ code: item.code, plannedUid: item.plannedUid })}
      title={tip}
    >
      <div className="chip-top">
        <span className="chip-code">{item.code}</span>
        <span className="chip-cr">{item.credits}</span>
      </div>
      <div className="chip-title">{course.title}</div>
      <div className="chip-tags">
        {item.hub.map((h) => (
          <span key={h} className="hub-tag">
            {h}
          </span>
        ))}
        {!item.hubKnown && <span className="hub-tag hub-unknown">Hub ?</span>}
        {used?.length ? <span className="use-dot" title={used.join('; ')}>✓ req</span> : null}
      </div>
    </div>
  );
}

function AddCourseInput({ termId }: { termId: string }) {
  const { addCourse } = usePlanner();
  return <CourseSearch className="add-input" onPick={(code) => addCourse(code, termId)} />;
}

export function TermCard({ term, index, credits }: { term: Term | null; index: number; credits: number }) {
  const { built, update, addCourse } = usePlanner();
  const [over, setOver] = useState(false);
  const id = term?.id ?? UNSCHEDULED;
  const items = built.all.filter((i) => i.source === 'plan' && i.termIndex === index);
  const regular = term && (term.season === 'Fall' || term.season === 'Spring');
  const load = !regular || credits === 0 ? '' : credits > 18 ? 'over' : credits < 12 ? 'under' : 'good';

  return (
    <div
      className={`term${over ? ' drop' : ''}${term ? '' : ' term-unsched'}${term?.season.startsWith('Summer') ? ' term-summer' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation(); // the wishlist card sits inside the side panel, which has its own drop handler
        setOver(false);
        const code = e.dataTransfer.getData(DRAG_CODE);
        if (code) return addCourse(code, id);
        const pu = e.dataTransfer.getData(DRAG_UID);
        if (pu) update((s) => ({ ...s, planned: s.planned.map((p) => (p.uid === pu ? { ...p, termId: id } : p)) }));
      }}
    >
      <div className="term-head">
        <span className="term-name">{term ? termLabel(term) : 'Unscheduled'}</span>
        <span className={`term-cr load-${load}`}>{credits} cr</span>
        {term && (
          <button
            className="icon-btn"
            title="Remove this term (its courses move to Unscheduled)"
            onClick={() => {
              if (items.length && !confirm(`Remove ${termLabel(term)}? Its ${items.length} course(s) move to Unscheduled.`)) return;
              update((s) => ({
                ...s,
                terms: s.terms.filter((t) => t.id !== term.id),
                planned: s.planned.map((p) => (p.termId === term.id ? { ...p, termId: UNSCHEDULED } : p)),
              }));
            }}
          >
            ×
          </button>
        )}
      </div>
      <div className="term-body">
        {items.map((it) => (
          <CourseChip key={it.key} item={it} />
        ))}
      </div>
      <AddCourseInput termId={id} />
    </div>
  );
}

/**
 * Group terms into academic years (Fall, Spring, then that summer), keyed by the fall's year. With a January start
 * (Global Gateway, CGS) the first year is just Spring (+ summer), and every later year lines up with BU's
 * (e.g. CGS sophomore year = Fall 2027 + Spring 2028).
 */
function yearGroups(terms: Term[]) {
  const groups: { label: string; key: number; terms: { t: Term; i: number }[] }[] = [];
  terms.forEach((t, i) => {
    const key = t.season === 'Fall' ? t.year : t.year - 1;
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { label: '', key, terms: [] };
      groups.push(g);
    }
    g.terms.push({ t, i });
  });
  groups.sort((a, b) => a.key - b.key);
  groups.forEach((g, n) => {
    g.label = `Year ${n + 1} · ${g.key}–${String(g.key + 1).slice(2)}`;
  });
  return groups;
}

export function Planner() {
  const { state, built, update } = usePlanner();

  // Dropping a planned course anywhere outside a term takes it out of its term (see unplanCourse): term cards stop
  // their own drop events, so whatever reaches the document landed somewhere else on the page.
  useEffect(() => {
    const isPlanned = (e: DragEvent) => !!e.dataTransfer?.types.includes(DRAG_UID);
    const over = (e: DragEvent) => {
      if (!isPlanned(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    };
    const drop = (e: DragEvent) => {
      if (!isPlanned(e)) return;
      e.preventDefault();
      const pu = e.dataTransfer!.getData(DRAG_UID);
      if (pu) update((s) => unplanCourse(s, pu));
    };
    // A chip moved to another term unmounts before its own dragend fires, so clear the highlight here (capture
    // phase: term cards stop the drop event from bubbling).
    const end = () => document.body.classList.remove('dragging-planned');
    document.addEventListener('dragover', over);
    document.addEventListener('drop', drop);
    document.addEventListener('drop', end, true);
    document.addEventListener('dragend', end, true);
    return () => {
      document.removeEventListener('dragover', over);
      document.removeEventListener('drop', drop);
      document.removeEventListener('drop', end, true);
      document.removeEventListener('dragend', end, true);
      end();
    };
  }, [update]);

  const terms = sortTerms(state.terms);
  const byTerm = creditsByTerm(built);
  const groups = yearGroups(terms);
  const preBU = built.all.filter((i) => i.source !== 'plan');
  const preCredits = preBU.reduce((s, i) => s + i.credits, 0);

  const addSummer = (key: number) => {
    const year = key + 1; // the summer after that academic year's spring
    update((s) => {
      const has1 = s.terms.some((t) => t.id === makeTerm('Summer 1', year).id);
      const has2 = s.terms.some((t) => t.id === makeTerm('Summer 2', year).id);
      if (has1 && has2) return s;
      return { ...s, terms: [...s.terms, makeTerm(has1 ? 'Summer 2' : 'Summer 1', year)] };
    });
  };

  return (
    <div className="planner">
      <div className="legend">
        <span className="lg lg-ok">Prereqs taken earlier</span>
        <span className="lg lg-late">Prereq in plan but not earlier / standing</span>
        <span className="lg lg-missing">Prereq missing from plan</span>
        <span className="lg lg-unknown">Prereqs unknown</span>
        <span className="muted">Drag courses between terms. Drop one anywhere outside the terms to unplan it. Click a course for details.</span>
      </div>

      {preBU.length > 0 && (
        <div className="pre-bu">
          <b>Before BU</b> (AP / transfer): {preCredits} credits:{' '}
          {preBU.map((i) => (
            <span key={i.key} className="pre-tag" title={i.termLabel}>
              {i.code}
            </span>
          ))}
        </div>
      )}

      <div className="planner-layout">
      <div className="terms-col">
      {groups.map((g) => {
        const hasBothSummers = g.terms.filter(({ t }) => t.season.startsWith('Summer')).length >= 2;
        return (
          <div key={g.key} className="year-row">
            <div className="year-label">
              <span>{g.label}</span>
              {!hasBothSummers && (
                <button className="btn-link" onClick={() => addSummer(g.key)}>
                  + summer term
                </button>
              )}
            </div>
            <div className="year-terms">
              {g.terms.map(({ t, i }) => (
                <TermCard key={t.id} term={t} index={i} credits={byTerm.get(i) ?? 0} />
              ))}
            </div>
          </div>
        );
      })}

      <div className="planner-actions">
        <button
          className="btn"
          onClick={() => update((s) => ({ ...s, terms: [...s.terms, nextRegularTerm(s.terms)] }))}
        >
          + Add semester at end
        </button>
      </div>
      </div>
      <PlacePanel />
      </div>
    </div>
  );
}

export const newPlanned = (code: string, termId: string) => ({ uid: uid(), code, termId });
