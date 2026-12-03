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

// Tiny parser/evaluator for prerequisite expressions such as
//   "(CAS MA 225 | CAS MA 230) & ~QST XP 298"

export type PNode =
  | { t: 'atom'; code: string; concurrent: boolean }
  | { t: 'and' | 'or'; kids: PNode[] };

export type PStatus = 'ok' | 'late' | 'missing';

function tokenize(expr: string): string[] {
  const out: string[] = [];
  let buf = '';
  const flush = () => {
    const s = buf.trim();
    if (s) out.push(s);
    buf = '';
  };
  for (const ch of expr) {
    if (ch === '(' || ch === ')' || ch === '&' || ch === '|') {
      flush();
      out.push(ch);
    } else buf += ch;
  }
  flush();
  return out;
}

export function parsePrereq(expr: string | undefined): PNode | null {
  if (!expr || !expr.trim()) return null;
  const toks = tokenize(expr);
  let i = 0;

  // Malformed input (a dangling "&", empty parentheses, …) drops the empty operand
  // instead of producing a blank atom.
  const group = (t: 'and' | 'or', parts: (PNode | null)[]): PNode | null => {
    const kids = parts.filter((k): k is PNode => k !== null);
    return kids.length === 0 ? null : kids.length === 1 ? kids[0] : { t, kids };
  };
  const parseOr = (): PNode | null => {
    const kids = [parseAnd()];
    while (toks[i] === '|') {
      i++;
      kids.push(parseAnd());
    }
    return group('or', kids);
  };
  const parseAnd = (): PNode | null => {
    const kids = [parseAtom()];
    while (toks[i] === '&') {
      i++;
      kids.push(parseAtom());
    }
    return group('and', kids);
  };
  const parseAtom = (): PNode | null => {
    const tok = toks[i];
    if (tok === undefined || tok === ')' || tok === '&' || tok === '|') return null;
    i++;
    if (tok === '(') {
      const n = parseOr();
      if (toks[i] === ')') i++;
      return n;
    }
    const concurrent = tok.startsWith('~');
    const code = tok.replace(/^~\s*/, '').replace(/\s+/g, ' ').toUpperCase();
    return code ? { t: 'atom', code, concurrent } : null;
  };

  // Skip stray closing parentheses so the rest of the expression is still read.
  const parts: (PNode | null)[] = [];
  while (i < toks.length) {
    const before = i;
    parts.push(parseOr());
    if (i === before || toks[i] === ')') i++;
  }
  return group('and', parts);
}

const RANK: Record<PStatus, number> = { ok: 2, late: 1, missing: 0 };

export interface AtomResult {
  code: string;
  concurrent: boolean;
  status: PStatus;
  where?: string;
}

export function evalPrereq(
  node: PNode,
  look: (code: string, concurrent: boolean) => { status: PStatus; where?: string },
  atoms: AtomResult[] = [],
): { status: PStatus; atoms: AtomResult[] } {
  const rec = (n: PNode): PStatus => {
    if (n.t === 'atom') {
      const r = look(n.code, n.concurrent);
      atoms.push({ code: n.code, concurrent: n.concurrent, status: r.status, where: r.where });
      return r.status;
    }
    const vals = n.kids.map(rec);
    if (n.t === 'and') return vals.reduce((a, b) => (RANK[a] <= RANK[b] ? a : b));
    return vals.reduce((a, b) => (RANK[a] >= RANK[b] ? a : b));
  };
  return { status: rec(node), atoms };
}

/** Render back to a readable string. */
export function prereqToString(n: PNode | null, top = true): string {
  if (!n) return '';
  if (n.t === 'atom') return `${n.concurrent ? '~' : ''}${n.code}`;
  const s = n.kids.map((k) => prereqToString(k, false)).join(n.t === 'and' ? ' & ' : ' | ');
  return top ? s : `(${s})`;
}
