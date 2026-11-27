# Chapter 4 results

The data for the manuscript's Chapter 4, organised by its five research questions (final manuscript `thesis/CS01-ESFCATPSADCP-FINALMANU.docx`, "Specifically, this study seeks to address the following research questions"). Every test here was pre-registered in `SPEC.md` before it ran, and every result is reported, including the ones that went against ESPA; the one result judged by a rule chosen afterwards (the calibration's pass/fail) is marked exploratory. Collected 2026-10-27; trained calibration 2026-10-29.

**Setup for all new tests.** Model Qwen 3.5 9B (`qwen3.5:9b` through Ollama), temperature 0, thinking off; the scoring prompt is fixed at its original wording; nothing was tuned after seeing results. The trial batch and the duplicate test ran on a Google Colab T4 GPU because the development PC's CPU overheated (90 °C+); same model, prompt and code. The papers went only to that Colab machine, never to an AI service. Past research: the 53 theses of the 2026 batch (`datasets/final/past_research_2026.csv`).

**Files.** Raw results: `datasets/results/trials.qwen3.5-9b.json`, `duplicate-test.qwen3.5-9b.json`, the earlier `rated_papers_2025.*.json`, and for the trained calibration `rated_papers_2026.v0.qwen3.5-9b.json`, `calibration.tobit.json` and `calibration.report.txt`. Each Colab download is kept as it came in `trials/`. Figures: `datasets/results/figures/` (redraw with `python scripts/ch4_figures.py`).

## Summary

| Research question | Result | Status |
|---|---|---|
| RQ1 Local LLM architecture | Built as described: React + Node.js (TypeScript) + Qwen 3.5 9B through Ollama, with a trained calibration on the score shown; 157 automated tests pass | Answered |
| RQ2 Program awareness | Scores change with the program, but BSIT scores highest for every paper, including the BSCS one | **Not established** |
| RQ3 Duplicate check | 13 of 13 known duplicates caught (10 exact copies, 3 concept papers that became theses) | **Supported** for copies and real later theses; reworded ideas not tested |
| RQ4 Holistic score and panel agreement | ESPA scores 20–30 points below the panel and rarely gives the panel's verdict except "Disapproved". A calibration trained on 23 rated papers got pass/fail right for 17 of 23 (exploratory) but failed its pre-registered score rule. A fine-tuned Qwen (QLoRA) could not be trained on the free Colab T4 (out of GPU memory) | **Not supported**; pass/fail promising, not validated |
| RQ5 Reliability, efficiency, explainability | Same result on every rerun on one machine (5 of 5), but CPU and GPU can differ (72 vs 78 on one paper); ~45 s per evaluation on a GPU, ~7 min on a desktop CPU, peak 12.8 GB RAM; 59% of quotes found exactly, ~80% counting shortened ones | **Supported** for repeatability on one machine and grounding; laptop not measured |
| Feedback accuracy against the panel's critiques | — | **Not tested** (dropped before any data was collected) |
| User acceptance survey | — | **Not done** |

## RQ1: Local LLM architecture and integration

**Asked:** how a React and Node.js system in TypeScript can use Qwen 3.5 9B through Ollama to evaluate concept papers and give feedback.

**As built:** a React front end and a Node.js (Express) back end with SQLite, calling one local model (Qwen 3.5 9B) through Ollama. The pipeline for one evaluation: quality gate (rejects papers too thin to score) → title check against past research (Jaccard similarity, flags at 40%) → idea check (the 3 closest past theses by word overlap, judged by the model) → scoring (one model call, read and checked, one retry) → verdict from the score (86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved). Since 2026-10-29 the score shown to users is Qwen's score passed through the trained calibration (RQ4), with Qwen's own score kept and one tap away. 157 automated tests pass. The persona chat (objective 8) is built but was not tested for Chapter 4.

## RQ2: Program awareness

**Test:** 5 full 2026 concept papers, each evaluated once under each program focus (BSCS, BSIT, MIT). Figure 5.

| Paper (own program) | BSCS | BSIT | MIT |
|---|---|---|---|
| 2026-IT-02 (BSIT) | 62 | **68** | 62 |
| 2026-IT-01 (BSIT) | 62 | **78** | 72 |
| 2026-CS-01 (BSCS) | **72** | 78 | 72 |
| 2026-IT-03 (BSIT) | 68 | **72** | 68 |
| 2026-IT-04 (BSIT) | 68 | **78** | 68 |

Bold: the paper's own program.

**Reading:** the program focus changes the score for every paper, by up to 16 points. But every paper scored highest under BSIT, including the BSCS paper. With four of the five papers from BSIT, "ESPA favours the paper's own program" can't be told apart from "the BSIT focus is more lenient". The planned blind coding of the weaknesses by program, which would have shown whether the *feedback* changes, was dropped before any coding was done.

**Conclusion:** program awareness was **not established**. Report the table as descriptive.

## RQ3: Duplicate check

**Test:** cases with a known answer, sent through the two duplicate checks only (no scoring). Figure 9.

| Case type | Passed | What passing required |
|---|---|---|
| Exact copy: a past thesis's title and abstract entered as a new paper (10, drawn at random by a fixed rule) | **10 of 10** | Title check 40%+ **and** idea check "high" |
| Own thesis: a 2025 concept paper against the 2026 thesis it became (all 3 known pairs) | **3 of 3** | Title check 40%+ **or** idea check medium/high |

In all 13 cases the expected thesis was the first of the 3 on the shortlist, and the model rated it "high". Title matches: 100% for every copy; 80%, 83% and 100% for the three real pairs. Each check after the first took 3–8 s on the GPU (the first took 126 s).

**Other warnings:** one. For 2025-CS-03, the idea check also rated 2026-CS4B-08 "high" (another thesis automating faculty and IPCR document evaluation with BERT). The developer judged it the same idea, so it counts as a correct related catch, not a false alarm.

**Also from the trial batch:** the 11 trial papers ran through both checks as part of each evaluation. 2025-CS-01 was flagged against its later thesis, and the other 10 got no warning (no false alarms seen; not confirmed by a person that none matches a thesis).

**Limits:** copies are the easiest case, and only 3 real pairs exist. Paraphrased ideas (same idea, new words) were not tested, so the semantic stage's ability to catch rewording is unmeasured. The duplicate prompt's inconsistent wording ("similar approach" vs "medium = same problem, different approach") was left as built and is a limitation.

**Conclusion:** **supported** for exact copies and real later theses.

## RQ4: Holistic scoring and panel agreement

**Data:** the 2025 rated papers (39 concept papers with the panel's verdicts; 6 with numeric panel scores) plus the 2026 papers; results from the earlier pre-registered evaluation. Figures 1–3.

| Version | MAE (points) | Verdict agreement | Ranking AUC (full-text papers) |
|---|---|---|---|
| V0, original prompt, Qwen 2.5 7B | 16.67 | 74% | 0.82 |
| V1, rated examples in the prompt | 15.83 | 72% | 0.76 |
| V2, probability-weighted score | 15.33 | 72% | 0.75 |
| V0 + calibration line | 4.00 | 23% | 0.78 |
| V3 | 5.94 | 13% | 0.62 |
| **Final prompt, Qwen 3.5 9B (as deployed)** | **24.40** | 75% | **0.85** |
| Baselines | 3.50 (always the mean score) | 13% (always the mean score) | 0.80 (paper length) |

**Reading:**
- **Level:** ESPA scores about 20–30 points below the panel (24.4 on average on the 5 scored papers with the deployed model).
- **Verdicts:** the 74–75% agreement looks good but isn't. Most rated papers were Disapproved, and ESPA says Disapproved to nearly everything: it never gave "Approved" (Figure 3). Saying "Disapproved" to every paper would match about as often.
- **New papers:** on the 5 2026 trial papers, 0 of 5 verdicts matched the panel, and the Disapproved paper (2026-IT-04) tied for the highest score.
- **Order:** the deployed version ranks approved papers above disapproved ones slightly better than paper length alone (AUC 0.85 vs 0.80), on 16 papers. That's too small a margin to call the score valid.
- **Score clustering:** across 31 trial runs ESPA gave only 5 distinct scores (62, 68, 72, 78, and one 42). LLMs favour certain numbers; the score is coarse.
- **Pearson r:** 0.81 (Qwen 2.5 V0) and 0.30 (deployed) — but only on the 6 and 5 papers the panel scored numerically, all between 85 and 97.5. Too few to mean anything; report it with that caveat or leave it out.

**Other prompt attempt (2026-10-28):** a prompt asking Qwen to score as the panel would (`docs/intent/panel-persona-scoring.md`) failed its pre-registered rules: no approved paper reached 86, and the Disapproved 2026-IT-04 again tied for the highest score. The final prompt stayed.

### Trained calibration (2026-10-29)

**Why:** a thesis adviser (the System Expert) asked that ESPA include a model trained on the project's data. Fine-tuning Qwen needs hundreds of rated papers and a larger GPU than free Colab's (`docs/decisions/002-no-fine-tuned-models.md`), so the trained model is a calibration step after Qwen: a censored linear regression (Tobit; Tobin 1958; Cameron & Trivedi 2022) from Qwen's raw score to the panel's score, fitted by maximum likelihood. A Disapproved paper has no panel score, but the model still learns from it as "the panel's score was below 75", which fixes the earlier calibration line's flaw (it used only the 6 scored papers, all 85–98). Qwen, its prompt and its feedback are unchanged.

**Test (pre-registered in SPEC, "Trained calibration"):** 23 rated papers, 11 with a panel score and 12 Disapproved: the 16 full-text 2025 papers (Qwen scores already saved) and the 7 papers from 2026 (scored on a Colab T4 with the 184 sample theses as past research, the same past research as the 2025 file). Leave-one-out (Stone 1974; Bates et al. 2024): each paper is calibrated by a line fitted on the other 22. Two rules, both needed: (1) more pass/fail right at 75 than paper length and the majority answer; (2) a smaller score gap on the scored papers than predicting each one by the other scored papers' average. Run with `npm run calibrate`. Figures 10–13.

**Fitted line (all 23 papers):** panel ≈ 1.53 × Qwen − 25.2, spread σ = 10.9 points (slope 95% CI 0.82 to 2.46). Figure 10.

| Measure (leave-one-out) | Calibrated | Baselines | Rule |
|---|---|---|---|
| Pass/fail right at 75, of 23 | **17 (74%; 95% CI 54–87%)** | always "fail" 12, paper length 12, Qwen's raw score at 75: 13, best cutoff on Qwen's raw score: 14 | passed |
| Score gap (MAE) on the 11 scored papers | 8.55 | other scored papers' average **5.59**; Qwen raw 18.78 | **failed** |
| Three-band verdicts, of 23 | 12 | — | reported only |

**Result: FAIL** (rule 2). The pass/fail figure is reported as **exploratory**: after seeing the result, the developer decided only pass/fail matters, and a rule chosen after the result can't count as a pass (Figures 11 and 13).

**Reading:**
- **Pass/fail:** at 75, the calibrated score moves Qwen's pass mark from 75 to about 65.5 on the raw scale, and gets 17 of 23 right against 12–14 for every baseline (Figure 11). Its 6 errors (Figure 13): 4 Disapproved papers passed (raw 68: 2025-CS-06, 13, 23; raw 72: 2026-IT-04) and 2 approved papers failed (raw 62: 2025-CS-05, 2026-CS-05).
- **Score:** the calibrated score is much closer to the panel than Qwen's raw score (8.55 against 18.78 points), but further than a plain average of the other scored papers (Figure 12). The 2025 and 2026 approved papers don't sit on one line: the 2025 ones (panel 90–97.5) got raw 62–78 and the 2026 ones (75–88) raw 62–72, so the line overshoots one year and undershoots the other (Figure 10).
- **Order:** the calibration only moves and stretches Qwen's scores, so it can't change their order. Papers Qwen ties stay tied: the Disapproved 2026-IT-04 got raw 72 like four approved 2026 papers and was calibrated to 87, the highest of the 2026 papers.
- **Small data:** 23 papers, 11 scored. The confidence interval on 17 of 23 runs from 54% to 87%, and its lower end is barely above the majority answer.
- **Different raw scores:** with the 184 sample theses as past research, Qwen's 2026 scores differ from the trial batch (53 theses from 2026) for 2 of 6 papers (2026-IT-02 68 → 72, IT-04 78 → 72).

**Validation still needed:** a pass/fail rule fixed in advance, run once on papers collected after 2026-10-29.

### Calibrated score in the app (2026-10-29)

Adopted by the developer's decision after the result above, not because it passed (SPEC, "Calibrated score").
- **What users see:** the calibrated score and the verdict band it falls in, on the results page, the proposal lists, the paper page and the faculty review page, for new and past evaluations. A note under the score says it is calibrated on past panel results and approximate.
- **Outlook label**, from the calibration's chance that the panel's score is 75 or more: **Likely to pass** (65% or more), **Uncertain to pass** (35% to under 65%), **Unlikely to pass** (under 35%). On Qwen's raw scale the edges fall at 62.7 and 68.3, so Qwen's usual scores map to: 78 → 94, Likely (96%); 72 → 85, Likely (82%); 68 → 79, Uncertain (64%); 62 → 70, Unlikely (31%). Figure 14. The three-level label and its cutoffs were **never tested**; only pass/fail at 75 was.
- **Kept, one tap away:** "Show the AI's raw score and pass chance" reveals Qwen's own score and verdict and the estimated chance of passing. The database keeps Qwen's raw output; the calibration is applied when an evaluation is read.

### Calibrated score evaluated like the raw score (2026-10-30)

The calibrated score users see, reported on the same papers with the same measures and charts as Qwen's raw score. This is a report, not a test (SPEC, "Calibrated score evaluated like the raw score"). Papers the line was fitted on use their leave-one-out score; the 4 old-workbook papers were never fitted on and use the app's line. Run with `npm run evaluate -- <workbook> v0+tobit --report`. Figures 15–17.

| 2025 development set (20 papers, 5 scored) | Raw | Calibrated | Baseline |
|---|---|---|---|
| MAE (95% CI) | 24.40 (20.20–29.20) | **14.20** (7.40–22.10) | 2.40 (always the panel mean) |
| Pearson r / QWK | 0.30 / 0.02 | 0.24 / 0.05 | — |
| Verdict agreement | **75%** (15 of 20) | 65% (13 of 20) | — |
| Pass/fail at 75 | 16 of 20 | 16 of 20 | 16 (paper length) |
| Ranking AUC, 16 full texts | **0.85** | 0.75 | 0.80 (paper length) |

**Confusion matrices, 16 full-text papers (Figure 17):**

| Panel → | Raw: Approved / With Revisions / Disapproved | Calibrated: Approved / With Revisions / Disapproved |
|---|---|---|
| Approved (5) | 0 / 1 / 4 | 1 / 3 / 1 |
| Disapproved (11) | 0 / 0 / 11 | 0 / 3 / 8 |

**2026 papers (7, 6 scored):** MAE 14.09 → 3.84 (panel-mean baseline 3.06); verdict agreement 1 → 3 of 7; pass/fail 1 → 5 of 7 (paper length 6). The Disapproved 2026-IT-04 is passed.

**Reading:**
- The calibration brings the score up to the panel's level: the gap shrinks from 24 to 14 points on the 2025 papers and from 14 to 4 on the 2026 papers. It's still behind always predicting the panel mean.
- Pass/fail is unchanged on the 2025 papers. The calibration rescues 3 approved papers that raw failed, and passes 3 Disapproved papers that raw failed correctly (2025-CS-06, 13, 23). Verdict agreement falls from 75% to 65% because of those 3.
- The AUC drop is an artefact of leave-one-out. Each paper is calibrated by a slightly different line, so papers Qwen tied at 68 come out at 78 or 80. The app uses one line, which keeps Qwen's order, so its AUC is raw's 0.85.

### Fine-tuned Qwen (2026-10-30)

**Why:** to test whether fine-tuning Qwen on the panel's results beats the calibration, the developer pre-registered a three-way comparison (SPEC, "Fine-tuned Qwen comparison"): raw Qwen, raw + the trained calibration, and Qwen after supervised QLoRA fine-tuning (Dettmers et al. 2023; Hu et al. 2022), on the same 23 papers in 5 stratified folds (Kohavi 1995), each paper tested by models that never saw it. The fine-tuned model would enter the app only if its MAE beat both the mean baseline and the calibration, and its pass/fail matched or beat the calibration's. Free hardware only (Colab's T4).

**Result: the fine-tune could not be trained on a free T4, so it can't win and the app is unchanged.** The loss mask and the chat template checks passed, but the first training step ran out of GPU memory for Qwen 3.5 9B and for the smaller 4B, both in 4-bit, after every memory-saving change tried (dropping the unused vision tower, allocator and tiled-MLP settings, computing the loss only on the trained tokens, `sdpa` attention). The cause: on a T4, which has no bf16, the training library runs Qwen 3.5 in float32, and the longest paper is about 9,700 tokens long; one float32 attention matrix at that length is 5.7 GB on 4B. Logs: `trials/2026-10-30-qlora-smoke/`.

**Raw and calibrated on the same 5 folds** (fresh base run on the T4; `datasets/results/qlora.report.txt`):

| Approach | MAE (11 scored) | Pass/fail right at 75 (of 23), 95% CI | Three bands (of 23) | Ranking AUC |
|---|---|---|---|---|
| Raw Qwen | 20.96 | 12 (33–71%) | 12 | 0.69 |
| Calibrated | 11.68 | 15 (45–81%) | 10 | 0.69 |
| Fine-tuned | not trainable on a free T4 | — | — | — |
| Baselines | **5.26** (training folds' mean) | 12 (majority), 11 (paper length) | — | — |

**Reading:**
- The calibration again halves Qwen's score gap and gets 3 more pass/fail answers right, but the plain average of the training papers is still closer to the panel (5.26 points), as in leave-one-out.
- With 5 folds each line is fitted on about 18 papers instead of 22, so the numbers are a little worse than leave-one-out's (MAE 8.55, 17 of 23).
- Qwen's scores on the Colab GPU equal the earlier run's on only 13 of 23 papers; the same prompt and model give slightly different scores on different hardware.

**Conclusion:** fine-tuning, the method the manuscript once described, was tried and isn't feasible on free hardware at the papers' length; ESPA keeps one local model with the trained calibration after it (`docs/decisions/002-no-fine-tuned-models.md`).

**Conclusion:** **not supported.** Neither the raw nor the calibrated score scores like the panel. The calibrated score is shown in the app as a guide to pass or fail, labelled approximate; the feedback and the duplicate warnings remain the main output.

## RQ5: Reliability, efficiency and explainability

### Repeatability (Figure 4)

Each paper evaluated 3 times under its own program, same input.

| Paper | Panel | Runs 1 / 2 / 3 | Same score | Same verdict |
|---|---|---|---|---|
| 2026-IT-02 | Approved (88.0) | 68 / 68 / 68 | yes | yes |
| 2026-IT-01 | Approved (87.8) | 78 / 78 / 78 | yes | yes |
| 2026-CS-01 | Approved with Revisions (83.3) | 72 / 72 / 72 | yes | yes |
| 2026-IT-03 | Approved with Revisions (84.4) | 72 / 72 / 72 | yes | yes |
| 2026-IT-04 | Disapproved | 78 / 78 / 78 | yes | yes |

**5 of 5 passed** the pre-registered rule. Measured on the GPU; repeatability on the laptop CPU was not re-measured.

### Speed

| Where | Full evaluation | Duplicate check alone |
|---|---|---|
| Colab T4 GPU | median 43 s (26–149 s; the first run includes loading the model) | 3–8 s |
| Development PC, CPU only (Ryzen 5 5600G, 12 threads, 32 GB; `npm run performance`, 2026-10-27) | 411 s for 2026-IT-01 (earlier runs: about 5 min; 2026-IT-04 410 s) | — |

**RAM (development PC, CPU only):** the model takes 6.1 GB once loaded; the whole machine went from 5.4 GB in use before loading to 12.8 GB at the peak of one evaluation (about 7.4 GB for the model and its working memory). That fits a 16 GB laptop, with little room for other programs. Loading the model took 3 s (already in the disk cache; a cold start takes longer).

**Not the deployment laptop.** These are a desktop's numbers. RQ5 asks about the CPU-only 16 GB laptop; a laptop CPU is usually slower, so report these as the development PC's and, if possible, run `npm run performance` on the laptop too.

**CPU and GPU give different scores.** The same paper under the same program scored 72 (Disapproved) on this PC's CPU, against 78 (Approved with Revisions) in all three GPU runs. Each machine repeats itself, but the result depends on the hardware: floating-point arithmetic differs slightly between CPU and GPU, and at temperature 0 a tiny difference can change which token the model picks. Report it as a reliability limitation: repeatability holds on one machine, not across machines.

### Explainability: quotes found in the paper (Figure 6)

Every strength and weakness ESPA writes comes with a quote from the paper; ESPA checks whether the quote really appears.

| | Count |
|---|---|
| Quotes found exactly (pre-registered measure) | **136 of 229 (59%)** |
| Real text shortened with "…" (every piece found in the paper) | 48 |
| Quoting an empty section's "(not written)" placeholder (accurate: the section is missing) | 21 |
| Not found: wrong, reworded or unverified | 24 (10%) |

**Reading:** about 80% of quotes are real text from the paper, and another 9% point correctly at a missing section; about 10% can't be verified. Per paper the exact share ranged from 28% (2026-IT-04) to 89% (2026-IT-01). The matching was not loosened after seeing the results; 59% is the official figure.

Every evaluation also returns an improvement plan; its usefulness was not measured.

**Conclusion:** **supported** for repeatability and for feedback grounded in the paper's text.

## Not tested or not done

- **Feedback accuracy against the panel's critiques** (Liang et al. 2024 method). Dropped 2026-10-27 before any critique list was written. Chapter 4 makes no claim that the feedback matches the panel. The 6 feedback runs are saved if it is done later.
- **Blind coding for program awareness.** Dropped before any coding (see RQ2).
- **Paraphrase and unrelated cases of the duplicate test.** Need a person to write and confirm them.
- **User acceptance survey.** Not run; the questionnaire can go in the appendix if one is written.

## Figures

| Figure | Shows | Goes with |
|---|---|---|
| fig1_panel_vs_espa | Panel score vs ESPA score per paper, with the verdict cut-offs | RQ4 |
| fig2_metrics_by_version | MAE, verdict agreement, AUC per version, against the baselines | RQ4 |
| fig3_confusion_matrices | Panel verdict vs ESPA verdict | RQ4 |
| fig4_repeatability | The three runs per paper | RQ5 |
| fig5_score_by_program | Score under each program focus | RQ2 |
| fig6_quotes_found | Share of quotes found, per paper | RQ5 |
| fig9_duplicate_test | Title match and idea-check result per duplicate case | RQ3 |
| fig10_calibration_line | The trained calibration's line on the 23 rated papers, with the Disapproved papers as "below 75" | RQ4, trained calibration |
| fig11_calibration_pass_fail | Pass/fail right out of 23 (leave-one-out) against the baselines, with the 95% CI (exploratory) | RQ4, trained calibration |
| fig12_calibration_score_gap | Score gap on the 11 scored papers against the pre-registered baseline (the rule that failed) | RQ4, trained calibration |
| fig13_calibration_confusion | Pass/fail confusion matrix, leave-one-out | RQ4, trained calibration |
| fig14_calibration_pass_chance | The pass chance behind the app's outlook label, with where the papers' raw scores fall | RQ4, calibrated score in the app |
| fig15_raw_vs_calibrated_scores | Panel, raw and calibrated score per paper (the deployed version's 20 papers, as fig1) | RQ4, calibrated vs raw |
| fig16_raw_vs_calibrated_metrics | MAE, verdict agreement, AUC and pass/fail, raw against calibrated, with the baselines (as fig2) | RQ4, calibrated vs raw |
| fig17_raw_vs_calibrated_confusion | Three-band confusion matrices, raw and calibrated, 16 full-text papers (as fig3) | RQ4, calibrated vs raw |

(Figures 7 and 8 belonged to the dropped tests.)

## Defending these results

The thesis can stand on what ESPA does reliably: it gives the same result every time, its feedback is mostly grounded in the paper's own text, and it catches copied and repeated research. It cannot claim to score like the panel. Present that honestly, as the evidence shows, and point to the reasons the score can't be fixed within this project (16 GB laptop, too few rated papers to fine-tune; SPEC, "Scoring locked").

On the trained calibration: it was added because the System Expert asked for a model trained on the project's data, and it is one: a Tobit regression fitted on the panel's real results. Say what it achieved and what it didn't. It got pass/fail right for 17 of 23 papers, better than every baseline, but that rule was chosen after the result, so it is exploratory, and it failed the pre-registered score rule. It can't fix Qwen's order, and the outlook labels in the app are untested. It is validated only when new papers are scored once under a rule fixed in advance.
