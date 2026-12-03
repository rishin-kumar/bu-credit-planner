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

import { CATALOG_LIST } from '../data/courses';
import { HUB_AREAS } from '../data/hub';
import type { HubArea } from '../types';
import { usePlanner } from './ctx';

export function HubPanel() {
  const { hub, state, update, openCourse, promptAdd, built } = usePlanner();
  const planCodes = new Set(built.effective.map((i) => i.code));

  // Suggestions: catalog courses (not yet planned) carrying an area still needed.
  // Prefer intro-level CAS courses: they usually have no prerequisites.
  const suggestFor = (areas: HubArea[]) =>
    CATALOG_LIST.filter(
      (c) => !c.grad && !planCodes.has(c.code) && c.hub?.some((h) => areas.includes(h)) && !c.prereq && !c.prereqText,
    )
      .map((c) => ({ c, k: (c.code.startsWith('CAS') ? 0 : 1000) + Number(c.code.split(' ')[2]?.slice(0, 3) ?? 999) }))
      .sort((a, b) => a.k - b.k)
      .slice(0, 8)
      .map((x) => x.c);

  let lastCap = '';
  return (
    <div className="hub-panel">
      <div className="hub-top">
        <div>
          <div className="big-num">
            {hub.done}/{hub.total}
          </div>
          <div className="muted">Hub requirements fulfilled</div>
        </div>
        <label className="toggle">
          <input
            type="checkbox"
            checked={state.hubMode === 'transfer'}
            onChange={(e) => update((s) => ({ ...s, hubMode: e.target.checked ? 'transfer' : 'firstYear' }))}
          />
          I entered BU as a transfer student (10-requirement Hub)
        </label>
      </div>
      <div className="bar">
        <div className="bar-fill" style={{ width: `${(hub.done / hub.total) * 100}%` }} />
      </div>

      {hub.unknownCourses.length > 0 && (
        <div className="callout warn">
          These planned courses have unknown Hub units, so they aren't counted yet. Click one to add its Hub units:{' '}
          {hub.unknownCourses.map((i) => (
            <button key={i.key} className="btn-sm" onClick={() => openCourse({ code: i.code, plannedUid: i.plannedUid })}>
              {i.code}
            </button>
          ))}
        </div>
      )}

      <table className="hub-table">
        <tbody>
          {hub.reqs.map(({ req, fills }) => {
            const capRow = req.capacity !== lastCap;
            lastCap = req.capacity;
            const done = fills.length >= req.count;
            return [
              capRow && (
                <tr key={`cap-${req.id}`} className="cap-row">
                  <td colSpan={3}>{req.capacity}</td>
                </tr>
              ),
              <tr key={req.id} className={done ? 'hub-done' : ''}>
                <td className="hub-name">
                  <span className="pips">
                    {Array.from({ length: req.count }).map((_, i) => (
                      <span key={i} className={`pip ${i < fills.length ? 'on' : ''}`} />
                    ))}
                  </span>
                  {req.label}
                  <span className="muted small"> ({req.areas.join('/')})</span>
                </td>
                <td className="hub-fills">
                  {fills.map(({ item, area }) => (
                    <span
                      key={item.key + area}
                      className={`fill-tag src-${item.source}`}
                      onClick={() => openCourse({ code: item.code, plannedUid: item.plannedUid })}
                      title={`${item.title} · ${item.termLabel}`}
                    >
                      {item.code}
                    </span>
                  ))}
                </td>
                <td className="hub-sugg">
                  {!done &&
                    suggestFor(req.areas).map((c) => (
                      <button key={c.code} className="opt mini" title={c.title} onClick={() => promptAdd(c.code)}>
                        + {c.code}
                      </button>
                    ))}
                </td>
              </tr>,
            ];
          })}
        </tbody>
      </table>

      {hub.overflow.length > 0 && (
        <div className="overflow">
          <b>Extra Hub units</b> (area already full, so these don't count):{' '}
          {hub.overflow.map(({ item, area }) => (
            <span key={item.key + area} className="hub-tag">
              {item.code}: {area}
            </span>
          ))}
        </div>
      )}

      <div className="muted small hub-foot">
        <p>
          Hub units come from the BU Bulletin course pages. AP credit earns the Hub units on BU's 2026–27 AP chart, which can
          differ from the BU course's own units. Courses taken at other universities don't meet Hub requirements, even when
          they're equated to a BU course, so transfer credit starts with no Hub units (you can edit that). Hub areas:{' '}
          {Object.entries(HUB_AREAS)
            .map(([k, v]) => `${k} = ${v.name}`)
            .join('; ')}
          .
        </p>
      </div>
    </div>
  );
}
