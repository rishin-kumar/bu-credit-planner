import { useMemo, useRef, useState } from 'react';
import { searchCourses } from '../lib/codes';
import { usePlanner } from './ctx';

/**
 * Autocomplete input over the whole BU catalog (~10k courses).
 * Enter picks the highlighted suggestion, or submits the raw text if none is highlighted.
 */
export function CourseSearch({
  onPick,
  placeholder = '+ add course (code or title)',
  initial = '',
  autoFocus,
  className,
}: {
  onPick: (code: string) => void;
  placeholder?: string;
  initial?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  const { state } = usePlanner();
  const [v, setV] = useState(initial);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const results = useMemo(() => (open ? searchCourses(v, state, 12) : []), [v, open, state]);

  const pick = (code: string) => {
    onPick(code);
    setV('');
    setOpen(false);
    setHi(0);
  };

  return (
    <div className={`course-search ${className ?? ''}`}>
      <input
        ref={ref}
        value={v}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => {
          setV(e.target.value);
          setOpen(true);
          setHi(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHi((h) => Math.min(h + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHi((h) => Math.max(h - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (results[hi]) pick(results[hi].code);
            else if (v.trim()) pick(v.trim());
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && results.length > 0 && (
        <ul className="cs-list">
          {results.map((c, i) => (
            <li
              key={c.code}
              className={i === hi ? 'hi' : ''}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c.code);
              }}
              onMouseEnter={() => setHi(i)}
            >
              <b>{c.code}</b> <span>{c.title}</span>
              {c.grad && <em> grad</em>}
              {c.hub && c.hub.length > 0 && <small> {c.hub.join(' ')}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
