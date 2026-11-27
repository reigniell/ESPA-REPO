# Chapter III: what to change

Everything to change in the manuscript's Chapter III so that it matches ESPA as built and agrees with Chapter IV. Written 2026-10-31 against `thesis/CS01-ESFCATPSADCP-FINALMANU.docx`. If you've edited the manuscript since then, some Find text may no longer match.

**How to use this.** Work from top to bottom. Press **Ctrl+F**, paste the **Find** text, and do what the entry says. The entries follow the order of the chapter. Word's Find box takes short text only, so a long passage is found by its first words and the entry says how much to replace.

**The main change.** Chapter III says ESPA trains no model. Since 2026-10-29 it has one: a small calibration, trained on past panel results, that converts Qwen's score to the panel's scale. Keep these points straight wherever you write about it, because the panel may ask:

- **Qwen was not trained.** Only the calibration's three numbers were fitted.
- **The calibration is not validated.** It failed one of its two rules and was adopted anyway, at the System Expert's request.
- **Fine-tuning could not be run.** Say it could not be trained on free hardware, not that it lost a comparison.
- **There are two calibrations.** V0 + calibration and V3 are earlier attempts that used only the 6 scored papers. The trained calibration is a different model, and it is the one ESPA uses.

The word "locked" is also replaced with "final" throughout, to match Chapter IV.

---

## Chapter opening

**Find:** `the mathematical algorithms for similarity detection, and the statistical metrics`
**Replace those words with:**
> the mathematical algorithms for similarity detection, the trained calibration of the score, and the statistical metrics

## Research Design

**Find:** `the process is one locally hosted model's holistic judgment of a concept paper, as a panelist would give.`
**Replace those words with:**
> the process is one locally hosted model's holistic judgment of a concept paper, as a panelist would give, converted to the panel's scale by a small calibration model trained on past panel results.

**Find:** `hosts Qwen 3.5 9B on the same laptop.`
**Add a new bullet after that bullet:**
> The Calibration Step: The Node.js backend converts Qwen's score to the panel's scale with a trained calibration, a single formula that needs no model call and stays on the same machine.

**Find:** `This data is used only to test ESPA, not to train it.`
**Replace that sentence with:**
> This data is used to test ESPA and to fit the trained calibration, the only part of ESPA trained on data. The language model itself is not trained.

**Find:** `Every result is compared with two baselines: always predicting the panel’s mean score, and paper length alone.`
**Add a new bullet after that bullet:**
> Trained Calibration and Fine-Tuning: Two later tests, each with its rules fixed before it was run, used the same rated concept papers: a trained calibration of the score (2026-10-29) and a comparison with Qwen fine-tuned on the panel's results (2026-10-30). Both are described in Process of Tuning and Training.

## Locale of the Study

**Find:** `A sample list of 184 records is used until the real list is collected.`
**Replace that sentence with:**
> It holds the 53 theses of the 2026 CCS batch, used for the duplicate test. A sample list of 184 records was used in the earlier scoring runs and in the calibration.

## Applied Concepts and Techniques (Figure 3)

**Find:** `Figure 3. AI Proposal Evaluation Pipeline Flowchart`
**Change the drawing:** between the scoring and verdict boxes, add a box named "Calibration: raw score → calibrated score". The verdict box should read "Verdict from the calibrated score".

**Find:** `II. Duplicate Checks, Scoring, Answer Check, and Verdict`
**Replace with:**
> II. Duplicate Checks, Scoring, Answer Check, Calibration, and Verdict

**Find:** `The concept paper is sent the proposal is sent to one local model`
**Replace this sentence and the next one (ending "an overall judgment.") with:**
> The concept paper is sent to one local model, Qwen 3.5 9B, through Ollama. The model reads the whole concept paper and returns one holistic score (the raw score), quoted strengths and weaknesses, and an improvement plan, the way a panelist gives an overall judgment.

**Find:** `Step 7, Verdict. The score is mapped to the Rating Sheet bands`
**Replace the whole paragraph with:**
> Step 7, Calibration and verdict. ESPA stores the model's raw score as given and converts it with the trained calibration: calibrated score = 1.5293 × raw score − 25.177, rounded and kept within 0 to 100. The calibrated score is mapped to the Rating Sheet bands: 86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved. The calibration also estimates the chance that the panel's score is 75 or more, shown as a label: Likely to pass (65% or more), Uncertain to pass (35% to under 65%), or Unlikely to pass (below 35%). These three labels and their cutoffs have not been tested. Students and faculty see the calibrated score, its verdict, the label and a note that the score is approximate; the model's raw score, its verdict and the estimated chance of passing are one tap away. No other adjustment is applied.

**Find:** `In the last step (Step 8), the evaluation is saved`
**Replace the whole paragraph with:**
> In the last step (Step 8), the evaluation is saved with a copy of the paper and the model's raw score. The calibration is applied whenever an evaluation is read. The report combines the calibrated score, verdict, label, quoted strengths and weaknesses, improvement plan, and duplicate warnings into a comprehensive JSON object, which is then rendered on the student’s Evaluation Dashboard.

## Algorithm Analysis

**Find:** `The LLM reads the whole concept paper in one pass, up to its 12,288 token context limits.`
**Add after that sentence:**
> The calibration is one formula applied to one number, so it takes constant time, O(1).

**Find:** `Performance Measures. The algorithms are measured`
**Replace the whole paragraph with:**
> Performance Measures. The algorithms are measured using Mean Absolute Error (MAE), Pearson correlation (r), verdict agreement, pass/fail agreement at 75, and ranking AUC against Title Proposal panel ratings; response time for one evaluation (about 7 minutes on a desktop CPU and a median of 43 seconds on a GPU); memory use (7.4 GB added by the model during one evaluation on the desktop); and Citation Precision.

## Data Collection Methods

**Find:** `the rated concept papers (for testing), and live student input`
**Replace those words with:**
> the rated concept papers (for testing and for fitting the calibration), and live student input

**Find:** `(a sample of 184 records until the real list is collected)`
**Replace those words with:**
> (the 53 theses of the 2026 CCS batch; a sample of 184 records was used in the earlier scoring runs and in the calibration)

**Find:** `This data is used only to test the system, not to train it.`
**Replace that sentence with:**
> This data is used to test the system and to fit the trained calibration. The language model is not trained on it.

## Table 1, Summary of the Data Requirements

**Find:** `Holistic score, verdict, strengths and weaknesses with quotes, improvement plan`
**Replace that cell with:**
> Raw holistic score, strengths and weaknesses with quotes, improvement plan

**Add a new row after that row:**

| SYSTEM COMPONENT | INPUT SOURCE | DATA TYPE | PURPOSE |
|---|---|---|---|
| Trained calibration | The model's raw score | Number | Calibrated score, its verdict, the estimated chance of passing and the label |

## Dataset Specifications

**Find:** `A sample list of 184 records (titles, abstracts, program, year) stored in the past_research table.`
**Replace that sentence with:**
> The 53 theses of the 2026 CCS batch (titles, abstracts, program, year) stored in the past_research table, used for the duplicate test. A sample list of 184 records was used in the earlier scoring runs and in the calibration.

**Find:** `16 have the full text and 23 only parts; 7 papers from 2026`
**Replace from those words to the end of that bullet with:**
> 39 papers from 2025, of which 16 have the full text and 23 only parts, and 7 papers from 2026 (4 Approved with Revisions, 2 Approved at about 88, 1 Disapproved). The final prompt was run on 20 of the 2025 papers (the 16 with full text and 4 with parts) and on the 7 from 2026. The trained calibration was fitted on 23 papers, the 16 with full text and the 7 from 2026: 11 with a panel score and 12 Disapproved. Disapproved papers carry no score because the Rating Sheet records none, so the calibration treats each as known only to be below 75.

**Find:** `The final test set will be papers collected after the method was locked on 2026-10-22, scored once.`
**Replace that sentence with:**
> The trained calibration was tested the same way, each paper by a line fitted on the other 22. The final test set will be papers collected after the calibration was fixed on 2026-10-29, scored once under a rule fixed in advance.

## Data Model Generation

**Find:** `Model Building. Qwen 3.5 9B is served locally through Ollama; no fine-tuning is done.`
**Replace the whole bullet with:**
> Model Building. Qwen 3.5 9B is served locally through Ollama and is not fine-tuned. The system is configured through prompts (program focus, Rating Sheet criteria and bands, output shape) and through the past research list. One small model is trained: a calibration that converts Qwen's raw score to the panel's scale, fitted on 23 rated concept papers (see Process of Tuning and Training).

**Find:** `Model Evaluation. Every prompt version is evaluated leave-one-out`
**Replace the whole bullet with:**
> Model Evaluation. Every prompt version is evaluated on all papers and all are reported, and the trained calibration is tested leave-one-out. The final test set is papers collected after 2026-10-29, scored once. MAE, Pearson r, QWK, verdict agreement, pass/fail agreement at 75 and ranking AUC are compared with baselines.

**Find:** `Model Deployment. Qwen 3.5 9B runs through Ollama on the laptop`
**Replace the whole bullet with:**
> Model Deployment. Qwen 3.5 9B runs through Ollama on the laptop, and the Node.js backend calls it one request at a time. The calibration's three fitted numbers are stored in the backend's code, and the backend applies them when an evaluation is read.

## System Development Methodology

**Find:** `The past concept papers and Rating Sheets are collected and organized.`
**Replace that sentence with:**
> The past concept papers and Rating Sheets are collected and organized, and the calibration is fitted on them.

## Software Tools Used

**Find:** `so evaluation stays local with no external data egress.`
**Add a new bullet after that bullet:**
> Google Colab (free Tesla T4 GPU, 15 GB): Used only for testing: the trial runs, the duplicate test, the calibration runs and the fine-tuning attempt. The papers were processed on that machine and never sent to an outside AI service. Unsloth was the training library for the fine-tuning attempt. Neither is part of the deployed system.

**Find:** `124 automated tests`
**Replace with:**
> 157 automated tests

## Hardware Requirements

**Find:** `ESPA was built and tested on one laptop with a CPU only and 16 GB of RAM.`
**Replace that sentence with:**
> ESPA is designed to run on one laptop with a CPU only and 16 GB of RAM. Testing used a desktop computer (AMD Ryzen 5 5600G, 32 GB of RAM, no GPU) and a free Google Colab machine with a Tesla T4 GPU; the 16 GB laptop itself was not measured.

**Find:** `16 GB (the amount used for all testing)`
**Replace that cell with:**
> 16 GB (one evaluation added 7.4 GB on the test desktop; not measured on a 16 GB laptop)

**Find:** `16 GB; larger sizes were not tested`
**Replace that cell with:**
> 16 GB or more

## System Architecture (Figure 4)

**Find:** `(Evaluation Pipeline: quality gate, title check, idea check, scoring, answer check, verdict)`
**Replace with:**
> (Evaluation Pipeline: quality gate, title check, idea check, scoring, answer check, calibration, verdict)

**Find:** `Quote Check and Persona Chat`
**Change the drawing:** in the same layer, add a box named "Trained Calibration".

**Find:** `so students can compare revisions.`
**Add after that sentence:**
> A public How it works page explains in plain words how ESPA arrives at its score, with a closed section that gives the calibration's mathematics for panelists and other interested readers.

**Find:** `looks up every quote in the paper, and maps the score to a verdict.`
**Replace those words with:**
> looks up every quote in the paper, converts the raw score with the trained calibration, and maps the calibrated score to a verdict.

**Find:** `It reads the paper and returns the holistic score, verdict, and feedback.`
**Replace that sentence with:**
> It reads the paper and returns the raw holistic score and the feedback.

## Software Testing: Table T1

**Find:** `124 tests; all pass once the line-ending test is fixed`
**Replace that cell with:**
> Done: 157 of 157 passed

**Find:** `How long does one evaluation take on the CPU-only laptop?`
**Replace that cell with:**
> How long does one evaluation take without a GPU and with one?

**Find:** `Time each evaluation from pressing Evaluate to the saved result, on the rated concept papers.`
**Replace that cell with:**
> Time one evaluation on a desktop CPU and 31 evaluations on a GPU. The 16 GB laptop was not measured.

**Find:** `Done: median 3.6 min (2.1 to 6.0)`
**Replace that cell with:**
> Done: about 7 min (411 s) on the desktop CPU; median 43 s on the GPU

**Find:** `(39 papers from 2025, 7 from 2026).`
**Replace those words with:**
> (final prompt: 20 papers from 2025, 7 from 2026), for the raw score and the calibrated score.

**Find:** `Done for the development set; final test set not yet scored`
**Replace that cell with:**
> Done for the development set (Chapter IV); final test set not yet scored

**Add two rows after the "II. Accuracy validation" row:**

| Phase | Question | Method and data | Measure and pass criterion | Status |
|---|---|---|---|---|
| II-A. Trained calibration | Does the calibration bring the score closer to the panel's than simple guesses do? | Fit on 23 rated concept papers and test leave-one-out: each paper by a line fitted on the other 22. | Pass, both: (1) more pass/fail decisions right at 75 than paper length and the majority answer; (2) a smaller MAE on the 11 scored papers than guessing the other scored papers' average. | Done: rule 1 passed, rule 2 failed, so the test failed. Adopted anyway; not validated. See Chapter IV |
| II-B. Fine-tuning comparison | Does fine-tuning Qwen beat the calibration? | Raw, calibrated and fine-tuned scores on the same 23 papers in 5 fixed folds, on a free T4 GPU only. | Fine-tuned model enters ESPA only if its MAE beats the baseline's and the calibration's, and its pass/fail at least equals the calibration's. | Could not be run: out of GPU memory at the first training step. See Chapter IV |

**Find:** `Not yet run (needs the real list)`
**Replace that cell with:**
> Done in part: 13 of 13 flagged (10 exact copies, 3 papers that became theses). Reworded and unrelated cases not tested

**Find:** `Are the quoted words really in the paper?`
**In that row's Status cell, replace "Not yet computed" with:**
> Done: 136 of 229 found word for word; about 80% are real text from the paper

**Find:** `Does the same paper get the same result when run again?`
**In that row's Status cell, replace "Not yet run" with:**
> Done: 5 of 5 on one machine

## Software Testing: the phases

**Find:** `Report the measured single-user times: median 3.6 minutes per evaluation.`
**Replace that sentence with:**
> Report the measured single-user times: about 7 minutes (411 seconds) for one evaluation on the desktop CPU, and a median of 43 seconds on the GPU.

**Find:** `panelist-to-panelist agreement (ICC), and the baselines, with 95% confidence intervals.`
**Add after that sentence:**
> The calibrated score is reported by the same script on the same papers and measures as the raw score, so the two can be compared directly.

**Find:** `(Not yet run; requires the real past research list).`
**Replace those words with:**
> Run on 10 exact copies and 3 concept papers that later became theses, using the 53 theses of the 2026 batch; reworded and unrelated cases were not tested (see Chapter IV).

**Find:** `The system reports the percentage of quotes actually found. (Not yet computed).`
**Replace those words with:**
> The system reports the percentage of quotes actually found (see Chapter IV).

## Table 5, Summary of Evaluation Success Benchmarks

**Find:** `Report the measured time: median 3.6 minutes (range 2.1–6.0)`
**Replace that cell with:**
> Report the measured time: about 7 minutes on the desktop CPU; median 43 seconds on the GPU

**Find:** `Performance logging on the CPU-only laptop`
**Replace that cell with:**
> Performance logging on a desktop CPU and a GPU; the 16 GB laptop was not measured

**Find:** `Report the measured value: 16.7 points (untuned version)`
**Replace that cell with:**
> Report the measured value: 24.40 points for the raw score and 14.20 for the calibrated score (20 papers from 2025, 5 with a panel score)

**Find:** `Compare with the mean-score baseline (3.5)`
**Replace that cell with:**
> Compare with the mean-score baseline (2.40)

**Find:** `Test file of exact, reworded, and unrelated cases, once the real past research list is collected`
**Replace that cell with:**
> 13 of 13 exact copies and real repeats flagged; reworded and unrelated cases not tested

**In the same row, replace the cell "Not yet run" with:**
> Done in part

## Process of Tuning and Training

**Find:** `Process of Tuning (No Training or Fine-Tuning)`
**Replace with:**
> Process of Tuning and Training

**Find:** `ESPA does not train or fine-tune any model.`
**Replace the whole paragraph with:**
> ESPA's language model, Qwen 3.5 9B, is not trained or fine-tuned. The earlier design planned three fine-tuned models, but their training data was produced by a script instead of rated by a panel, and there are not yet enough real rated papers to train on. What was tuned first is the prompt (the written instructions given to the model) and the choice of model. Each step was recorded, and the list of versions was fixed before the first full run. Results for three papers (2025-CS-01, 2025-CS-05 and 2025-CS-17) had been seen before that list was fixed. After the prompt was final, a thesis adviser, the System Expert, asked that ESPA include a model trained on the project's own data, so two more steps followed, each under rules fixed before it was run: a trained calibration, which is now part of ESPA, and an attempt to fine-tune Qwen, which could not be run on free hardware.

**Find:** `V0 score rescaled against panel scores`
**Replace that cell with:**
> V0 score rescaled against the 6 scored papers only

**Find:** `Locked, 2026-10-22`
**Replace that cell with:**
> Final prompt, 2026-10-22

**Find:** `Original prompt kept and locked`
**Replace that cell with:**
> Original prompt kept as the final prompt

**Find:** `Ranking AUC 0.85 (paper length alone 0.80); scores 15 to 20 points below the panel’s`
**Replace that cell with:**
> Ranking AUC 0.85 (paper length alone 0.80); scores about 24 points below the panel’s (MAE 24.40 on 5 papers)

**Add three rows after that row:**

| Step | What was changed | Model | Result |
|---|---|---|---|
| Panel-style prompt, 2026-10-28 | A prompt asking the model to score as the panel would | Qwen 3.5 9B | Failed: no approved paper reached 86, and a Disapproved paper tied for the highest score of its year. The final prompt stayed |
| Trained calibration, 2026-10-29 | A censored regression after the model, fitted on 23 rated papers, including the Disapproved ones | Qwen 3.5 9B, not changed | Pass/fail at 75 right on 17 of 23 (exploratory), but MAE 8.55 against 5.59 for guessing the panel’s average, so the test failed. Adopted anyway |
| Fine-tuning attempt, 2026-10-30 | QLoRA fine-tuning of Qwen on the panel’s results | Qwen 3.5 9B and 4B | Could not be trained: out of GPU memory at the first step on a free T4 |

**Find:** `Figure D. How ESPA was tuned: prompt versions, not model training`
**Replace the caption with the text below, and in the drawing add "Trained calibration" and "Fine-tuning attempt: could not be trained" as the last two steps:**
> Figure D. How ESPA was tuned: prompt versions, then a trained calibration

**Then add these four subsections directly after the caption. They bring in two new figures, E and F; the images are ready to insert, and on a defense slide they work as they are:**

> **The Trained Calibration**
>
> The calibration is a small model placed after the language model. It converts Qwen's raw score to the panel's scale; Qwen, its prompt and its feedback do not change. It was needed because Qwen scores far below the panel, and it had to be a new model because the earlier calibrated versions, V0 + calibration and V3, used only the 6 scored papers, all between 85 and 98, and so predicted about 93 for almost every paper.
>
> The model is a censored linear regression, known as a Tobit model (Tobin, 1958; Cameron & Trivedi, 2022). It has one input, the raw score, because 23 papers cannot support more:
>
> panel score = a × raw score + b + e, where e follows a normal distribution with mean 0 and standard deviation σ
>
> A censored regression is used because the panel writes a score only for the papers it approves. For a Disapproved paper, all that is known is that its score was below 75. Each of the 11 scored papers contributes the normal density of its panel score at the line, and each of the 12 Disapproved papers contributes the probability that its score lies below 75. The values of a, b and σ are the ones that make these 23 results most likely (maximum likelihood estimation). The fit on all 23 papers gave a = 1.5293, b = −25.177 and σ = 10.946, with a 95% interval of 0.82 to 2.46 for the slope a.
>
> For a raw score of 68, the line gives 1.5293 × 68 − 25.177 = 78.8, shown as 79, which falls in Approved with Revisions. The chance of passing is 1 − Φ((75 − 78.8) / 10.946) = 64%, so the label is Uncertain to pass. Φ is the normal cumulative distribution function, which gives the chance that a normally distributed value falls below a given point. The raw scores 42, 62, 72 and 78 become 39, 70, 85 and 94. Because the line only moves and stretches the scores, it keeps Qwen's order: papers given the same raw score stay tied.
>
> Figure E shows where the calibration sits in the whole path. The paper's text reaches Qwen but never the calibration, which receives only the raw score. Figure F shows the calibration alone: what it was trained on, the three numbers that came out, and what it does with one raw score.
>
> *(Insert `thesis/figures/diagram_whole_path.png` here, 5 inches wide.)*
>
> Figure E. The whole path from concept paper to what the student sees
>
> *(Insert `thesis/figures/diagram_trained_calibration.png` here, 5 inches wide.)*
>
> Figure F. The trained calibration: how it was trained and how it produces its output
>
> **How the Calibration Was Tested**
>
> The test was leave-one-out (Stone, 1974; Bates et al., 2024): each of the 23 papers was calibrated by a line fitted on the other 22, so no paper graded itself. Two rules were fixed before the test, and both had to hold: (1) more pass/fail decisions right at 75 than paper length alone and the majority answer, and (2) a smaller MAE on the 11 scored papers than guessing the average of the other scored papers. The slope also had to be above zero.
>
> The calibration passed the first rule and failed the second, so it failed the test. The developer adopted it after this result, so that the trained model the System Expert requested is part of the system, and that decision is reported as such. The pass/fail result is treated as exploratory. The calibration will be validated only when concept papers collected after October 29, 2026 are scored once under a rule fixed in advance.
>
> **Reporting the Calibrated Score**
>
> Because users see the calibrated score, it is also reported on the same papers and with the same measures as the raw score. Papers the line was fitted on use their leave-one-out score, and the 4 partial-text papers from 2025, which were not used in the fit, use the line fitted on all 23. This is a report and has no pass rule. Chapter IV gives the results.
>
> **The Fine-Tuning Attempt**
>
> Fine-tuning the language model itself on the panel's results was tested last, under rules fixed before training. Three approaches were to be compared on the same 23 papers: Qwen's raw score, the calibrated score and Qwen after fine-tuning. The papers were split into 5 fixed folds that keep passed and Disapproved papers spread evenly (stratified k-fold cross-validation; Kohavi, 1995), and each fold was to be predicted by models fitted on the other four. The method was QLoRA (Dettmers et al., 2023), which keeps a compressed 4-bit copy of the model fixed and trains small add-on layers (Hu et al., 2022). Training would change only the verdict and score the model writes, not its feedback. Only free hardware was allowed: the Tesla T4 GPU of Google Colab. The fine-tuned model would enter ESPA only if its MAE beat both the baseline's and the calibration's, and its pass/fail at least equaled the calibration's.
>
> Training ran out of GPU memory at its first step on the 9B model and on the smaller 4B model, after every memory-saving change that was tried. Shortening the papers or changing the settings would have been a different test from the one fixed in advance, and a paid GPU was outside the study's means, so the fine-tuned model could not be trained and did not enter the system.

## Preliminary Result

**Find:** `Two reworded prompts failed because they squeezed almost every paper into 78–82.`
**Add after that sentence:**
> With the final prompt, the raw score was about 24 points below the panel’s on the papers from 2025 (MAE 24.40, against 2.40 for always predicting the panel’s mean). The trained calibration narrowed the gap to 14.20 points, but it remains further from the panel than that baseline and failed its pre-registered score rule. Fine-tuning could not be trained on free hardware. Chapter IV reports these results in full.

## Table T4, Summary of the metrics

**Find:** `Table T4. Summary of the metrics (development set)`
**Replace the whole table under that caption with this one, and delete the line under it that begins "Copy each ____ value":**

| Version | Papers | MAE [95% CI] | Verdict agreement | QWK | Pearson r | Ranking AUC |
|---|---|---|---|---|---|---|
| Baseline: always predict the panel mean, Qwen 2.5 7B's 39 papers | 39 | 3.50 | — | — | — | — |
| Baseline: always predict the panel mean, final prompt's 20 papers | 20 | 2.40 | — | — | — | — |
| Baseline: paper length alone | 16 | — | Pass or fail right on 12 of 16 | — | — | 0.80 |
| V0 (Qwen 2.5 7B) | 39 | 16.67 [14.42, 18.83] | 74% (7 of 16 on full text) | 0.10 | 0.81 | 0.82 |
| V1 | 39 | 15.83 [12.25, 20.17] | 72% | 0.01 | 0.15 | 0.76 |
| V2 | 39 | 15.33 [11.50, 19.92] | 72% | 0.02 | 0.17 | 0.75 |
| V0 + calibration | 39 | 4.00 [2.19, 6.13] | 23% | −0.13 | −0.59 | 0.78 |
| V3 | 39 | 5.94 [2.62, 9.26] | 13% | −0.86 | −0.90 | 0.62 |
| Qwen 3.5 9B, final prompt, raw score | 20 | 24.40 [20.20, 29.20] | 75% | 0.02 | 0.30 | 0.85 |
| Qwen 3.5 9B, final prompt, calibrated score | 20 | 14.20 [7.40, 22.10] | 65% | 0.05 | 0.24 | 0.75 |

Add this note under the table:

> Note. MAE and Pearson r use only the papers with a panel score: 6 of the 39 and 5 of the 20. Ranking AUC uses the 16 full-text papers. The calibrated AUC comes from leave-one-out, where each paper's line differs slightly; ESPA uses one line, which keeps the raw score's order.

**Find:** `With the prompt locked on 2026-10-22, ESPA ranked`
**Replace the whole paragraph with:**
> With the final prompt, fixed on 2026-10-22, ESPA ranked an approved paper above a Disapproved one 85% of the time (AUC 0.85 on 16 papers, against 0.80 for paper length alone), a margin too small to show that the score measures quality. Its scores were about 24 points below the panel’s, so most papers appeared as Disapproved. The trained calibration raises the scores toward the panel’s level, but it is not validated, and the score is shown as a rough estimate. The quoted strengths, weaknesses, and improvement plan are the main output. Next steps. First, papers collected after 2026-10-29 will be scored once, as the test set, under a rule fixed in advance. Second, the panel questionnaire will gather, in the panelists' own words, how they judge a title proposal, for a future pre-registered prompt test. The planned comparison of ESPA's weaknesses with the panel's written critiques (Liang et al., 2024) was not carried out.

## Visualization of Results

**Find:** `Figures A to C show the results of the versions in Table T2.`
**Replace the whole paragraph with:**
> Figures A to C show the results of the versions in Table T2. The earlier calibrated versions look best in Figure A, but Figure B shows that they reach that error only by giving about 93 to almost every paper, so they agree with the panel’s verdict least. The final prompt ranks papers in roughly the right order (Figure C), even though its raw scores sit about 24 points below the panel’s. Chapter IV shows the raw and calibrated scores of the final prompt, paper by paper.

## Confusion Matrices

**Find:** `Make one matrix for each version that is reported; two are shown here.`
**Replace that sentence with:**
> Two are shown here; Chapter IV compares the final prompt's raw and calibrated verdicts.

**Find:** `Table T6. Confusion matrix, V0 (Qwen 2.5 7B), n = ____ papers`
**Replace the caption and fill in the table as follows:**
> Table T6. Confusion matrix, V0 (Qwen 2.5 7B), n = 39 papers

| Panel verdict (rows) / ESPA verdict (columns) | Approved | Approved with Revisions | Disapproved | Total |
|---|---|---|---|---|
| Approved | 0 | 5 | 0 | 5 |
| Approved with Revisions | 0 | 0 | 1 | 1 |
| Disapproved | 0 | 4 | 29 | 33 |
| Total | 0 | 9 | 30 | 39 |

**Find:** `Table T7. Confusion matrix, locked prompt (Qwen 3.5 9B), n = ____ full-text papers`
**Replace the caption and fill in the table as follows:**
> Table T7. Confusion matrix, final prompt, raw score (Qwen 3.5 9B), n = 16 full-text papers

| Panel verdict (rows) / ESPA verdict (columns) | Approved | Approved with Revisions | Disapproved | Total |
|---|---|---|---|---|
| Approved | 0 | 1 | 4 | 5 |
| Approved with Revisions | 0 | 0 | 0 | 0 |
| Disapproved | 0 | 0 | 11 | 11 |
| Total | 0 | 1 | 15 | 16 |

**Find:** `How to fill and read it.`
**Replace the whole paragraph with:**
> How to read it. Verdict agreement is the sum of the three diagonal cells divided by n: 29 of 39 for V0 and 11 of 16 for the final prompt. Neither version gave Approved to any paper. In Table T7, 4 of the 5 papers the panel approved were called Disapproved, and the agreement comes mainly from the 11 Disapproved papers.

## Confidence and Trial Test

**Find:** `ESPA does not output a confidence value for its score, so none is claimed.`
**Replace that sentence with:**
> The language model does not output a confidence value for its score, and none is claimed for it. The trained calibration estimates a chance of passing from its fitted spread σ, which ESPA shows as the Likely, Uncertain or Unlikely label; that label is an untested estimate.

**Find:** `With only 39 papers, of which 6 have scores, the intervals are wide`
**Replace those words with:**
> With so few papers (39 for Qwen 2.5 7B, of which 6 have scores, and 20 for the final prompt, of which 5 have scores), the intervals are wide

**Find:** `The result is reported as “x of 5 papers received the same score in all 3 runs”.`
**Replace that sentence with:**
> On the GPU, 5 of 5 papers received the same score and verdict in all 3 runs. A CPU and a GPU can differ, as Chapter IV reports.

**Find:** `Table T8. Repeatability trial (same paper, three runs)`
**Fill in the table under that caption as follows:**

| Paper code | Run 1 score | Run 2 score | Run 3 score | Same score in all runs? | Same verdict in all runs? |
|---|---|---|---|---|---|
| 2026-IT-02 | 68 | 68 | 68 | Yes | Yes |
| 2026-IT-01 | 78 | 78 | 78 | Yes | Yes |
| 2026-CS-01 | 72 | 72 | 72 | Yes | Yes |
| 2026-IT-03 | 72 | 72 | 72 | Yes | Yes |
| 2026-IT-04 | 78 | 78 | 78 | Yes | Yes |

## Summary

**Find:** `This chapter described ESPA as one locally hosted model`
**Replace the whole paragraph with:**
> This chapter described ESPA as one locally hosted model (Qwen 3.5 9B through Ollama) that reads a concept paper box by box and gives one holistic score, quoted strengths and weaknesses, and an improvement plan, followed by a small calibration trained on past panel results, which converts that score to the panel's scale and decides the verdict shown. A two-step duplicate check (title check, then idea check) compares the paper with past CCS research. A persona chat and reviewer requests support students and faculty. The system was tested against Title Proposal panel ratings. Its scores did not match the panel’s; the calibration narrowed the gap but failed its pre-registered score rule, and fine-tuning the language model could not be trained on free hardware.

## Literature Cited

Add these in alphabetical order. Each was checked against its published source. Hu et al. (2022) and Liang et al. (2024) are already in the list.

**Find:** `Attali, Y., & Burstein, J. (2006).`
**Add after that entry:**
> Bates, S., Hastie, T., & Tibshirani, R. (2024). Cross-validation: What does it estimate and how well does it do it? *Journal of the American Statistical Association, 119*(546), 1434–1445. https://doi.org/10.1080/01621459.2023.2197686

**Add these where they fall in the alphabet:**
> Cameron, A. C., & Trivedi, P. K. (2022). *Microeconometrics using Stata: Vol. 2. Nonlinear models and causal inference methods* (2nd ed.). Stata Press.
>
> Dettmers, T., Pagnoni, A., Holtzman, A., & Zettlemoyer, L. (2023). QLoRA: Efficient finetuning of quantized LLMs. *Advances in Neural Information Processing Systems, 36*. https://arxiv.org/abs/2305.14314
>
> Kohavi, R. (1995). A study of cross-validation and bootstrap for accuracy estimation and model selection. *Proceedings of the 14th International Joint Conference on Artificial Intelligence*, 1137–1145.
>
> Stone, M. (1974). Cross-validatory choice and assessment of statistical predictions. *Journal of the Royal Statistical Society: Series B, 36*(2), 111–147.
>
> Tobin, J. (1958). Estimation of relationships for limited dependent variables. *Econometrica, 26*(1), 24–36.

---

# Also change these

Sentences in the preliminaries and Chapters I and II that contradict the trained calibration. The same point recurs several times, because Chapters I and II say that the model returns the verdict. It returns only the score; ESPA works out the verdict.

## Definition of Terms

**Find:** `used only to test ESPA.`
**Replace those words with:**
> used to test ESPA and to fit its trained calibration.

**Find:** `The categorical result assigned to a concept paper based on its final score:`
**Replace those words with:**
> The categorical result assigned to a concept paper based on its calibrated score:

## Introduction (Chapter I)

**Find:** `the way a panelist would and returns one holistic score, a verdict, quoted strengths`
**Replace those words with:**
> the way a panelist would and returns one holistic score, quoted strengths

## Research Framework (Chapter I)

**Find:** `The model reads the whole concept paper and returns one holistic score, a verdict, quoted strengths`
**Replace those words with:**
> The model reads the whole concept paper and returns one holistic score, quoted strengths

**Find:** `Holistic Scoring: The system uses the single overall score given by the AI, unadjusted, mapped to the Rating Sheet bands.`
**Replace with:**
> Holistic Scoring: The system takes the single overall score given by the AI, converts it with a calibration trained on past panel results, and maps the calibrated score to the Rating Sheet bands.

**Find:** `Translating the numerical score into an institutional verdict`
**Replace those words with:**
> Translating the calibrated score into an institutional verdict

**Find:** `The model returns one holistic score, a verdict, quoted strengths and weaknesses, and an improvement plan.`
This sentence occurs twice. Change the first one, under the Conceptual Framework (Figure 2), to the text below. The second is in the Scope, in the next section.
> The model returns one holistic score, quoted strengths and weaknesses, and an improvement plan. A trained calibration then converts the score to the panel's scale.

**Find:** `Based on the total score out of 100, the system maps the result`
**Replace those words with:**
> Based on the calibrated score out of 100, the system maps the result

## Scope and Limitations (Chapter I)

**Find:** `No separate fine-tuned models, Flask service, or score fusion is used.`
**Replace that sentence and remove ", a verdict" from the sentence before it:**
> A small calibration trained on past panel results converts the model's score to the panel's scale. The language model is not fine-tuned, and no Flask service or score fusion is used.

## Chapter II

**Find:** `No training or fine-tuning workload, because the model is used as delivered, guided by prompts.`
**Replace with:**
> No training or fine-tuning of the language model, which is used as delivered, guided by prompts. The only trained part of ESPA is a small calibration of its score.

**Find:** `It then returns one JSON object with a holistic score, a verdict, quoted strengths`
**Replace those words with:**
> It then returns one JSON object with a holistic score, quoted strengths

**Find:** `Qwen 3.5 9B returns the holistic score, verdict, quoted strengths`
**Replace those words with:**
> Qwen 3.5 9B returns the holistic score, quoted strengths

**Find:** `returns one JSON object with a holistic score, a verdict, quoted strengths and weaknesses, and an improvement plan, in a single pass.`
**Replace those words with:**
> returns one JSON object with a holistic score, quoted strengths and weaknesses, and an improvement plan, in a single pass.

**Find:** `and map the score to a verdict.`
**Replace those words with:**
> and pass the score on to the calibration, which decides the verdict.

**Find:** `returns a fixed-schema JSON object with one holistic score, a verdict, weaknesses`
**Replace those words with:**
> returns a fixed-schema JSON object with one holistic score, weaknesses

**Find:** `Unlike the fine-tuned models in the Tsinghua study, ESPA uses one local LLM (Qwen 3.5 9B) guided by prompts.`
**Add after that sentence:**
> ESPA did attempt to fine-tune its model on the panel's results, but this could not be trained on free hardware (see Chapter IV).

## One decision for you

**Find:** `the response latency and RAM usage of the single-model pipeline on a CPU-only laptop`
**Find:** `resource utilization (CPU/RAM) of the single-model pipeline on a CPU-only laptop`

Research Question 5 and an objective both promise a measurement on a CPU-only laptop, but Chapter IV measured a desktop CPU and a GPU, and says so. There are two ways to fix this: run `npm run performance` on the 16 GB laptop and add the result to Chapter IV, or reword both. No replacement is given here, because changing a research question or an objective is your decision.
