"""Chapter 4 figures from the saved results (SPEC "Alignment with the panel", "Trained calibration" and "Chapter 4 trials").

Usage: python scripts/ch4_figures.py [--model qwen3.5-9b]   (pandas, matplotlib, seaborn, openpyxl)
Reads datasets/rated_papers_2025.xlsx, the 2026 CSVs in datasets/final/ and datasets/results/*.json; writes PNGs to datasets/results/figures/.
Trial and coding figures are drawn only once their files exist. Numbers are printed too, to check against
`npm run evaluate` and `npm run trials`.
"""
import argparse, json, re
from pathlib import Path

import matplotlib
import matplotlib.pyplot as plt
import pandas as pd
import seaborn as sns

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / 'datasets' / 'results'
OUT = RESULTS / 'figures'
SECTIONS = ['title', 'topic', 'technical_description', 'problem', 'objectives', 'related_work',
            'proposed_solution', 'beneficiaries', 'significance', 'references']

# Reference palette (dataviz skill), light mode: categorical slots in fixed order, a blue ramp, ink.
BLUE, ORANGE, AQUA, YELLOW = '#2a78d6', '#eb6834', '#1baf7a', '#eda100'
INK, INK2, GRID, SURFACE = '#0b0b0b', '#52514e', '#e4e3df', '#fcfcfb'
RAMP = sns.blend_palette(['#f0f6fe', '#86b6ef', '#2a78d6', '#104281'], as_cmap=True)
plt.rcParams.update({'figure.facecolor': SURFACE, 'axes.facecolor': SURFACE, 'axes.edgecolor': INK2,
                     'axes.labelcolor': INK, 'text.color': INK, 'xtick.color': INK2, 'ytick.color': INK2,
                     'axes.spines.top': False, 'axes.spines.right': False, 'font.size': 10,
                     'axes.titleweight': 'bold', 'axes.titlesize': 11, 'savefig.dpi': 200})

APPROVED, REVISIONS, DISAPPROVED = 'Approved', 'Approved with Revisions', 'Disapproved'
band = lambda s: APPROVED if s >= 86 else REVISIONS if s >= 75 else DISAPPROVED
full_text = lambda pid: re.fullmatch(r'\d{4}-[A-Z]+-\d+', pid) is not None


def save(fig, name):
    OUT.mkdir(parents=True, exist_ok=True)
    fig.savefig(OUT / f'{name}.png', bbox_inches='tight')
    print(f'  saved datasets/results/figures/{name}.png')
    plt.show() if matplotlib.get_backend().lower().endswith('inline') else plt.close(fig)


# ---- The 2025 rated papers and the saved V0–V3 / Qwen 3.5 results ----
sheets = pd.read_excel(ROOT / 'datasets' / 'rated_papers_2025.xlsx', sheet_name=['concept_papers', 'panel_ratings'], dtype=str)
papers = sheets['concept_papers'].fillna('')
ratings = sheets['panel_ratings'].fillna('')
scores = ratings[ratings.final_score != ''].assign(final_score=lambda d: d.final_score.astype(float)).groupby('paper_id').final_score.mean()
disapproved = set(ratings[(ratings.final_score == '') & (ratings.verdict == DISAPPROVED)].paper_id) - set(scores.index)
length = {r.paper_id: sum(len(r[k]) for k in SECTIONS) for _, r in papers.iterrows()}
panel_verdict = lambda pid: band(scores[pid]) if pid in scores else DISAPPROVED


def load(file):
    data = json.loads((RESULTS / file).read_text())
    return {pid: r['score'] for pid, r in data.items() if 'score' in r}


def fit_line(xs, ys):
    """Least squares, as metrics.ts fitLine: flat at the mean when every x is the same."""
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    sxx = sum((x - mx) ** 2 for x in xs)
    a = 0 if sxx == 0 else sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    return a, my - a * mx


def calibrate(espa):
    """Leave-one-out line, as evaluate.ts: scored papers by the line fitted on the others, the rest by all."""
    clamp = lambda v: min(100, max(0, v))
    scored = [p for p in espa if p in scores]
    a, b = fit_line([espa[p] for p in scored], [scores[p] for p in scored])
    out = {}
    for p, e in espa.items():
        if p in scores:
            rest = [q for q in scored if q != p]
            a1, b1 = fit_line([espa[q] for q in rest], [scores[q] for q in rest])
            out[p] = clamp(a1 * e + b1)
        else:
            out[p] = clamp(a * e + b)
    return out


def auc(values, ids):
    pos = [values[p] for p in ids if panel_verdict(p) != DISAPPROVED]
    neg = [values[p] for p in ids if panel_verdict(p) == DISAPPROVED]
    return sum(1 if x > y else 0.5 if x == y else 0 for x in pos for y in neg) / (len(pos) * len(neg))


def metrics(espa):
    ids = [p for p in espa if p in scores or p in disapproved]
    scored = [p for p in ids if p in scores]
    agree = [band(espa[p]) == band(scores[p]) for p in scored] + [espa[p] < 75 for p in ids if p not in scores]
    return {'papers': len(ids), 'mae': sum(abs(espa[p] - scores[p]) for p in scored) / len(scored),
            'agreement': 100 * sum(agree) / len(agree), 'auc_full': auc(espa, [p for p in ids if full_text(p)])}


v0, v2 = load('rated_papers_2025.v0.qwen2.5-7b.json'), load('rated_papers_2025.v2.qwen2.5-7b.json')
locked = load('rated_papers_2025.v0.qwen3.5-9b.json')
versions = {'V0': v0, 'V1': load('rated_papers_2025.v1.qwen2.5-7b.json'), 'V2': v2,
            'V0 + cal.': calibrate(v0), 'V3': calibrate(v2), 'Qwen 3.5\nlocked': locked}
table = pd.DataFrame({name: metrics(espa) for name, espa in versions.items()}).T
everyone = [p for p in length if p in scores or p in disapproved]
mean_score = scores.mean()
baselines = {'mae': (scores - mean_score).abs().mean(),
             'agreement': 100 * sum(panel_verdict(p) == band(mean_score) for p in everyone) / len(everyone),
             'auc_full': auc(length, [p for p in everyone if full_text(p)])}
print('\nMetrics by version (MAE on scored papers; verdict agreement %; ranking AUC on full-text papers)')
print(table.round(2).to_string())
print(f"Baselines: mean score {mean_score:.1f} → MAE {baselines['mae']:.2f}, verdict agreement {baselines['agreement']:.0f}%; "
      f"paper length AUC {baselines['auc_full']:.2f}")

# Figure 1: panel score against ESPA's, per paper, grouped by the panel's verdict.
fig, ax = plt.subplots(figsize=(7, 4))
order = sorted(locked, key=lambda p: (-scores.get(p, 0), p))
for i, p in enumerate(order):
    if p in scores:
        ax.plot([i, i], [locked[p], scores[p]], color=GRID, lw=2, zorder=1)
        ax.scatter(i, scores[p], s=60, facecolor=SURFACE, edgecolor=INK, lw=1.5, zorder=3, label='Panel average' if i == 0 else None)
    ax.scatter(i, locked[p], s=60, color=BLUE, edgecolor=SURFACE, lw=2, zorder=4, label='ESPA (Qwen 3.5, locked prompt)' if i == 0 else None)
for y, name in [(86, 'Approved ≥ 86'), (75, 'Approved with Revisions ≥ 75')]:
    ax.axhline(y, color=INK2, lw=1, ls='--', zorder=0)
    ax.text(len(order) - 0.5, y + 1, name, ha='right', va='bottom', color=INK2, fontsize=8)
split = sum(p in scores for p in order) - 0.5
ax.axvline(split, color=GRID, lw=1)
ax.text(split / 2, 30, 'Panel scored (approved)', ha='center', color=INK2, fontsize=8)
ax.text((split + len(order)) / 2, 30, 'Panel: Disapproved (no score recorded)', ha='center', color=INK2, fontsize=8)
ax.set_xticks(range(len(order)), order, rotation=90, fontsize=7)
ax.set_ylim(25, 102)
ax.set_ylabel('Score (0–100)')
ax.set_title('Panel and ESPA scores per concept paper', pad=24)
ax.legend(loc='lower center', bbox_to_anchor=(0.5, 1.0), ncol=2, frameon=False, fontsize=8)
ax.grid(axis='y', color=GRID, lw=0.5)
save(fig, 'fig1_panel_vs_espa')

# Figure 2: the three headline metrics by version, each against its baseline.
fig, axes = plt.subplots(1, 3, figsize=(10, 3.4))
panels = [('mae', 'Mean absolute error (points)\nlower is better', baselines['mae'], 'always predict the panel mean'),
          ('agreement', 'Verdict agreement (%)\nhigher is better', baselines['agreement'], 'always predict the panel mean'),
          ('auc_full', 'Ranking AUC, full-text papers\nhigher is better', baselines['auc_full'], 'paper length alone')]
for ax, (col, title, base, base_name) in zip(axes, panels):
    bars = ax.bar(table.index, table[col], color=BLUE, width=0.6, edgecolor=SURFACE, lw=2)
    ax.bar_label(bars, fmt='%.2f' if col == 'auc_full' else '%.1f', fontsize=8, color=INK, padding=2, bbox={'facecolor': SURFACE, 'edgecolor': 'none', 'pad': 1})
    ax.axhline(base, color=INK, lw=1.2, ls='--')
    ax.set_xlabel(f'dashed: {base_name} ({base:.2f})' if col == 'auc_full' else f'dashed: {base_name} ({base:.1f})', fontsize=8, color=INK2)
    ax.set_title(title, fontsize=9.5)
    ax.tick_params(axis='x', labelsize=7.5)
    ax.grid(axis='y', color=GRID, lw=0.5)
    ax.set_axisbelow(True)
axes[1].set_ylim(0, 100)
axes[2].set_ylim(0, 1.05)
fig.suptitle('ESPA against the panel, by version', fontweight='bold')
fig.tight_layout()
save(fig, 'fig2_metrics_by_version')

# Figure 3: confusion matrices.
labels = [APPROVED, REVISIONS, DISAPPROVED]
short = ['Approved', 'Appr. w/ Rev.', 'Disapproved']
fig, axes = plt.subplots(1, 2, figsize=(9, 3.6))
for ax, (title, espa) in zip(axes, [('V0, Qwen 2.5 7B (all papers)', v0), ('Locked prompt, Qwen 3.5 9B (full-text papers)', {p: s for p, s in locked.items() if full_text(p)})]):
    ids = [p for p in espa if p in scores or p in disapproved]
    m = pd.DataFrame(0, index=labels, columns=labels)
    for p in ids:
        m.loc[panel_verdict(p), band(espa[p])] += 1
    sns.heatmap(m, annot=True, fmt='d', cmap=RAMP, cbar=False, linewidths=2, linecolor=SURFACE, ax=ax,
                xticklabels=short, yticklabels=short, annot_kws={'fontsize': 11})
    ax.set_xlabel('ESPA verdict')
    ax.set_ylabel('Panel verdict')
    ax.set_title(f'{title}, n = {len(ids)}', fontsize=9.5)
    ax.tick_params(axis='both', labelsize=8, length=0)
    ax.tick_params(axis='y', rotation=0)
    print(f'\nConfusion matrix: {title}\n{m.to_string()}')
fig.tight_layout()
save(fig, 'fig3_confusion_matrices')

# ---- Trained calibration (npm run calibrate; SPEC "Trained calibration" and "Calibrated score") ----
cal_file = RESULTS / 'calibration.tobit.json'
if not cal_file.exists():
    print(f'\n{cal_file.name} not found: run npm run calibrate first; calibration figures skipped.')
else:
    from statistics import NormalDist
    cal = json.loads(cal_file.read_text())
    A, B, SIGMA, PASS = cal['a'], cal['b'], cal['sigma'], 75
    MUTED = '#a8a6a0'
    loo = cal['leaveOneOut']
    ids = list(loo)
    passes = [loo[p]['panel'] is not None and loo[p]['panel'] >= PASS for p in ids]
    raw = [loo[p]['raw'] for p in ids]
    scored_ids = [p for p in ids if loo[p]['panel'] is not None]
    papers26 = pd.read_csv(ROOT / 'datasets' / 'final' / 'rated_papers_2026_concept_papers.csv', dtype=str).fillna('')
    cal_length = {**length, **{r.paper_id: sum(len(r[k]) for k in SECTIONS) for _, r in papers26.iterrows()}}

    def cutoff_baseline(xs, oks):
        """Right answers when each paper is judged by the best cutoff on the others, as metrics.ts cutoffBaseline."""
        right = 0
        for i, x in enumerate(xs):
            others = [(v, ok) for j, (v, ok) in enumerate(zip(xs, oks)) if j != i]
            vals = sorted({v for v, _ in others})
            cutoffs = [float('-inf'), *[(u + v) / 2 for u, v in zip(vals, vals[1:])], float('inf')]
            correct = lambda c: sum((v >= c) == ok for v, ok in others)
            best = cutoffs[0]
            for c in cutoffs[1:]:
                best = c if correct(c) > correct(best) else best
            right += (x >= best) == oks[i]
        return right

    def wilson(k, n, z=1.96):
        p, d = k / n, 1 + z * z / n
        centre, half = (p + z * z / (2 * n)) / d, z * (p * (1 - p) / n + z * z / (4 * n * n)) ** 0.5 / d
        return centre - half, centre + half

    n_pass = sum(passes)
    rivals = {
        f'Always "{"fail" if n_pass <= len(ids) - n_pass else "pass"}"\n(majority answer)': max(n_pass, len(ids) - n_pass),
        'Paper length\n(best cutoff)': cutoff_baseline([cal_length[p] for p in ids], passes),
        "Qwen's raw score\nat 75": sum((r >= PASS) == ok for r, ok in zip(raw, passes)),
        "Qwen's raw score\n(best cutoff)": cutoff_baseline(raw, passes),
        'Calibrated score\nat 75': sum((loo[p]['calibrated'] >= PASS) == ok for p, ok in zip(ids, passes)),
    }
    mae = lambda f: sum(abs(f(p) - loo[p]['panel']) for p in scored_ids) / len(scored_ids)
    others_mean = lambda p: sum(loo[q]['panel'] for q in scored_ids if q != p) / (len(scored_ids) - 1)
    gaps = {"Qwen's raw score": mae(lambda p: loo[p]['raw']), 'Calibrated score': mae(lambda p: loo[p]['calibrated'])}
    gap_baseline = mae(others_mean)
    lo, hi = wilson(rivals['Calibrated score\nat 75'], len(ids))
    print(f"\nTrained calibration: panel ≈ {A:.2f} × Qwen {'−' if B < 0 else '+'} {abs(B):.1f} (sd {SIGMA:.1f}); {len(ids)} papers, {len(scored_ids)} scored")
    print('Pass/fail right, leave-one-out: ' + '; '.join(f"{k.replace(chr(10), ' ')} {v}" for k, v in rivals.items()) + f' (calibrated 95% CI {lo:.0%} to {hi:.0%})')
    print(f"Score gap (MAE) on the scored papers: " + '; '.join(f'{k} {v:.2f}' for k, v in gaps.items()) + f'; average of the other panel scores {gap_baseline:.2f}')

    # Figure 10: the training data and the fitted line. Disapproved papers are only known to be below 75.
    fig, ax = plt.subplots(figsize=(7, 4.4))
    xs = list(range(38, 83))
    line = [A * x + B for x in xs]
    ax.fill_between(xs, [y - SIGMA for y in line], [y + SIGMA for y in line], color=BLUE, alpha=0.12, lw=0, label=f'± 1 sd of the panel around the line (σ = {SIGMA:.1f})')
    ax.plot(xs, line, color=BLUE, lw=2, label=f"Fitted line: panel ≈ {A:.2f} × Qwen {'−' if B < 0 else '+'} {abs(B):.1f}")
    for year, color in [('2025', ORANGE), ('2026', AQUA)]:
        pts = [p for p in scored_ids if p.startswith(year)]
        ax.scatter([loo[p]['raw'] for p in pts], [loo[p]['panel'] for p in pts], s=60, color=color, edgecolor=SURFACE, lw=2, zorder=4, label=f'{year} paper: panel average')
    stacked = {}
    for i, p in enumerate(p for p in ids if loo[p]['panel'] is None):
        k = stacked.setdefault(loo[p]['raw'], 0)  # stacked down where Qwen gave the same score
        stacked[loo[p]['raw']] += 1
        ax.scatter(loo[p]['raw'], 71 - 4 * k, marker='v', s=55, facecolor=SURFACE, edgecolor=INK2, lw=1.5, zorder=4,
                   label='Disapproved: no score, only "below 75"' if i == 0 else None)
    ax.axhline(PASS, color=INK2, lw=1, ls='--', zorder=0)
    ax.text(38.5, PASS + 1, 'Pass mark 75', color=INK2, fontsize=8, va='bottom')
    ax.set_xlim(38, 82)
    ax.set_ylim(30, 102)
    ax.set_xlabel("Qwen's raw score (locked prompt)")
    ax.set_ylabel('Panel score')
    ax.set_title(f'Trained calibration: the line fitted on {len(ids)} rated papers', pad=10)
    ax.legend(loc='lower right', frameon=False, fontsize=7.5)
    ax.grid(color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    save(fig, 'fig10_calibration_line')

    # Figure 11: pass/fail right out of 23, leave-one-out, against the baselines.
    fig, ax = plt.subplots(figsize=(7, 3.4))
    names, counts = list(rivals), list(rivals.values())
    bars = ax.barh(names, counts, color=[MUTED] * (len(names) - 1) + [BLUE], height=0.6, edgecolor=SURFACE, lw=2)
    ax.errorbar(counts[-1], len(names) - 1, xerr=[[counts[-1] - lo * len(ids)], [hi * len(ids) - counts[-1]]], color=INK, lw=1.2, capsize=4)
    for i, c in enumerate(counts):  # the calibrated bar's label goes past its error bar
        ax.text((hi * len(ids) if i == len(counts) - 1 else c) + 0.4, i, f'{c} of {len(ids)} ({c / len(ids):.0%})', va='center', fontsize=8)
    ax.invert_yaxis()
    ax.set_xlim(0, len(ids) + 3)
    ax.tick_params(axis='y', labelsize=8)
    ax.set_xlabel(f'Papers with pass/fail right, leave-one-out (error bar: 95% CI, {lo:.0%} to {hi:.0%})', fontsize=8)
    ax.set_title('Pass/fail: calibrated score against the baselines (exploratory)')
    ax.grid(axis='x', color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    save(fig, 'fig11_calibration_pass_fail')

    # Figure 12: score gap on the scored papers; the pre-registered rule needed the calibrated score under the dashed line.
    fig, ax = plt.subplots(figsize=(5, 3.4))
    bars = ax.bar(list(gaps), list(gaps.values()), color=[MUTED, BLUE], width=0.55, edgecolor=SURFACE, lw=2)
    ax.bar_label(bars, fmt='%.2f', fontsize=8, padding=2)
    ax.axhline(gap_baseline, color=INK, lw=1.2, ls='--')
    ax.set_xlabel(f'dashed: average of the other panel scores ({gap_baseline:.2f});\nthe pre-registered rule needed the calibrated score below it', fontsize=8, color=INK2)
    ax.set_ylabel('Mean absolute error (points)')
    ax.set_title(f'Score gap on the {len(scored_ids)} scored papers\n(lower is better; rule failed)', fontsize=10)
    ax.grid(axis='y', color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    save(fig, 'fig12_calibration_score_gap')

    # Figure 13: pass/fail confusion matrix, leave-one-out.
    m = pd.DataFrame(0, index=['Pass', 'Fail'], columns=['Pass', 'Fail'])
    for p, ok in zip(ids, passes):
        m.loc['Pass' if ok else 'Fail', 'Pass' if loo[p]['calibrated'] >= PASS else 'Fail'] += 1
    fig, ax = plt.subplots(figsize=(4, 3.4))
    sns.heatmap(m, annot=True, fmt='d', cmap=RAMP, cbar=False, linewidths=2, linecolor=SURFACE, ax=ax, annot_kws={'fontsize': 12})
    ax.set_xlabel('Calibrated score (leave-one-out)')
    ax.set_ylabel('Panel')
    ax.set_title(f'Pass/fail at 75, n = {len(ids)}', fontsize=10)
    ax.tick_params(axis='both', length=0)
    ax.tick_params(axis='y', rotation=0)
    print(f'\nCalibration pass/fail confusion matrix (rows: panel)\n{m.to_string()}')
    save(fig, 'fig13_calibration_confusion')

    # Figure 14: the chance of passing behind the app's outlook label, with where the 23 papers' raw scores fall.
    chance = lambda r: 100 * (1 - NormalDist().cdf((PASS - (A * r + B)) / SIGMA))
    edge = lambda c: (PASS - SIGMA * NormalDist().inv_cdf(1 - c) - B) / A  # raw score at which the chance is c
    low, high = edge(0.35), edge(0.65)
    fig, ax = plt.subplots(figsize=(7, 3.6))
    xs = [x / 4 for x in range(140, 361)]
    for (x0, x1), name, shade in [((35, low), 'Unlikely to pass', '#f3f2ee'), ((low, high), 'Uncertain to pass', SURFACE), ((high, 90), 'Likely to pass', '#f3f2ee')]:
        ax.axvspan(x0, x1, color=shade, lw=0, zorder=0)
        ax.text((x0 + x1) / 2, 103, name, ha='center', va='bottom', fontsize=8, color=INK2)
    ax.plot(xs, [chance(x) for x in xs], color=BLUE, lw=2, zorder=3)
    for c in (35, 65):
        ax.axhline(c, color=INK2, lw=1, ls='--', zorder=1)
        ax.text(89.5, c + 1, f'{c}%', ha='right', va='bottom', fontsize=7.5, color=INK2)
    for r in sorted(set(raw)):
        ax.scatter(r, chance(r), s=60, color=BLUE, edgecolor=SURFACE, lw=2, zorder=4)
        n = raw.count(r)
        ax.annotate(f"Qwen {r}: {chance(r):.0f}%\n({n} paper{'s' if n > 1 else ''})", (r, chance(r)), textcoords='offset points',
                    xytext=(8, 6 if chance(r) < 10 else -14), fontsize=7.5)
    ax.set_xlim(35, 90)
    ax.set_ylim(0, 110)
    ax.set_yticks(range(0, 101, 20))
    ax.set_xlabel(f"Qwen's raw score (outlook edges at {low:.1f} and {high:.1f})")
    ax.set_ylabel('Chance the panel passes it (%)')
    ax.set_title("From Qwen's score to the app's outlook label", pad=18)
    ax.grid(axis='y', color=GRID, lw=0.5)
    print(f'Outlook edges on the raw score: Unlikely below {low:.2f}, Uncertain {low:.2f} to {high:.2f}, Likely from {high:.2f}')
    save(fig, 'fig14_calibration_pass_chance')

    # ---- Calibrated score evaluated like the raw score (SPEC "Calibrated score evaluated like the raw score") ----
    # The deployed version's papers and measures of Figures 1–3, with Qwen's raw score through the trained calibration:
    # papers the line was fitted on get their leave-one-out score, the others (never fitted on) the app's line.
    tobit = {p: loo[p]['calibrated'] if p in loo else min(100, max(0, int(A * r + B + 0.5))) for p, r in locked.items()}
    pair = {"Qwen's raw score": locked, 'Calibrated score': tobit}
    pair_ids = [p for p in locked if p in scores or p in disapproved]
    passed = lambda p: panel_verdict(p) != DISAPPROVED
    pair_table = pd.DataFrame({k: {**metrics(v), 'pass_fail': 100 * sum((v[p] >= PASS) == passed(p) for p in pair_ids) / len(pair_ids)}
                               for k, v in pair.items()}).T
    length_right = cutoff_baseline([length[p] for p in pair_ids], [passed(p) for p in pair_ids])
    print(f'\nRaw against calibrated, the deployed version\'s {len(pair_ids)} papers (as Figures 1–3; '
          f'{sum(p in loo for p in pair_ids)} leave-one-out, the rest by the app\'s line)')
    print(pair_table.round(2).to_string())
    print(f'Pass/fail baseline: paper length {length_right} of {len(pair_ids)}')

    # Figure 15: panel, raw and calibrated score per paper.
    fig, ax = plt.subplots(figsize=(7, 4))
    order = sorted(pair_ids, key=lambda p: (-scores.get(p, 0), p))
    for i, p in enumerate(order):
        ax.plot([i, i], [locked[p], tobit[p]], color=GRID, lw=2, zorder=1)
        if p in scores:
            ax.scatter(i, scores[p], s=60, facecolor=SURFACE, edgecolor=INK, lw=1.5, zorder=3, label='Panel average' if i == 0 else None)
        ax.scatter(i, locked[p], s=60, color=BLUE, edgecolor=SURFACE, lw=2, zorder=4, label="Qwen's raw score" if i == 0 else None)
        ax.scatter(i, tobit[p], s=60, color=ORANGE, edgecolor=SURFACE, lw=2, zorder=5, label='Calibrated score' if i == 0 else None)
    for y, name in [(86, 'Approved ≥ 86'), (75, 'Appr. w/ Rev. ≥ 75')]:
        ax.axhline(y, color=INK2, lw=1, ls='--', zorder=0)
        # Labelled over the Disapproved papers whose calibrated score stays low, clear of the dots near the lines.
        ax.text(len(order) - 4, y + 1, name, ha='center', va='bottom', color=INK2, fontsize=8, bbox={'facecolor': SURFACE, 'edgecolor': 'none', 'pad': 1})
    split = sum(p in scores for p in order) - 0.5
    ax.axvline(split, color=GRID, lw=1)
    ax.text(split / 2, 30, 'Panel scored (approved)', ha='center', color=INK2, fontsize=8)
    ax.text((split + len(order)) / 2, 30, 'Panel: Disapproved (no score recorded)', ha='center', color=INK2, fontsize=8)
    ax.set_xticks(range(len(order)), order, rotation=90, fontsize=7)
    ax.set_ylim(25, 102)
    ax.set_ylabel('Score (0–100)')
    ax.set_title("Panel, raw and calibrated scores per concept paper", pad=24)
    ax.legend(loc='lower center', bbox_to_anchor=(0.5, 1.0), ncol=3, frameon=False, fontsize=8)
    ax.grid(axis='y', color=GRID, lw=0.5)
    save(fig, 'fig15_raw_vs_calibrated_scores')

    # Figure 16: the measures of Figure 2, plus pass/fail, raw against calibrated, each against its baseline.
    fig, axes = plt.subplots(1, 4, figsize=(11, 3.4))
    panels = [('mae', 'Mean absolute error (points)\nlower is better', baselines['mae'], 'always predict the panel mean', '%.1f'),
              ('agreement', 'Verdict agreement (%)\nhigher is better', baselines['agreement'], 'always predict the panel mean', '%.0f'),
              ('auc_full', 'Ranking AUC, full-text papers\nhigher is better', baselines['auc_full'], 'paper length alone', '%.2f'),
              ('pass_fail', 'Pass/fail right at 75 (%)\nhigher is better', 100 * length_right / len(pair_ids), 'paper length (best cutoff)', '%.0f')]
    for ax, (col, title, base, base_name, f) in zip(axes, panels):
        bars = ax.bar(['Raw', 'Calibrated'], pair_table[col], color=[BLUE, ORANGE], width=0.55, edgecolor=SURFACE, lw=2)
        ax.bar_label(bars, fmt=f, fontsize=8, color=INK, padding=2, bbox={'facecolor': SURFACE, 'edgecolor': 'none', 'pad': 1})
        ax.axhline(base, color=INK, lw=1.2, ls='--')
        ax.set_xlabel(f'dashed: {base_name} ({f % base})', fontsize=8, color=INK2)
        ax.set_title(title, fontsize=9.5)
        ax.grid(axis='y', color=GRID, lw=0.5)
        ax.set_axisbelow(True)
    axes[1].set_ylim(0, 100)
    axes[2].set_ylim(0, 1.05)
    axes[3].set_ylim(0, 100)
    fig.suptitle(f"Qwen's raw score against the calibrated score ({len(pair_ids)} papers)", fontweight='bold')
    fig.tight_layout()
    save(fig, 'fig16_raw_vs_calibrated_metrics')

    # Figure 17: three-band confusion matrices on the full-text papers, as Figure 3.
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.6))
    for ax, (title, espa) in zip(axes, pair.items()):
        full = [p for p in pair_ids if full_text(p)]
        m = pd.DataFrame(0, index=labels, columns=labels)
        for p in full:
            m.loc[panel_verdict(p), band(espa[p])] += 1
        sns.heatmap(m, annot=True, fmt='d', cmap=RAMP, cbar=False, linewidths=2, linecolor=SURFACE, ax=ax,
                    xticklabels=short, yticklabels=short, annot_kws={'fontsize': 11})
        ax.set_xlabel(f'{title} verdict')
        ax.set_ylabel('Panel verdict')
        ax.set_title(f'{title} (full-text papers), n = {len(full)}', fontsize=9.5)
        ax.tick_params(axis='both', labelsize=8, length=0)
        ax.tick_params(axis='y', rotation=0)
        print(f'\nConfusion matrix: {title}, full-text papers\n{m.to_string()}')
    fig.tight_layout()
    save(fig, 'fig17_raw_vs_calibrated_confusion')

# ---- Chapter 4 trials (npm run trials) ----
parser = argparse.ArgumentParser()
parser.add_argument('--model', default='qwen3.5-9b')
args, _ = parser.parse_known_args()

# Figure 9: duplicate test, per case: the title check's match with the expected thesis and the idea check's severity.
dup_file = RESULTS / f'duplicate-test.{args.model}.json'
if not dup_file.exists():
    print(f'\n{dup_file.name} not found: run npm run duplicate-test first; figure 9 skipped.')
else:
    own_theses = {'2025-CS-01': '2026-CS4B-05', '2025-CS-03': '2026-CS4B-07', '2025-49': '2026-IT4E-EW05'}  # as duplicate-test.ts
    rows = []
    for cid, r in json.loads(dup_file.read_text()).items():
        kind, pid = cid.split('|')
        code = own_theses[pid] if kind == 'own_thesis' else pid
        title = next((t['similarityPercent'] for t in r['similarTitles'] if t['code'] == code), 0)
        sev = next((w['severity'] for w in r['warnings'] if w['kind'] == 'research-overlap' and w['code'] == code),
                   'unavailable' if any(w['kind'] == 'research-check-unavailable' for w in r['warnings']) else 'none')
        passed = title >= 40 and sev == 'high' if kind == 'exact' else title >= 40 or sev in ('medium', 'high')
        label = f'Copy of {pid}' if kind == 'exact' else f'{pid} → {code}'
        rows.append((label, kind, title, sev, passed))
    dup = pd.DataFrame(rows, columns=['case', 'type', 'title', 'severity', 'passed'])
    fig, ax = plt.subplots(figsize=(6.5, 0.32 * len(dup) + 1.2))
    bars = ax.barh(dup.case, dup.title, color=[BLUE if p else ORANGE for p in dup.passed], height=0.6, edgecolor=SURFACE, lw=2)
    ax.bar_label(bars, labels=[f"{t}% · idea check: {s} · {'pass' if p else 'fail'}" for t, s, p in zip(dup.title, dup.severity, dup.passed)], padding=3, fontsize=7.5)
    ax.axvline(40, color=INK2, lw=1, ls='--')
    if (dup.type == 'own_thesis').any():
        ax.axhline((dup.type == 'exact').sum() - 0.5, color=GRID, lw=1)
    ax.invert_yaxis()
    ax.set_xlim(0, 160)
    ax.set_xticks(range(0, 101, 20))
    ax.tick_params(axis='y', labelsize=8)
    ax.set_xlabel('Title match with the expected thesis (%); dashed line: the title check flags at 40%')
    n = dup.groupby('type').passed.agg(['sum', 'size'])
    parts = [f"exact copies {n.loc[t, 'sum']} of {n.loc[t, 'size']}" if t == 'exact' else f"own theses {n.loc[t, 'sum']} of {n.loc[t, 'size']}" for t in n.index]
    ax.set_title(f"Duplicate test: passed {', '.join(parts)}")
    ax.legend(handles=[plt.Rectangle((0, 0), 1, 1, color=BLUE), plt.Rectangle((0, 0), 1, 1, color=ORANGE)], labels=['Passed', 'Failed'],
              frameon=False, fontsize=8, ncol=2, loc='upper center', bbox_to_anchor=(0.3, -0.12))
    ax.grid(axis='x', color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    print(f'\nDuplicate test\n{dup.to_string(index=False)}')
    save(fig, 'fig9_duplicate_test')

trials_file = RESULTS / f'trials.{args.model}.json'
if not trials_file.exists():
    print(f'\n{trials_file.name} not found: run npm run trials first; trial figures skipped.')
    raise SystemExit
runs = {k: v for k, v in json.loads(trials_file.read_text()).items() if 'result' in v}
trial_papers = list(dict.fromkeys(v["paper"] for v in runs.values() if v["repeat"] > 1))
own = {v['paper']: v['program'] for v in runs.values() if v['repeat'] > 1}

# Figure 4: repeatability, the same paper's three own-program runs.
fig, ax = plt.subplots(figsize=(6.5, 3.2))
print('\nRepeatability')
for i, p in enumerate(trial_papers):
    s = [runs[f'{p}|{own[p]}|{r}']['result']['finalScore'] for r in (1, 2, 3) if f'{p}|{own[p]}|{r}' in runs]
    ax.scatter([i + d for d in (-0.15, 0, 0.15)][:len(s)], s, s=60, color=BLUE, edgecolor=SURFACE, lw=2, zorder=3)
    ax.text(i, min(s) - 8, ' / '.join(map(str, s)), ha='center', fontsize=8, color=INK, bbox={'facecolor': SURFACE, 'edgecolor': 'none', 'pad': 1})
    print(f'  {p}: {s}  same: {len(set(s)) == 1}')
for y in (75, 86):
    ax.axhline(y, color=INK2, lw=1, ls='--', zorder=0)
ax.set_xticks(range(len(trial_papers)), trial_papers, fontsize=8)
ax.set_ylim(0, 100)
ax.set_ylabel('Score')
ax.set_title('Repeatability: the same paper evaluated three times')
ax.grid(axis='y', color=GRID, lw=0.5)
save(fig, 'fig4_repeatability')

# Figure 5: score under each program's focus.
programs = ['BSCS', 'BSIT', 'MIT']
grid = pd.DataFrame({prog: [runs.get(f'{p}|{prog}|1', {}).get('result', {}).get('finalScore') for p in trial_papers] for prog in programs}, index=trial_papers)
fig, ax = plt.subplots(figsize=(5, 3.2))
sns.heatmap(grid.astype(float), annot=True, fmt='.0f', cmap=RAMP, vmin=30, vmax=100, cbar=False, linewidths=2, linecolor=SURFACE, ax=ax)
for i, p in enumerate(trial_papers):
    ax.add_patch(plt.Rectangle((programs.index(own[p]), i), 1, 1, fill=False, edgecolor=INK, lw=2))
ax.set_title("Score under each program's focus\n(outlined: the paper's own program)", fontsize=10)
ax.set_xlabel('Program focus in the prompt')
ax.tick_params(axis='both', length=0, labelsize=8)
print(f'\nScore by program\n{grid.to_string()}')
save(fig, 'fig5_score_by_program')

# Figure 6: share of quotes found in the paper, per paper.
rows = []
for p in dict.fromkeys(v['paper'] for v in runs.values()):
    findings = [f for v in runs.values() if v['paper'] == p for f in v['result']['strengths'] + v['result']['weaknesses'] if f['evidence'].strip()]
    rows.append((p, sum(f['evidenceFound'] for f in findings), len(findings)))
quotes = pd.DataFrame(rows, columns=['paper', 'found', 'total']).assign(share=lambda d: 100 * d.found / d.total)
fig, ax = plt.subplots(figsize=(6.5, 3.4))
bars = ax.barh(quotes.paper, quotes.share, color=BLUE, height=0.6, edgecolor=SURFACE, lw=2)
ax.bar_label(bars, labels=[f'{f} of {t}' for f, t in zip(quotes.found, quotes.total)], padding=3, fontsize=8)
ax.invert_yaxis()
ax.set_xlim(0, 115)
ax.set_xlabel('Quotes found in the paper (%)')
ax.set_title(f'Quotes ESPA gave that really appear in the paper: {quotes.found.sum()} of {quotes.total.sum()} overall')
ax.grid(axis='x', color=GRID, lw=0.5)
ax.set_axisbelow(True)
print(f'\nQuotes found\n{quotes.to_string(index=False)}')
save(fig, 'fig6_quotes_found')


def coded(sheet, key):
    """A human-filled sheet joined to its hidden key, or None until both exist and every row is filled."""
    if not (RESULTS / sheet).exists() or not (RESULTS / key).exists():
        return None
    df = pd.read_csv(RESULTS / sheet, dtype=str).fillna('')
    answer = df.columns[-1]  # the column the person fills in is the sheet's last
    return df.merge(pd.read_csv(RESULTS / key, dtype=str), on='row') if (df[answer].str.strip() != '').all() else None


# Figure 7 (after blind coding): what program's concerns the weaknesses reflect, by the program in the prompt.
coding = coded('trials.coding.csv', 'trials.coding-key.csv')
if coding is None:
    print('\nBlind coding not finished (trials.coding.csv): figure 7 skipped.')
else:
    coding['prompt_program'] = coding.run.str.split('|').str[1]
    coding['code'] = coding.iloc[:, 2].str.strip().str.upper().replace({'GENERAL': 'General'})
    counts = pd.crosstab(coding.prompt_program, coding.code, normalize='index').reindex(columns=['BSCS', 'BSIT', 'MIT', 'General'], fill_value=0) * 100
    fig, ax = plt.subplots(figsize=(6.5, 3))
    left = pd.Series(0.0, index=counts.index)
    for col, color in zip(counts.columns, [BLUE, ORANGE, AQUA, YELLOW]):
        ax.barh(counts.index, counts[col], left=left, color=color, edgecolor=SURFACE, lw=2, label=col, height=0.6)
        for prog, v in counts[col].items():
            if v >= 8:
                ax.text(left[prog] + v / 2, prog, f'{col} {v:.0f}%', ha='center', va='center', fontsize=7.5, color=INK)
        left += counts[col]
    ax.set_xlim(0, 100)
    ax.set_xlabel('Weaknesses (%)')
    ax.set_ylabel('Program focus in the prompt')
    ax.set_title("Which program's concerns the weaknesses reflect (coded blind)")
    ax.legend(ncol=4, frameon=False, fontsize=8, loc='upper center', bbox_to_anchor=(0.5, -0.25))
    print(f'\nBlind coding (% of weaknesses per prompt program)\n{counts.round(0).to_string()}')
    save(fig, 'fig7_program_coding')

# Figure 8 (after blind matching): panel critiques raised by the paper's own feedback vs another paper's.
matching = coded('feedback_matching.csv', 'feedback_matching-key.csv')
if matching is None:
    print('Blind matching not finished (feedback_matching.csv): figure 8 skipped.')
else:
    matching['paper'] = matching.key.str.split('|').str[0]
    matching['which'] = matching.key.str.split('|').str[2].str.split(':').str[0].map({'own': 'Own paper', 'control': 'Another paper (control)'})
    matching['raised'] = matching.iloc[:, 3].str.strip().str.lower().str.startswith('y')
    raised = matching.pivot_table(index='paper', columns='which', values='raised', aggfunc='sum')
    total = matching[matching.which == 'Own paper'].groupby('paper').size()
    fig, ax = plt.subplots(figsize=(6.5, 3.4))
    x = range(len(raised))
    for offset, col, color in [(-0.2, 'Own paper', BLUE), (0.2, 'Another paper (control)', ORANGE)]:
        bars = ax.bar([i + offset for i in x], raised[col], width=0.38, color=color, edgecolor=SURFACE, lw=2, label=col)
        ax.bar_label(bars, labels=[f'{int(v)}/{total[p]}' for p, v in raised[col].items()], fontsize=7.5, padding=2)
    ax.set_xticks(list(x), raised.index, fontsize=8)
    ax.set_ylabel('Panel critiques raised')
    ax.yaxis.get_major_locator().set_params(integer=True)
    own_sum, ctl_sum = int(raised['Own paper'].sum()), int(raised['Another paper (control)'].sum())
    ax.set_title(f"Panel critiques raised by ESPA's feedback: own {own_sum} vs control {ctl_sum} of {total.sum()}")
    ax.legend(frameon=False, fontsize=8)
    ax.grid(axis='y', color=GRID, lw=0.5)
    ax.set_axisbelow(True)
    print(f'\nCritiques raised\n{raised.to_string()}\nof {total.to_dict()}')
    save(fig, 'fig8_feedback_vs_panel')
