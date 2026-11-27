"""Checks that long words wrap instead of spilling out of their boxes, on every page, at desktop and phone widths.

Usage: uv run --no-project --with playwright python scripts/check_overflow.py
Builds the app, seeds a throwaway database (scripts/overflow_seed.ts) and serves it on PORT (default 5001), so the
real database and a running dev server are untouched. Exits 1 if any page scrolls sideways or a box overflows.
Overflow inside a box that scrolls on purpose (a wide table on a phone, a code block) doesn't count.
"""
import os, socket, subprocess, sys, tempfile, time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = os.environ.get('PORT', '5001')
BASE = f'http://localhost:{PORT}'
PAGES = {
    ('stu@espa.local', 'check-stu-pw'): ['/student', '/student/proposals/1', '/student/proposals/1/evaluation', '/student/chat', '/student/chat/1'],
    ('fac@espa.local', 'check-fac-pw'): ['/faculty', '/faculty/proposals/1'],
    ('adm@espa.local', 'check-adm-pw'): ['/admin', '/admin/users', '/admin/data', '/admin/proposals', '/admin/proposals/1'],
}
# Elements that stick out of their parent, unless some ancestor clips or scrolls them. A box that clips or scrolls its
# own content (a truncated name, a wide table's box) is doing that on purpose.
FIND = """() => {
  const contained = (el) => { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement)
    if (getComputedStyle(a).overflowX !== 'visible') return true; return false; };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg, .sr-only, [hidden]') || !el.getClientRects().length || contained(el)) continue;
    const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect();
    const spills = getComputedStyle(el).overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0;
    if (r.right > p.right + 1 || spills)
      out.push(`${el.tagName.toLowerCase()}: ${(el.textContent || '').trim().slice(0, 40)}`);
  }
  return { sideways: document.documentElement.scrollWidth - innerWidth, boxes: [...new Set(out)].slice(-3) };
}"""


def check(page, label):
    found = page.evaluate(FIND)
    ok = found['sideways'] <= 0 and not found['boxes']
    print(f"{'ok  ' if ok else 'FAIL'} {label}" + ('' if ok else f": sideways {found['sideways']} px; {found['boxes']}"))
    return ok


subprocess.run(['npm', 'run', '-s', 'build'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
with tempfile.TemporaryDirectory() as tmp:
    db = str(Path(tmp) / 'overflow.db')
    subprocess.run(['node', 'scripts/overflow_seed.ts', db], cwd=ROOT, check=True)
    server = subprocess.Popen(['node', 'backend/index.ts'], cwd=ROOT, env={**os.environ, 'PORT': PORT, 'DB_PATH': db}, stdout=subprocess.DEVNULL)
    try:
        for _ in range(40):
            with socket.socket() as s:
                if s.connect_ex(('localhost', int(PORT))) == 0: break
            time.sleep(0.25)
        passed = True
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for width in (1280, 360):
                for (email, password), paths in PAGES.items():
                    context = browser.new_context(viewport={'width': width, 'height': 900}, reduced_motion='reduce')
                    page = context.new_page()
                    assert page.request.post(f'{BASE}/api/auth/login', data={'email': email, 'password': password}).ok
                    for path in paths:
                        page.goto(BASE + path, wait_until='networkidle')
                        papers = page.locator('summary', has_text='Concept paper')
                        if papers.count(): papers.click()
                        passed &= check(page, f'{width}px {path}')
                    bell = page.locator('button[aria-label*="otification"]')
                    if bell.count():
                        bell.first.click()
                        passed &= check(page, f'{width}px {email.split("@")[0]} notifications')
                    context.close()
            browser.close()
    finally:
        server.terminate()
sys.exit(0 if passed else 1)
