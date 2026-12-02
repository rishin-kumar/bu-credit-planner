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

  const parseOr = (): PNode => {
    const kids = [parseAnd()];
    while (toks[i] === '|') {
      i++;
      kids.push(parseAnd());
    }
    return kids.length === 1 ? kids[0] : { t: 'or', kids };
  };
  const parseAnd = (): PNode => {
    const kids = [parseAtom()];
    while (toks[i] === '&') {
      i++;
      kids.push(parseAtom());
    }
    return kids.length === 1 ? kids[0] : { t: 'and', kids };
  };
  const parseAtom = (): PNode => {
    const tok = toks[i++];
    if (tok === '(') {
      const n = parseOr();
      if (toks[i] === ')') i++;
      return n;
    }
    const raw = (tok ?? '').trim();
    const concurrent = raw.startsWith('~');
    return { t: 'atom', code: raw.replace(/^~\s*/, '').replace(/\s+/g, ' ').toUpperCase(), concurrent };
  };

  try {
    return parseOr();
  } catch {
    return null;
  }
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
