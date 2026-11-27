"""Thesis figures drawn as SVG pages (thesis/figures/src/*.html): renders each to a PNG in thesis/figures/.

Usage: uv run --no-project --with playwright==1.64.0 python scripts/render_figures.py [name ...]
With no names, renders every page in thesis/figures/src/. Needs no running app.

Also prints the smallest text size each figure will have when fitted to the manuscript's page (A4, margins 1.5 in
left and 1 in elsewhere: 5.77 x 9.69 in usable), and flags anything under 8 pt. A page with
<meta name="page" content="landscape"> is meant for a sideways page (9.69 x 5.77 in).
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

FIGURES = Path(__file__).resolve().parent.parent / 'thesis' / 'figures'
MIN_PT = 8
pages = [FIGURES / 'src' / f'{n}.html' for n in sys.argv[1:]] or sorted((FIGURES / 'src').glob('*.html'))

# Size of the figure and of its smallest text, both in screen pixels as drawn.
MEASURE = """() => {
  const svg = document.querySelector('svg');
  const box = svg.getBoundingClientRect();
  const sizes = [...svg.querySelectorAll('text')].filter((t) => t.textContent.trim())
    .map((t) => parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a);
  const page = document.querySelector('meta[name=page]')?.content ?? 'portrait';
  return { width: box.width, height: box.height, smallest: Math.min(...sizes), page };
}"""

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(device_scale_factor=2)  # 2x stays sharp when printed at page width
    for src in pages:
        page.goto(src.as_uri())
        svg = page.locator('svg').first
        svg.screenshot(path=FIGURES / f'{src.stem}.png')
        m = page.evaluate(MEASURE)
        width_pt, height_pt = (698, 415) if m['page'] == 'landscape' else (415, 698)
        scale = min(width_pt / m['width'], height_pt / m['height'])  # points per pixel when fitted to the page
        smallest = m['smallest'] * scale
        flag = '' if smallest >= MIN_PT else f'  <-- under {MIN_PT} pt'
        print(f'thesis/figures/{src.stem}.png  ({m["page"]}, smallest text {smallest:.1f} pt){flag}')
    browser.close()
