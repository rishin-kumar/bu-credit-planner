#!/usr/bin/env python3
# Copyright 2026 Rishin Kumar (rishin-kumar)
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""
Scrape the Boston University Bulletin (https://www.bu.edu/academics/) into JSON
data for the planner.

    python3 scripts/scrape_bulletin.py courses     # all course listings
    python3 scripts/scrape_bulletin.py programs    # all undergraduate majors & minors
    python3 scripts/scrape_bulletin.py all

Output:
    src/data/generated/courses.json
    src/data/generated/programs.json

Fetched HTML is cached in .bulletin-cache/ so re-runs are fast. Delete the cache
to pick up Bulletin changes. Standard library only.
"""
from __future__ import annotations

import html
import json
import os
import re
import sys
import time
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.bulletin-cache'
OUT = ROOT / 'src' / 'data' / 'generated'
BASE = 'https://www.bu.edu/academics'
UA = 'Mozilla/5.0 (compatible; personal-degree-planner)'
DELAY = 0.35  # seconds between network requests (be polite)

COURSE_SCHOOLS = [
    'cas', 'cds', 'cfa', 'cgs', 'com', 'eng', 'khc', 'met', 'questrom', 'sar',
    'sha', 'wheelock', 'sph', 'ssw', 'hub', 'gms', 'sth', 'law',
]
# Schools whose /programs/ pages list undergraduate majors/minors.
PROGRAM_SCHOOLS = [
    'cas', 'cds', 'cfa', 'cgs', 'com', 'eng', 'met', 'questrom', 'sar', 'sha',
    'wheelock', 'sph', 'pardee', 'ssw', 'khc',
]

HUB_NAMES = {
    "philosophical inquiry and life's meanings": 'PLM',
    'aesthetic exploration': 'AEX',
    'historical consciousness': 'HCO',
    'scientific inquiry i': 'SI1',
    'social inquiry i': 'SO1',
    'scientific inquiry ii': 'SI2',
    'social inquiry ii': 'SO2',
    'quantitative reasoning i': 'QR1',
    'quantitative reasoning ii': 'QR2',
    'the individual in community': 'IIC',
    'global citizenship and intercultural literacy': 'GCI',
    'ethical reasoning': 'ETR',
    'first-year writing seminar': 'FYW',
    'writing, research, and inquiry': 'WRI',
    'writing-intensive course': 'WIN',
    'oral and/or signed communication': 'OSC',
    'digital/multimedia expression': 'DME',
    'critical thinking': 'CRT',
    'research and information literacy': 'RIL',
    'teamwork/collaboration': 'TWC',
    'creativity/innovation': 'CRI',
}

NUM_WORDS = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7,
    'eight': 8, 'nine': 9, 'ten': 10, 'eleven': 11, 'twelve': 12,
    'a single': 1, 'an': 1,
}

# ---------------------------------------------------------------------------
# fetching
# ---------------------------------------------------------------------------

def fetch(url: str) -> str | None:
    CACHE.mkdir(exist_ok=True)
    key = re.sub(r'[^A-Za-z0-9]+', '_', url.replace(BASE, ''))[:180] + '.html'
    path = CACHE / key
    if path.exists():
        # An empty cache file records a 404.
        return path.read_text(encoding='utf-8', errors='replace') or None
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                body = r.read().decode('utf-8', errors='replace')
            path.write_text(body, encoding='utf-8')
            time.sleep(DELAY)
            return body
        except urllib.error.HTTPError as e:
            if e.code == 404:
                path.write_text('', encoding='utf-8')
                return None
            time.sleep(2 * (attempt + 1))
        except Exception:
            time.sleep(2 * (attempt + 1))
    print(f'  ! failed {url}', file=sys.stderr)
    return None


def text_of(fragment: str) -> str:
    t = re.sub(r'<[^>]+>', ' ', fragment)
    t = html.unescape(t).replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', t).strip()

# ---------------------------------------------------------------------------
# course codes & prerequisite parsing
# ---------------------------------------------------------------------------

SCHOOL_CODES = (
    'CAS|CDS|CFA|CGS|COM|ENG|KHC|MET|QST|SAR|SHA|WED|SED|SPH|SSW|HUB|GMS|STH|LAW|'
    'MED|SDM|EDU|XAS|XRG|OTP|PDP|FRA'
)
# "CAS EC 101", "CASEC101", "CASEC 101", "CAS EC101"
FULL_CODE = re.compile(rf'\b({SCHOOL_CODES})\s?([A-Z]{{2}})\s?(\d{{3}}|\dTR)\b')
# "EC 101" (no school)
SHORT_CODE = re.compile(r'\b([A-Z]{2})\s?(\d{3})\b')


def norm_code(school: str, dept: str, num: str) -> str:
    return f'{school} {dept} {num}'


def extract_codes(text: str, default_school: str | None, known: set[str] | None = None) -> list[str]:
    """Find course codes in reading order. Short codes inherit the last seen school;
    bare 3-digit numbers right after a code inherit its school+dept ("MA 121, 122, or 123")."""
    out: list[str] = []
    i = 0
    last_school = default_school
    last_dept = None
    tokens = re.finditer(
        rf'\b(?:({SCHOOL_CODES})\s?([A-Z]{{2}})\s?(\d{{3}}[A-Z]?)|([A-Z]{{2}})\s?(\d{{3}}[A-Z]?)|(\d{{3}}))\b', text)
    prev_end = -100
    for m in tokens:
        if m.group(1):
            last_school, last_dept = m.group(1), m.group(2)
            code = norm_code(m.group(1), m.group(2), m.group(3))
        elif m.group(4):
            if not last_school:
                continue
            if m.group(4) in ('AP', 'IB', 'GPA'):
                continue
            last_dept = m.group(4)
            code = norm_code(last_school, m.group(4), m.group(5))
        else:
            # bare number: only when it closely follows a code ("121, 122, or 123")
            gap = text[prev_end:m.start()]
            if not last_dept or m.start() - prev_end > 8 or not re.fullmatch(r'[\s,/&]*(?:or|and)?[\s,/&]*', gap):
                continue
            code = norm_code(last_school, last_dept, m.group(6))
        prev_end = m.end()
        if known is not None and code not in known and not code.split(' ')[0] in ('CAS', 'QST'):
            pass
        if code not in out:
            out.append(code)
    return out


def prereq_to_expr(text: str, school: str) -> str | None:
    """Best-effort conversion of Bulletin prerequisite prose into the app's
    expression syntax. Returns None if the result can't be trusted."""
    t = text
    concurrent = bool(re.search(r'concurren|co-?requisite|previously or concurrently', t, re.I))
    # Tokenize: codes, parens, and/or/&/,/;
    pat = re.compile(
        rf'(?P<code>\b(?:{SCHOOL_CODES})\s?[A-Z]{{2}}\s?\d{{3}}\b|\b[A-Z]{{2}}\s?\d{{3}}\b)'
        r'|(?P<num>\b\d{3}\b)'
        r'|(?P<lp>\()|(?P<rp>\))'
        r'|(?P<and>\band\b|&|;|\bplus\b|\bas well as\b)'
        r'|(?P<or>\bor\b|/)'
        r'|(?P<comma>,)'
    )
    toks: list[tuple[str, str]] = []
    last_school, last_dept = school, None
    for m in pat.finditer(t):
        k = m.lastgroup
        v = m.group(k)
        if k == 'code':
            fm = re.match(rf'({SCHOOL_CODES})\s?([A-Z]{{2}})\s?(\d{{3}})', v)
            if fm:
                last_school, last_dept = fm.group(1), fm.group(2)
                v = norm_code(*fm.groups())
            else:
                sm = re.match(r'([A-Z]{2})\s?(\d{3})', v)
                last_dept = sm.group(1)
                v = norm_code(last_school, sm.group(1), sm.group(2))
            toks.append(('code', v))
        elif k == 'num':
            if last_dept and toks and toks[-1][0] in ('or', 'comma', 'and', 'code'):
                toks.append(('code', norm_code(last_school, last_dept, v)))
        elif k in ('lp', 'rp', 'and', 'or', 'comma'):
            toks.append((k, v))
    if not any(k == 'code' for k, _ in toks):
        return None

    # Decide what commas mean per paren group: OR if the group uses "or" but not "and".
    def resolve(tokens):
        out, stack = [], [[]]
        for tk in tokens:
            if tk[0] == 'lp':
                stack.append([])
            elif tk[0] == 'rp':
                if len(stack) > 1:
                    grp = stack.pop()
                    stack[-1].append(('grp', grp))
            else:
                stack[-1].append(tk)
        while len(stack) > 1:
            grp = stack.pop()
            stack[-1].extend(grp)
        return stack[0]

    tree = resolve(toks)

    def render(group) -> str:
        kinds = {k for k, _ in group}
        comma_as = '|' if ('or' in kinds and 'and' not in kinds) else '&'
        parts: list[str] = []
        for k, v in group:
            if k == 'code':
                parts.append(('~' if concurrent else '') + v)
            elif k == 'grp':
                inner = render(v)
                if inner:
                    parts.append(f'({inner})')
            elif k == 'and':
                parts.append('&')
            elif k == 'or':
                parts.append('|')
            elif k == 'comma':
                parts.append(comma_as)
        # clean operator runs: keep '|' if any '|' in a run (e.g. ", or"), drop leading/trailing
        cleaned: list[str] = []
        for p in parts:
            if p in ('&', '|'):
                if not cleaned:
                    continue
                if cleaned[-1] in ('&', '|'):
                    if p == '|':
                        cleaned[-1] = '|'
                    continue
            cleaned.append(p)
        while cleaned and cleaned[-1] in ('&', '|'):
            cleaned.pop()
        # operands adjacent without an operator -> AND
        fixed: list[str] = []
        for p in cleaned:
            if fixed and fixed[-1] not in ('&', '|') and p not in ('&', '|'):
                fixed.append('&')
            fixed.append(p)
        s = ' '.join(fixed)
        # unwrap a single parenthesized operand
        if re.fullmatch(r'\([^()]*\)', s):
            s = s[1:-1]
        return s

    expr = render(tree)
    expr = re.sub(r'\(\s*\)', '', expr).strip()
    if not expr or not _valid_expr(expr):
        return None
    return expr


def _valid_expr(expr: str) -> bool:
    depth = 0
    expect_operand = True
    for tok in re.findall(r'\(|\)|&|\||~?[A-Z]{3} [A-Z]{2} \d{3}', expr):
        if tok == '(':
            if not expect_operand:
                return False
            depth += 1
        elif tok == ')':
            if expect_operand:
                return False
            depth -= 1
            if depth < 0:
                return False
        elif tok in ('&', '|'):
            if expect_operand:
                return False
            expect_operand = True
        else:
            if not expect_operand:
                return False
            expect_operand = False
    return depth == 0 and not expect_operand

# ---------------------------------------------------------------------------
# courses
# ---------------------------------------------------------------------------

COURSE_HEAD = re.compile(
    r'<li>\s*<a href="(/academics/[^"]+/courses/[^"]+/)"><strong>(.*?)</strong></a><br\s*/?>', re.S)


def course_items(page: str) -> list[tuple[str, str, str]]:
    """Split a listing page's course feed into (href, strong, body) per course."""
    a = page.find('<ul class="course-feed">')
    if a < 0:
        return []
    b = page.find('<div class="pagination"', a)
    feed = page[a:b if b > 0 else len(page)]
    heads = list(COURSE_HEAD.finditer(feed))
    out = []
    for i, m in enumerate(heads):
        end = heads[i + 1].start() if i + 1 < len(heads) else len(feed)
        out.append((m.group(1), m.group(2), feed[m.end():end]))
    return out


def parse_course_li(href: str, strong: str, body: str) -> dict | None:
    head = text_of(strong)
    m = re.match(rf'^({SCHOOL_CODES})\s+([A-Z]{{2}})\s+(\d{{3}}[A-Z0-9]*)(?:\s+[A-Z0-9]{{1,3}})?\s*:\s*(.*)$', head)
    if not m:
        return None
    code = norm_code(m.group(1), m.group(2), m.group(3))
    title = m.group(4).strip()
    school = m.group(1)

    hub_html = ''
    hm = re.search(r'<ul class="cf-hub-offerings">(.*?)</ul>', body, re.S)
    if hm:
        hub_html = hm.group(1)
    body_wo_hub = re.sub(r'<div class="cf-hub-ind">.*', '', body, flags=re.S)
    desc = text_of(body_wo_hub)

    hub = []
    for li in re.findall(r'<li[^>]*>(.*?)</li>', hub_html, re.S):
        name = text_of(li).lower().replace('’', "'")
        name = re.sub(r'\s+', ' ', name)
        c = HUB_NAMES.get(name)
        if not c:
            # tolerate minor wording changes
            for k, v in HUB_NAMES.items():
                if name.startswith(k[:18]):
                    c = v
                    break
        if c and c not in hub:
            hub.append(c)

    prereq_text = ''
    pm = re.match(r'^((?:Undergraduate|Graduate)?\s*(?:Prerequisites?|Corequisites?)\s*:.*?)(?:\s+-\s+|$)', desc)
    if pm:
        # Use only the undergraduate prerequisite clause when both are present.
        prereq_text = pm.group(1)
        prereq_text = re.split(r'\bGraduate Prerequisites\s*:', prereq_text)[0].strip()
        desc = desc[pm.end():]
    if prereq_text.lower().startswith('graduate'):
        prereq_text_ug = ''
    else:
        prereq_text_ug = re.sub(r'^(Undergraduate\s*)?(Prerequisites?|Corequisites?)\s*:\s*', '', prereq_text).strip()

    entry: dict = {'code': code, 'title': title}
    credits = None
    cm = re.search(r'\((\d(?:\.\d)?)\s*(?:units?|credits?)\)', desc) or re.search(
        r'\b(\d)[- ](?:unit|credit)s? course\b', desc, re.I)
    if cm:
        try:
            credits = float(cm.group(1))
            if credits.is_integer():
                credits = int(credits)
        except ValueError:
            credits = None
    if credits is not None and credits != 4:
        entry['credits'] = credits
    entry['hub'] = hub
    if prereq_text_ug:
        entry['prereqText'] = prereq_text_ug[:400]
        expr = prereq_to_expr(prereq_text_ug, school)
        if expr:
            entry['prereq'] = expr
        else:
            entry['prereqUnknown'] = True
        st = re.search(r'\b(sophomore|junior|senior)\b[^.;]*\bstanding\b', prereq_text_ug, re.I)
        if st:
            entry['standing'] = {'sophomore': 2, 'junior': 3, 'senior': 4}[st.group(1).lower()]
    if re.search(r'\bgraduate students? only\b|\bgraduate[- ]level\b', desc, re.I) or re.match(r'.* [6-9]\d\d$', code):
        entry['grad'] = True
    return entry


# Bulletin URL directory for each school code (course pages live at /academics/<dir>/courses/<slug>/).
SCHOOL_DIRS = {
    'CAS': 'cas', 'CDS': 'cds', 'CFA': 'cfa', 'CGS': 'cgs', 'COM': 'com', 'ENG': 'eng', 'KHC': 'khc',
    'MET': 'met', 'QST': 'questrom', 'SAR': 'sar', 'SHA': 'sha', 'WED': 'wheelock', 'SPH': 'sph',
    'SSW': 'ssw', 'HUB': 'hub', 'GMS': 'gms', 'STH': 'sth', 'LAW': 'law',
}


def fetch_course_page(code: str) -> dict | None:
    """Parse a single course page. Some departments (e.g. CAS Chemistry) have course
    pages but are missing from their school's course listing."""
    school, dept, num = code.split(' ')
    d = SCHOOL_DIRS.get(school)
    if not d:
        return None
    page = fetch(f'{BASE}/{d}/courses/{school.lower()}-{dept.lower()}-{num.lower()}/')
    if not page:
        return None
    h1 = re.search(r"<h1>([^<]*)</h1>\s*<h2>([^<]*)</h2>", page)
    content = re.search(r'<div id="course-content">(.*?)<div class="cf-course">', page, re.S)
    if not h1 or not content or text_of(h1.group(2)) != code:
        return None
    body = content.group(1)
    hub = re.search(r'<div class="cf-hub-ind">.*?</ul>\s*</div>', body, re.S)
    desc = re.search(r'<p>(.*?)</p>', body, re.S)
    # Rebuild it in listing form: description first, then the Hub block.
    li_body = (desc.group(1) if desc else '') + (hub.group(0) if hub else '')
    entry = parse_course_li('', f'{code}: {text_of(h1.group(1))}', li_body)
    units = re.search(r'<dt>Units:</dt>\s*<dd>\s*([\d.]+)\s*</dd>', body)
    if entry and units:
        u = float(units.group(1))
        u = int(u) if u.is_integer() else u
        if u != 4:
            entry['credits'] = u
        else:
            entry.pop('credits', None)
    return entry


def prereq_atoms(expr: str) -> list[str]:
    return re.findall(r'[A-Z]{3} [A-Z]{2} \d{3}', expr or '')


def fix_prereq_schools(courses: dict[str, dict]) -> int:
    """Short codes in prose inherit the course's school ("EK 103" in a CAS course
    becomes "CAS EK 103"). When that code doesn't exist but the same dept+number exists
    under exactly one other school, use that one."""
    by_short: dict[str, list[str]] = {}
    for c in courses:
        by_short.setdefault(c.split(' ', 1)[1], []).append(c)
    fixed = 0
    for e in courses.values():
        expr = e.get('prereq')
        if not expr:
            continue

        def sub(m):
            nonlocal fixed
            code = m.group(0)
            if code in courses:
                return code
            alts = by_short.get(code.split(' ', 1)[1], [])
            if len(alts) == 1:
                fixed += 1
                return alts[0]
            return code
        e['prereq'] = re.sub(r'[A-Z]{3} [A-Z]{2} \d{3}', sub, expr)
    return fixed


def backfill_courses(courses: dict[str, dict], wanted: set[str], rounds: int = 3) -> int:
    """Fetch individual pages for referenced codes missing from the listings
    (and then for the prerequisites of what was fetched)."""
    added = 0
    tried: set[str] = set()
    for _ in range(rounds):
        todo = sorted(c for c in wanted if c not in courses and c not in tried)
        if not todo:
            break
        print(f'backfill: fetching {len(todo)} course pages missing from the listings', flush=True)
        wanted = set()
        for code in todo:
            tried.add(code)
            e = fetch_course_page(code)
            if e:
                courses[code] = e
                added += 1
                wanted.update(prereq_atoms(e.get('prereq', '')))
    return added


def referenced_codes(courses: dict[str, dict]) -> set[str]:
    """Codes named in prerequisites and in the hand-written data files."""
    out: set[str] = set()
    for e in courses.values():
        out.update(prereq_atoms(e.get('prereq', '')))
    for f in ('courses.ts', 'programs.ts'):
        p = ROOT / 'src' / 'data' / f
        if p.exists():
            out.update(m.group(0) for m in re.finditer(r"\b(?:%s) [A-Z]{2} \d{3}\b" % SCHOOL_CODES, p.read_text()))
    return out


def scrape_courses() -> list[dict]:
    courses: dict[str, dict] = {}
    for school in COURSE_SCHOOLS:
        first = fetch(f'{BASE}/{school}/courses/')
        if not first:
            print(f'{school}: no listing')
            continue
        pages = [int(n) for n in re.findall(rf'academics/{school}/courses/(\d+)/', first)]
        last = max(pages) if pages else 1
        n_before = len(courses)
        for p in range(1, last + 1):
            body = first if p == 1 else fetch(f'{BASE}/{school}/courses/{p}/')
            if not body:
                continue
            for href, strong, li_body in course_items(body):
                e = parse_course_li(href, strong, li_body)
                if e and e['code'] not in courses:
                    courses[e['code']] = e
            if p % 20 == 0:
                print(f'  {school}: page {p}/{last}', flush=True)
        print(f'{school}: {len(courses) - n_before} courses ({last} pages)', flush=True)
    fix_prereq_schools(courses)
    added = backfill_courses(courses, referenced_codes(courses))
    n = fix_prereq_schools(courses)
    print(f'backfill: added {added} courses; re-pointed {n} prerequisite codes to the right school')
    return sorted(courses.values(), key=lambda c: c['code'])

# ---------------------------------------------------------------------------
# programs (majors & minors)
# ---------------------------------------------------------------------------

UG_PROGRAM = re.compile(
    r'^(?:(BA|BS|BFA|BM|BAS|BSBA|BLS|BSW|BSN|BMus|AB)\b(?!\s*/)(?!.*\b(?:MA|MS|MPH|MBA|PhD|MEd|MAT|DPT|OTD|MSW|MPA)\b)|.*\bMinor\b)',
)
SKIP_TITLE = re.compile(r'\bCertificate\b|\bDual Degree\b|\bBA/|\bBS/|\bto M|\bAccelerated\b|/M[AS]\b|Pre-', re.I)


class Node:
    def __init__(self, tag, attrs=None, parent=None):
        self.tag, self.attrs, self.parent = tag, dict(attrs or []), parent
        self.children: list = []

    def text(self, skip_lists=False) -> str:
        parts = []
        for c in self.children:
            if isinstance(c, str):
                parts.append(c)
            elif skip_lists and c.tag in ('ul', 'ol', 'table'):
                continue
            else:
                parts.append(c.text(skip_lists))
        return re.sub(r'\s+', ' ', html.unescape(' '.join(parts)).replace('\xa0', ' ')).strip()


VOID = {'br', 'img', 'hr', 'input', 'meta', 'link', 'col', 'area', 'base', 'wbr', 'source'}


class TreeBuilder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node('root')
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.children.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag:
            n = n.parent
        if n is not None and n.parent is not None:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.children.append(data)


def count_in(text: str) -> int | None:
    t = text.lower()
    # "any 8 units of …" / "12 units from the following": units, not courses (4 units per course).
    um = re.search(
        r'\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|sixteen|twenty|\d{1,2})\s+'
        r'(?:total\s+|additional\s+|more\s+)?(?:units|credits)\b(?!\s*\))', t)
    if um:
        w = um.group(1)
        n = int(w) if w.isdigit() else {**NUM_WORDS, 'sixteen': 16, 'twenty': 20}.get(w)
        if n and n <= 24 and not re.search(r'\b\d{1,2}\s*-?\s*units?\s+courses?\b|\bfour-unit\b|\b4-unit\b', t[:um.start()]):
            return max(1, -(-n // 4))
    m = re.search(
        r'\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b'
        r'\s+(?:additional\s+|more\s+|other\s+|further\s+|elective\s+|upper[- ]level\s+|advanced\s+|required\s+|4-unit\s+|four-unit\s+)*'
        r'(?:[a-z&/-]+\s+){0,4}?(?:courses?|electives?|of the following|from the following|classes|seminars?)\b',
        t,
    )
    if not m:
        return None
    w = m.group(1)
    n = int(w) if w.isdigit() else NUM_WORDS.get(w)
    if n is None or n > 15:
        return None
    return n


RANGE = re.compile(
    rf'\b(?:({SCHOOL_CODES})\s+)?([A-Z]{{2}})\s?(\d{{3}})\s*(?:through|to|thru|–|-|—)\s*(?:(?:{SCHOOL_CODES})\s+)?(?:[A-Z]{{2}}\s?)?(\d{{3}})\b'
)
LEVEL = re.compile(
    r'\b(?:at the |numbered |at or above the )?(\d)00[- ]?level(?:s)?(?: or (?:above|higher))?|\bnumbered (\d)00 or (?:above|higher)|\b(\d)00 level or (?:above|higher)|\b(\d)00\+', re.I)

PROSE = re.compile(
    r'\b(may not|cannot|can not|excluding|except|similarity|for the purpose|at most|recommended|strongly|should|'
    r'encouraged|substitut|petition|transfer|prior to|permission|in place of|instead of|no more than|not count|'
    r'may count|may be used|may also|counted toward|double[- ]count)\b',
    re.I,
)

SKIP_SECTION = re.compile(
    r'note|honors|learning outcome|admission|transfer|grade|polic|sample|plan of study|four-year|hub|classification|'
    r'contact|overview|related|career|advising|study abroad|declar|residency|accredit|faculty|mission|internship opportunit',
    re.I,
)


def program_from_page(url: str, school: str, body: str) -> dict | None:
    tb = TreeBuilder()
    tb.feed(body)
    # locate content panel
    panel = None
    stack = [tb.root]
    while stack:
        n = stack.pop()
        if isinstance(n, Node):
            if n.attrs.get('class', '').startswith('content-panel'):
                panel = n
                break
            stack.extend(reversed([c for c in n.children if isinstance(c, Node)]))
    if panel is None:
        return None
    h1 = next((c for c in panel.children if isinstance(c, Node) and c.tag == 'h1'), None)
    name = h1.text() if h1 else url.rstrip('/').split('/')[-1]
    kind = 'minor' if re.search(r'\bminor\b', name, re.I) else 'major'
    default_school = {'questrom': 'QST', 'wheelock': 'WED', 'pardee': 'CAS'}.get(school, school.upper())

    sections: list[dict] = []
    notes: list[str] = []
    unparsed: list[str] = []
    credits: dict[str, int] = {}
    state = {
        'section': {'title': 'Requirements', 'reqs': []},
        'skip': False,
        'pending': None,  # {'label','count','options'}
        'in_requirements': False,
        'track': None,
        'heading_level': 9,
    }
    track_options: list[dict] = []
    seen_req_heading = [False]
    seq = [0]

    def rid():
        seq[0] += 1
        return f'a{seq[0]}'

    def flush_pending():
        p = state['pending']
        if p and p['options'] and p['count'] > len(p['options']):
            # A summary line ("six 4-unit courses, as follows:") followed by fewer listed
            # courses than it counts: the listed ones are required; the total is a note.
            notes.append(p['label'])
            for c in p['options']:
                state['section']['reqs'].append({'id': rid(), 'label': c, 'count': 1, 'options': [c]})
        elif p and p['options']:
            state['section']['reqs'].append({
                'id': rid(), 'label': p['label'], 'count': p['count'], 'options': p['options']})
        elif p:
            unparsed.append(p['label'])
        state['pending'] = None

    def new_section(title: str, level: int):
        flush_pending()
        if state['section']['reqs']:
            sections.append(state['section'])
        state['section'] = {'title': title, 'reqs': []}
        if state['track']:
            state['section']['when'] = {'track': state['track']}
        state['skip'] = bool(SKIP_SECTION.search(title)) and not re.search(r'requirement|course', title, re.I)

    def handle_line(raw: str, nested_options: list[str] | None = None):
        line = raw.strip()
        if not line or state['skip']:
            return
        for cm in re.finditer(rf'\b({SCHOOL_CODES})\s+([A-Z]{{2}})\s+(\d{{3}})\b[^()]*?\((\d)\s*units?\)', line):
            credits[norm_code(cm.group(1), cm.group(2), cm.group(3))] = int(cm.group(4))
        n = count_in(line)
        rng = RANGE.search(line)
        lvl = LEVEL.search(line)
        codes = extract_codes(line, default_school)
        label = line if len(line) < 140 else line[:137] + '…'
        sec = state['section']

        if nested_options is not None and n:
            opts = nested_options
            if opts:
                if n >= len(opts):
                    # "Nine courses, four of which must be: A, B, C, D" -> each listed course is required
                    for c in opts:
                        sec['reqs'].append({'id': rid(), 'label': c, 'count': 1, 'options': [c]})
                    if n > len(opts):
                        notes.append(line)
                else:
                    sec['reqs'].append({'id': rid(), 'label': label, 'count': n, 'options': opts})
                return
        if PROSE.search(line) and len(line) > 60:
            notes.append(line)
            return
        if rng and (n or 'through' in line or 'from' in line):
            sch = rng.group(1) or default_school
            dept = rng.group(2)
            lo, hi = int(rng.group(3)), int(rng.group(4))
            if lo < hi:
                sec['reqs'].append({'id': rid(), 'label': label, 'count': n or 1,
                                    'match': {'prefixes': [f'{sch} {dept}'], 'min': lo, 'max': hi}})
                return
        if lvl and n and not codes:
            level = int(next(g for g in lvl.groups() if g)) * 100
            dm = re.search(rf'\b({SCHOOL_CODES})\s+([A-Z]{{2}})\b', line)
            prefixes = [f'{dm.group(1)} {dm.group(2)}'] if dm else None
            match = {'min': level}
            if prefixes:
                match['prefixes'] = prefixes
            else:
                match['prefixes'] = guess_prefixes(url, default_school)
            if match['prefixes']:
                sec['reqs'].append({'id': rid(), 'label': label, 'count': n, 'match': match})
                return
        if codes:
            if state['pending'] is not None and (len(codes) <= 2 or is_crosslisted(line)):
                state['pending']['options'].extend(c for c in codes if c not in state['pending']['options'])
                return
            if n and n >= 1 and len(codes) > 1 and not re.search(r'\band\b', line.split(':')[0]) or (n and len(codes) > n):
                sec['reqs'].append({'id': rid(), 'label': label, 'count': min(n or 1, len(codes)), 'options': codes})
            elif len(codes) == 1:
                sec['reqs'].append({'id': rid(), 'label': codes[0], 'count': 1, 'options': codes})
            elif re.search(r'\bor\b', line) and not re.search(r'\band\b', line):
                sec['reqs'].append({'id': rid(), 'label': label, 'count': 1, 'options': codes})
            elif re.search(r'\band\b|&', line) and not re.search(r'\bor\b', line):
                for c in codes:
                    sec['reqs'].append({'id': rid(), 'label': c, 'count': 1, 'options': [c]})
            else:
                sec['reqs'].append({'id': rid(), 'label': label, 'count': 1, 'options': codes})
            return
        if n:
            flush_pending()
            if re.search(r'following|from:|:\s*$|choose|select|chosen|from among|list', line, re.I):
                state['pending'] = {'label': label, 'count': n, 'options': []}
            else:
                notes.append(line)
            return
        if re.search(r'\bcourses?\b|\bunits\b|\brequire', line, re.I) and len(line) < 400:
            notes.append(line)

    def walk(node: Node):
        for c in node.children:
            if not isinstance(c, Node):
                continue
            tag = c.tag
            if tag in ('script', 'style') or 'sidebar' in c.attrs.get('class', ''):
                continue
            if tag in ('h2', 'h3', 'h4', 'h5', 'h6'):
                title = c.text()
                level = int(tag[1])
                if re.search(r'requirement', title, re.I):
                    seen_req_heading[0] = True
                # Track-like headings become choice options.
                if re.search(r'\b(track|concentration|specialization|specialty|option|emphasis|pathway)\b', title, re.I) \
                        and not re.search(r'requirement|note|minor', title, re.I) and level >= 3:
                    tid = re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')[:40]
                    if all(o['id'] != tid for o in track_options):
                        track_options.append({'id': tid, 'label': title})
                    state['track'] = tid
                    state['heading_level'] = level
                elif state['track'] and level <= state['heading_level']:
                    state['track'] = None
                new_section(title, level)
                continue
            if tag in ('ul', 'ol'):
                lis = [li for li in c.children if isinstance(li, Node) and li.tag == 'li']
                singles = [extract_codes(li.text(), default_school) for li in lis]
                title = state['section']['title']
                if (state['pending'] is None and not state['skip'] and len(lis) >= 5
                        and all(len(x) == 1 or (x and is_crosslisted(li.text())) for x, li in zip(singles, lis))
                        and not re.search(r'requir|core|prerequisite|foundation', title, re.I)):
                    opts = dedupe([code for x in singles for code in x])
                    state['section']['reqs'].append({'id': rid(), 'label': f'One course from: {title}', 'count': 1, 'options': opts})
                    for li in lis:
                        for cm in re.finditer(rf'\b({SCHOOL_CODES})\s+([A-Z]{{2}})\s+(\d{{3}})\b[^()]*?\((\d)\s*units?\)', li.text()):
                            credits[norm_code(cm.group(1), cm.group(2), cm.group(3))] = int(cm.group(4))
                    continue
                for li in lis:
                    if True:
                        nested = [x for x in li.children if isinstance(x, Node) and x.tag in ('ul', 'ol')]
                        own = li.text(skip_lists=True)
                        if nested:
                            opts: list[str] = []
                            for nl in nested:
                                opts.extend(extract_codes(nl.text(), default_school))
                            if count_in(own) and opts:
                                handle_line(own, opts)
                            else:
                                handle_line(own)
                                walk(li)
                        else:
                            handle_line(own)
                continue
            if tag == 'table':
                for tr in iter_nodes(c, 'tr'):
                    handle_line(tr.text())
                continue
            if tag == 'p':
                t = c.text()
                strong_only = all((isinstance(x, Node) and x.tag in ('strong', 'b')) or (isinstance(x, str) and not x.strip())
                                  for x in c.children) and t
                if strong_only and len(t) < 90 and not extract_codes(t, default_school):
                    new_section(t.rstrip(':'), 6)
                    continue
                # Paragraphs: only use when they look like a requirement line.
                if count_in(t) or (extract_codes(t, default_school) and len(t) < 200 and not t.startswith('*')):
                    handle_line(t)
                elif re.search(r'\bcourses?\b|\bunits\b', t) and len(t) < 400 and seen_req_heading[0]:
                    notes.append(t)
                continue
            walk(c)

    walk(panel)
    flush_pending()
    if state['section']['reqs']:
        sections.append(state['section'])

    # Drop sections that only repeat the same code (noise), dedupe reqs.
    clean_sections = []
    for s in sections:
        seen = set()
        reqs = []
        for r in s['reqs']:
            key = json.dumps({k: r[k] for k in ('options', 'match', 'count') if k in r}, sort_keys=True)
            if key in seen:
                continue
            seen.add(key)
            reqs.append(r)
        if reqs:
            s['reqs'] = reqs
            clean_sections.append(s)

    if not clean_sections:
        return None
    pid = 'auto-' + re.sub(r'[^a-z0-9]+', '-', url.replace(BASE, '').lower()).strip('-')
    prog = {
        'id': pid,
        'name': name,
        'kind': kind,
        'school': default_school,
        'url': url,
        'sections': clean_sections,
        'notes': dedupe([n for n in notes if len(n) > 20])[:25],
        'auto': True,
    }
    used_tracks = {s.get('when', {}).get('track') for s in clean_sections} - {None}
    track_options = [o for o in track_options if o['id'] in used_tracks]
    if len(track_options) >= 2:
        prog['choices'] = [{'id': 'track', 'label': 'Track / option', 'options': track_options}]
    else:
        for s in clean_sections:
            s.pop('when', None)
    if unparsed:
        prog['notes'] = dedupe(prog['notes'] + [f'Not parsed automatically: {u}' for u in unparsed])[:30]
    prog['_credits'] = credits
    return prog


def is_crosslisted(line: str) -> bool:
    """One course under several numbers: "CAS JS 367/CI 387/XL 387 The Holocaust Through Film",
    "CAS WS 241 Sociology of Gender (also offered as CAS SO 241)"."""
    if re.search(r'\balso offered as\b|\bcross-?listed\b', line, re.I):
        return True
    # Only the codes part (titles may contain "and"/"or").
    last = None
    for last in re.finditer(r'\b(?:(?:%s)\s+)?[A-Z]{2}\s?\d{3}[A-Z]?\b' % SCHOOL_CODES, line):
        pass
    head = line[:last.end()] if last else line
    return '/' in head and not re.search(r'\b(?:or|and)\b|,|;', head)


def guess_prefixes(url: str, school: str) -> list[str] | None:
    return None


def iter_nodes(node: Node, tag: str):
    for c in node.children:
        if isinstance(c, Node):
            if c.tag == tag:
                yield c
            else:
                yield from iter_nodes(c, tag)


def dedupe(xs):
    seen, out = set(), []
    for x in xs:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def program_links(school: str) -> list[tuple[str, str]]:
    body = fetch(f'{BASE}/{school}/programs/')
    if not body:
        return []
    links = []
    # Program index pages mix absolute and site-relative links (e.g. /academics/cas/programs/computer-science/ba/);
    # missing the relative ones silently dropped majors like the CS and Psychology BAs.
    for href, label in re.findall(r'<a[^>]+href="((?:https://www\.bu\.edu)?/academics/[^"#]+)[^"]*"[^>]*>(.*?)</a>', body, re.S):
        if href.startswith('/'):
            href = 'https://www.bu.edu' + href
        label = text_of(label)
        if f'/academics/{school}/programs/' not in href and f'/academics/' not in href:
            continue
        if '/programs/' not in href:
            continue
        seg = href.rstrip('/').split('/')[-1].lower()
        by_label = bool(UG_PROGRAM.match(label)) or bool(re.search(r'\bminor\b', label, re.I))
        by_url = bool(re.match(r'^(ba|bs|bfa|bm|bmus|bsba|bas|bsw|bsn)(-|$)', seg)) or 'minor' in seg
        grad_url = bool(re.search(r'(^|-)(ma|ms|mfa|mm|mba|mph|meng|phd|dma|otd|dpt|edd|med|mat|msw|certificate|graduate)(-|$)', seg))
        if not (by_label or by_url) or grad_url or SKIP_TITLE.search(label):
            continue
        links.append((href if href.endswith('/') else href + '/', label))
    return dedupe(links)


def scrape_programs() -> tuple[list[dict], dict[str, int]]:
    programs: dict[str, dict] = {}
    all_credits: dict[str, int] = {}
    for school in PROGRAM_SCHOOLS:
        links = program_links(school)
        print(f'{school}: {len(links)} undergraduate program links', flush=True)
        for url, label in links:
            if url in programs:
                continue
            body = fetch(url)
            if not body:
                continue
            p = program_from_page(url, school, body)
            if not p:
                print(f'  - no requirements parsed: {label}')
                continue
            if SKIP_TITLE.search(p['name']):
                continue  # combined BA/MA etc. (link text didn't say so, the page title does)
            all_credits.update(p.pop('_credits', {}))
            programs[url] = p
    return sorted(programs.values(), key=lambda p: (p['kind'], p['name'])), all_credits

# ---------------------------------------------------------------------------


def main():
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    OUT.mkdir(parents=True, exist_ok=True)
    if what in ('courses', 'all'):
        courses = scrape_courses()
        (OUT / 'courses.json').write_text(json.dumps(courses, separators=(',', ':'), ensure_ascii=False))
        print(f'wrote {len(courses)} courses')
    if what in ('programs', 'all'):
        programs, credits = scrape_programs()
        (OUT / 'programs.json').write_text(json.dumps(programs, separators=(',', ':'), ensure_ascii=False))
        print(f'wrote {len(programs)} programs')
        # Fold unit counts printed on program pages into the course file.
        cpath = OUT / 'courses.json'
        if cpath.exists():
            by_code = {c['code']: c for c in json.loads(cpath.read_text())}
            wanted = {o for p in programs for s in p['sections'] for r in s['reqs'] for o in r.get('options', [])}
            added = backfill_courses(by_code, wanted)
            fix_prereq_schools(by_code)
            print(f'backfill: added {added} courses named by program pages')
            courses = sorted(by_code.values(), key=lambda c: c['code'])
            changed = 0
            for c in courses:
                u = credits.get(c['code'])
                if u is not None and u != c.get('credits', 4):
                    c['credits'] = u
                    changed += 1
            cpath.write_text(json.dumps(courses, separators=(',', ':'), ensure_ascii=False))
            print(f'updated credits for {changed} courses from program pages')


if __name__ == '__main__':
    main()
