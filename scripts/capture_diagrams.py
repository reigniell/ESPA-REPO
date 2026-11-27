"""Thesis figures: captures of the How it works page's two diagrams (SPEC "How it works page").

Usage: start the app (npm run dev), then: uv run --no-project --with playwright python scripts/capture_diagrams.py [page URL]
Rerun after a refit, since the diagrams take their numbers from calibrate(). Writes PNGs to thesis/figures/.
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent.parent / 'thesis' / 'figures'
OUT.mkdir(exist_ok=True)
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173/how-it-works'

with sync_playwright() as p:
    browser = p.chromium.launch()
    # The charts are drawn narrow, so a narrow window leaves no empty space beside them; 3x is sharp in print.
    # Reduced motion skips the reveal, so nothing is caught half faded in.
    page = browser.new_page(viewport={'width': 520, 'height': 1000}, device_scale_factor=3, reduced_motion='reduce')
    page.goto(URL, wait_until='networkidle')
    page.locator('summary', has_text='The math behind the score').click()
    for name, title in [('diagram_whole_path', 'The whole path'), ('diagram_trained_calibration', 'The trained calibration')]:
        page.locator('figure', has_text=title).screenshot(path=OUT / f'{name}.png')
    browser.close()
