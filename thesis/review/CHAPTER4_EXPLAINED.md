# Chapter 4, Explained

A plain-language guide to Chapter IV (`../CHAPTER4_RESULTS_AND_FINDINGS.docx`): what was tested, what the results mean, what every term means, and what you can and can't claim. Read this before the defense. For practice questions, see `MOCK_DEFENSE.md`; for how the system works, `DEFENSE_QA.md`.

---

## TL;DR

**What ESPA does well**
- ✅ **It's consistent.** Run the same paper again on the same computer and you get exactly the same score and feedback (5 of 5 papers).
- ✅ **It catches repeated research.** It flagged every copied thesis and every concept paper that later became a thesis (13 of 13).
- ✅ **Its feedback comes from the student's own paper.** About 80% of its quotations are real text from the paper.
- ✅ **It runs privately.** One model, on one computer, with no outside AI service.

**What it doesn't do**
- ❌ **Its score doesn't match the panel's.** It scores 20 to 30 points lower, never says "Approved", and its verdicts are no better than always answering "Disapproved".
- ❌ **It doesn't adapt to the program.** Changing the program changes the score, but BSIT gave the highest score for every paper, even the BSCS one.

**The one sentence to remember:**

> ESPA gives students consistent, evidence-based feedback and warns them about repeated research, privately on local hardware, but its score is only a rough indication and does not replace the panel's judgment.

---

## The results in one table

| Research question | Result | In one line |
|---|---|---|
| **RQ1** Can it be built? | ✅ Yes | React + Node.js + Qwen 3.5 9B through Ollama, with a trained calibration on the score; 157 of 157 automated tests pass |
| **RQ2** Does it adapt to BSCS / BSIT / MIT? | ❌ Not shown | Scores change with the program, but BSIT is always highest |
| **RQ3** Does the duplicate check work? | ✅ Yes, for copies and real repeats | 13 of 13 caught; reworded ideas not tested |
| **RQ4** Does its score agree with the panel? | ❌ No | 24 points lower on average; never says Approved. The trained calibration helps pass/fail but not the score gap; fine-tuning couldn't be trained on free hardware |
| **RQ5** Is it reliable, fast enough and explainable? | ✅ Mostly | Same result every time on one machine; about 7 min per paper on a desktop CPU; about 80% of quotes are real |
| User survey | Not done | No claim made |

---

## How we tested: the process, step by step

### Rule zero: decide first, then test

Before every test, the rules were written down in `SPEC.md`: which papers, how many runs, and what counts as a pass. Only then was the test run, and every result is reported, including the bad ones. Nothing was changed after seeing the results.

**Why it matters:** if you can change the rules after seeing the results, you can make anything look good. Writing the rules first, called **pre-registration**, is what makes the results believable. If a panelist asks "did you tune it until it looked good?", the answer is no, and the dated SPEC proves it.

### The data

| Set | What it is | Used for |
|---|---|---|
| **2025 rated papers** | 39 real concept papers with the panel's verdicts; 6 also have the panelists' scores | Comparing ESPA's score with the panel's (RQ4) |
| **2026 rated papers** | 7 real 2026 concept papers with panel results | The trial batch (RQ2, RQ5) |
| **Past research list** | The 53 theses of the 2026 batch (title and abstract) | The duplicate check (RQ3) |

The panel recorded numeric scores only for papers it approved, which is why only 6 of the 39 have scores.

**Why "rated concept papers" and not "gold standard":** earlier drafts called these papers the *gold standard*. That term suggests a perfect, authoritative answer key, but these are simply real concept papers with the panel's actual results, and panelists themselves differ by about 3 points. "Rated concept papers" says exactly what they are. If the manuscript still says "gold standard" anywhere (for example, the objective "To Build a Gold Standard for Testing"), change it to match.

### The trial batch (RQ2 and RQ5)

Five 2026 papers were picked to cover all three verdicts: 2 Approved, 2 Approved with Revisions and 1 Disapproved.

1. Each paper was evaluated **3 times under its own program**, to check whether the result repeats (repeatability).
2. Each paper was evaluated **once under each of the other two programs**, to check whether the program changes the result (program awareness).
3. Six more papers were evaluated once each.

That makes **31 evaluations** in total. The full result of every run was saved: score, verdict, strengths, weaknesses, quotes and improvement plan.

### The duplicate test (RQ3)

The duplicate check was fed cases with a known answer:

1. **Exact copies (10):** a real past thesis's title and abstract entered as if it were a new concept paper. The 10 were drawn by a fixed random rule written beforehand. To pass, the title check must flag it and the AI must call it a "high" overlap.
2. **Own theses (3):** a real 2025 concept paper checked against the 2026 thesis it later became. To pass, either check must flag it.

### The comparison with the panel (RQ4)

Each version of ESPA scored every rated paper. Its scores and verdicts were compared with the panel's, using the measures in the glossary below, always next to **baselines**: dumb rules any system should beat.

### The speed and memory test (RQ5)

One paper was evaluated on the development desktop (CPU only), timing it and measuring memory every second.

---

## Glossary: every term in Chapter 4

Each term has what it means in plain words and how it shows up in ESPA.

### The system

| Term | Plain meaning | In ESPA |
|---|---|---|
| **LLM (large language model)** | An AI that reads and writes text, like ChatGPT | ESPA uses one, Qwen 3.5 9B |
| **Qwen 3.5 9B** | An open AI model from Alibaba's Qwen team; "9B" means 9 billion parameters, small enough for a laptop | The model that reads and scores papers |
| **Ollama** | Free software that runs an AI model on your own computer | Runs Qwen locally, so nothing goes online |
| **Local / offline** | Runs on your own machine, not a company's servers | Students' papers never leave the computer |
| **Prompt** | The written instructions given to the AI | Tells Qwen to act as a CCS panelist, with the Rating Sheet criteria |
| **Final prompt** | Instructions fixed so they can't be tweaked after seeing results | Fixed on October 22, 2026 at the original wording |
| **Program focus** | Extra instructions describing what BSCS, BSIT or MIT cares about | Added to the prompt depending on the student's program |
| **Temperature 0** | A setting that removes randomness: the AI always picks its most likely next word | Why the same paper gets the same result |
| **Thinking off** | The model's hidden step-by-step reasoning is turned off | Keeps evaluations faster on a CPU |
| **Holistic score** | One overall score, not separate scores per criterion | Matches the Rating Sheet, where panelists write one final score |
| **Verdict bands** | The score ranges for each verdict | 86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved |
| **Quality gate** | A first check that rejects papers too empty to score | Stops a blank paper from getting a score |
| **Pipeline** | The fixed sequence of steps every paper goes through | Quality gate → title check → idea check → scoring → answer check → verdict |

### The duplicate check

| Term | Plain meaning | In ESPA |
|---|---|---|
| **Jaccard similarity** | The share of words two titles have in common: shared words ÷ all different words in both | "Smart Attendance System" vs "Attendance Monitoring System": shared {attendance}, total {smart, attendance, monitoring}, so 1 ÷ 3 = 33% (common words like "system" are ignored) |
| **Title check** | Step 1: compares the new title with every past title using Jaccard | Flags 40% or more |
| **Idea check** | Step 2: the AI reads the 3 closest past abstracts and judges whether it's the same idea | Catches a repeated idea even under a new title |
| **Shortlist** | The 3 past studies sent to the AI in step 2, picked because they share the most words with the paper | In every test case, the right thesis was #1 |
| **Severity** | How strongly the AI says two studies overlap: low, medium or high | Every test case was rated high |
| **Exact copy case** | A test where a past thesis is entered word for word | 10 of 10 caught |
| **Own-thesis case** | A real concept paper checked against the thesis it later became | 3 of 3 caught |
| **Paraphrase case** | The same idea written in new words | **Not tested** |
| **False alarm** | A warning about a thesis that isn't actually related | None seen |

### Measuring agreement with the panel

| Term | Plain meaning | ESPA's result | How to read it |
|---|---|---|---|
| **MAE (mean absolute error)** | The average gap between ESPA's score and the panel's, in points | 24.4 points | Lower is better. The panel gave 95; ESPA gave about 70 |
| **Pearson r (correlation)** | Do papers the panel scored higher also get higher ESPA scores? From −1 to 1 | 0.30 | Closer to 1 is better. But only 5 papers had panel scores, so this number can't be trusted either way |
| **QWK (quadratic weighted kappa)** | Agreement on verdicts beyond luck, with near misses counting less than far misses. 1 = perfect, 0 = luck | 0.02 | Basically luck-level agreement on verdicts |
| **Verdict agreement** | How often ESPA gives the same verdict as the panel | 75% | **Looks good but isn't**; see "always Disapproved" below |
| **Ranking AUC** | If you pick one approved and one disapproved paper at random, the chance ESPA scores the approved one higher. 0.5 = coin flip, 1 = always right | 0.85 | Better than chance, but only slightly better than paper length (0.80) |
| **Confusion matrix** | A grid counting, for each panel verdict, what ESPA said | Figure 6 | Numbers on the diagonal are agreements. ESPA's "Approved" column is all zeros |
| **n** | The number of papers a result is based on | Often 5 to 39 | Small n means the result could change a lot with other papers |

### Baselines: the rules ESPA must beat

A **baseline** is a simple rule with no intelligence. If ESPA can't beat it, ESPA isn't adding anything on that measure.

| Baseline | What it does | Result | ESPA |
|---|---|---|---|
| **Always the panel's mean** | Predicts 92.5 for every paper | MAE 3.5 | MAE 24.4: **loses** |
| **Always "Disapproved"** | Calls every paper Disapproved | Agrees 85% (2025 papers) / 75% (the 20 papers the deployed version scored) | 74–75%: **no better** |
| **Paper length** | Longer paper = pass | AUC 0.80 | AUC 0.85: **slightly better** |

**Why "always Disapproved" matters:** most rated papers were Disapproved. So a system that says "Disapproved" to everything looks 75–85% "accurate" without reading anything. ESPA's 75% is the same, which shows its verdict agreement comes from saying "Disapproved" a lot, not from judging well. Chapter 4 says this openly; it's better that you point it out than a panelist.

### Statistics words

| Term | Plain meaning | In ESPA |
|---|---|---|
| **95% confidence interval** (the numbers in brackets) | The range the true value probably falls in. A wide range means "we're not sure" | MAE 24.40 [20.20, 29.20]: the true gap is probably between 20 and 29 points |
| **Bootstrap** | How the intervals were computed: re-pick the papers at random thousands of times and see how much the result moves | Standard method (Efron & Tibshirani, 1993) |
| **Panelist-to-panelist agreement** | How much two human panelists differ on the same paper; the realistic best any system can do | 2.98 points apart on average |
| **ICC (intraclass correlation)** | A measure of how consistently raters score the same papers; 1 = identical | 0.67 between panelists: moderate |
| **Calibration** | Adjusting scores with a formula to fit the panel's Tried (V0 + calibration, V3); it predicted about 93 for everything, so verdicts got worse. The **trained calibration** (2026-10-29) also learns from Disapproved papers and is shown in the app |
| **Development set** | The papers used while building and comparing versions | The 2025 rated papers |

### The versions compared

| Version | What it is | Result |
|---|---|---|
| **V0** | Original prompt, older model (Qwen 2.5 7B) | MAE 16.7 |
| **V1** | V0 + two similar rated papers shown as examples | No clear improvement |
| **V2** | V1 + a probability-weighted score | No clear improvement |
| **V0 + calibration** | V0's scores adjusted by a formula | Low error, but agreement fell to 23% |
| **V3** | V2 + calibration | Agreement fell to 13% |
| **Final prompt, Qwen 3.5 9B** | Original prompt, newer model: **the deployed version** | MAE 24.4, best ranking (AUC 0.85) |
| **Trained calibration** | Deployed version's score through a formula trained on 23 rated papers, Disapproved ones included | Pass/fail 17 of 23 (exploratory), but MAE 8.55 against the average's 5.59: failed |
| **Fine-tuned Qwen (QLoRA)** | Qwen itself trained on the rated papers | Not trainable on the free Colab GPU (out of memory); nothing to compare |

### Reliability, speed and explainability

| Term | Plain meaning | In ESPA |
|---|---|---|
| **Repeatability** | Run it again and get the same result? | 5 of 5 papers, same score all 3 times |
| **CPU vs GPU** | CPU = the computer's main processor; GPU = a graphics card, much faster for AI | 7 minutes on a desktop CPU; 43 seconds on a cloud GPU |
| **Google Colab** | A free Google service that lends you a computer with a GPU | Used for the 31-run trial batch, because the desktop overheated (90 °C+) |
| **Latency** | How long one evaluation takes | 411 s (about 7 minutes) on the desktop CPU |
| **RAM** | The computer's working memory | The model uses 6.1 GB; the whole computer peaked at 12.8 GB, so it fits a 16 GB laptop |
| **Evidence citation / quote** | Every strength and weakness quotes the student's paper | ESPA checks each quote against the paper automatically |
| **Quote found** | The quote appears word for word in the paper | 136 of 229 (59%) |
| **Ellipsis quote** | The AI shortened a real passage with "…" | 48 more; real text, but not word for word |
| **"(not written)" quote** | The AI quoted the marker of a section the student left empty | 21; accurate, since it's pointing at a missing section |
| **Improvement plan** | A list of steps the student should take | Every evaluation had 4–5 steps; usefulness not measured |

### Tests that weren't done

| Term | What it would have tested | Status |
|---|---|---|
| **Blind coding** | Sorting each weakness into BSCS / BSIT / MIT / general without knowing which program produced it, to see whether the feedback (not just the score) changes with the program | Dropped before starting |
| **Feedback vs the panel's critiques** | Whether ESPA raises the same points the panel wrote on the papers | Dropped before starting |
| **User acceptance survey** | Whether students and panelists find ESPA useful (Likert scale) | Not conducted |

Saying these were "dropped before starting" matters: it means you didn't run them, see bad results and hide them.

---

## How to read each figure

The Chapter IV Word file has two figures. **Figure 5** shows the panel, raw and calibrated score for each paper. **Figure 6** shows the panel's verdict against ESPA's, raw and calibrated. The table below covers the extra charts in `datasets/results/figures/`, numbered as in `CHAPTER4_RESULTS.md`, so don't confuse their numbers with the Word file's.

| Figure | What it shows | What to say |
|---|---|---|
| **Figure 5** Score by program | A grid of scores: rows = papers, columns = program focus; outlined = the paper's own program | "The BSIT column is darkest for every paper, even the BSCS paper, so we can't tell awareness apart from BSIT being more lenient." |
| **Figure 6** Duplicate test | One bar per test case; bar length = title match %; dashed line = the 40% flag | "Every bar passes the 40% line and every idea check said high: 13 of 13." |
| **Figure 7** Panel vs ESPA | Black circles = panel average; blue dots = ESPA; grey lines = the gap | "Look at the gap on the left: ESPA sits 20 to 30 points below the panel. On the right, the panel disapproved those papers and ESPA mostly scored them low too." |
| **Figure 8** Metrics by version | Three bar charts (error, agreement, ranking) with the baselines as dashed lines | "No version beats every baseline. Calibration lowers the error but wrecks the verdicts. The final version ranks papers best." |
| **Figure 9** Confusion matrices | Panel verdict (rows) vs ESPA verdict (columns) | "The Approved column is empty: ESPA never said Approved. Most papers land in the bottom-right, Disapproved and Disapproved." |
| **Figure 10** Repeatability | Three dots per paper, one per run | "The three dots sit on top of each other: same score every time." |
| **Figure 11** Quotes found | Share of quotes found word for word, per paper | "59% word for word overall; most of the rest are shortened real quotes or point at empty sections." |

---

## What you can claim, and what you can't

| ✅ You can say | ❌ Don't say |
|---|---|
| "ESPA gives the same result every time on the same machine." | "ESPA always gives the same result." (A CPU gave 72 where the GPU gave 78.) |
| "ESPA caught all 13 known duplicates." | "ESPA detects plagiarism." (Reworded ideas weren't tested.) |
| "About 80% of its quotations are real text from the paper." | "ESPA never makes things up." |
| "ESPA ranks papers somewhat better than chance." | "ESPA is 75% accurate." (Always-Disapproved scores the same.) |
| "The score is a rough indication; the feedback is the main output." | "ESPA can replace or predict the panel." |
| "The program focus changes the score." | "ESPA understands each program's requirements." |
| "We tried fine-tuning; it didn't fit on the free GPU." | "Fine-tuning wouldn't help." (It was never trained, so it wasn't measured.) |
| "It runs on a 16 GB laptop's memory budget." | "It runs in 8–12 seconds." (That needs a GPU.) |

**If you're unsure, describe what you measured, not what you hope it means.** "We measured X and found Y" can't be argued with; "ESPA is accurate" can.
