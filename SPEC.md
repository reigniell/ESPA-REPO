# Spec: ESPA rebuild (Title Proposal scope)

Status: **approved 2026-10-19**, amended 2026-10-19 (persona chat added). Last updated 2026-10-27. Target: working system by ~2026-11-03.

## Objective

Rebuild ESPA from scratch. Students submit a **concept paper** for Title Proposal. ESPA (Qwen 3.5 9B via Ollama, running locally; Qwen 2.5 7B until 2026-10-22) returns a score, a verdict and feedback, and warns when the topic duplicates past CCS research. Faculty see the submissions students ask them to review, and admins see every submission, from any computer on the LAN. Students can also brainstorm with three chat personas that mirror the thesis roles in the Undergraduate Thesis course.

Users: students (BSIT, BSCS, MIT), faculty panelists, admins. Experts will consult on the system before the final defense, mostly about how the AI works, so the AI pipeline must be explainable in a few honest steps.

The old app (`~/Projects/ESPA/ESPA`) is a reference for the **visual style** and a handful of proven functions. No code is copied over wholesale.

### User stories

- As a **student**, I register, write my concept paper section by section, submit it, and see ESPA's score, verdict, strengths and weaknesses, improvement plan and any duplicate warnings. I can revise and resubmit, and I see the history.
- As a **student**, I brainstorm a topic or title with the Research Adviser, the ML/Systems Expert or the Academic Editor, either from a rough idea or about a proposal I've started, and come back to the conversation later.
- As a **student**, I ask faculty members to review my concept paper, picking them the way GitHub requests reviewers (added 2026-10-22, at the client's request).
- As a **faculty member**, I see only the proposals students asked me to review (decided 2026-10-22, client's request), open one, read ESPA's evaluation, and record my own score, verdict and comments.
- As an **admin**, I manage users (create faculty and admin accounts), see all proposals, and import the past CCS research list.

### Capabilities

One spec, not one per module: the modules are small and share one database.

| Module | Responsibility | Depends on |
|---|---|---|
| `auth` | Accounts, roles, sessions | — |
| `proposals` | Concept papers, revisions, faculty reviews | auth |
| `similarity` | Matching against past CCS research: titles (Jaccard) and title + abstract (word overlap, picks studies for the LLM's idea check) | auth (types) |
| `evaluation` | Quality gate, LLM scoring, verdict | similarity |
| `admin` | Users, overview, past research import | auth, proposals, similarity |
| `chat` | Persona chat: conversations, persona prompts, streamed replies | proposals, similarity |
| `frontend` | React UI | all of the above |

Build order: auth → proposals → similarity → evaluation → admin, with `frontend` screens built alongside each.

## The AI pipeline (what we tell the experts)

1. **Quality gate.** Reject if fewer than 80 words or fewer than 2 non-empty sections (HTTP 422). No LLM call.
2. **Title check.** Jaccard similarity of the title against every past CCS study's title. Matches above a threshold become warnings, with the similarity percentage shown.
3. **Idea check.** The 3 past studies whose title and abstract share the most words with the proposal's title, topic, technical description, problem and objectives go to the LLM with their abstracts. It judges whether the proposal is the same idea; overlaps become warnings with a severity. This catches a known idea under a new title, which step 2 misses.
4. **Holistic scoring.** One LLM call with the program's focus (BSCS / BSIT / MIT), the title matches from step 2, and the concept paper. The idea check's findings (step 3) are shown to the student as warnings but are not given to the scoring call, as in V0. The prompt lists the Rating Sheet criteria (Topic Alignment, Novelty, Purpose, RRL/System, Feasibility) as what to consider, the same way a panelist does, but **does not score them separately**. It returns JSON with one final score (0–100), strengths and weaknesses (each with a quote from the paper as evidence), and an improvement plan. Temperature 0.
5. **Parse.** Validate the JSON. On failure, retry once; if that also fails, return an error. **ESPA never invents a fallback score.**
6. **Verdict.** Map the final score using the Rating Sheet bands (scores are whole numbers):

| Verdict | Score | Meaning (from the Rating Sheet) |
|---|---|---|
| Approved | 86–100 | Minor revisions are necessary, but they don't have to be presented to and checked by all panelists. |
| Approved with Revisions | 75–85 | Major revisions must be incorporated in the final copy of the revised Project Proposal summary and checked by the panelists. |
| Disapproved | below 75 | The proponents failed to propose a researchable or scholarly Thesis/Capstone Project. |

The Rating Sheet says "below 70" for Disapproved, which leaves 70–74 uncovered; ESPA uses below 75 (decided 2026-10-19). The verdict meanings also go into the prompt, so the LLM knows what each band means.

**Scores are uncalibrated until validated (decided 2026-10-19).** Without panel ratings, the prompt is not tuned toward any score distribution, and no rules adjust the model's score (for example, capping it when the model reports a critical weakness). The model's score and its weakness severities are stored as returned, so the evaluation script can later test such rules against real panel scores. Until then the UI labels every score "ESPA's estimate, not yet validated against panel ratings". *Superseded 2026-10-29 by "Calibrated score": the score shown is calibrated when read; the database keeps Qwen's raw score.*

Why holistic: panelists write only a final score and a verdict, never per-criterion scores, so a final score is the only thing that can be checked against the panel.

Thresholds live in `backend/modules/evaluation/rubric.ts`. Changing them from a UI is out of scope.

## Alignment with the panel (evaluation script built 2026-10-20; the improvement methods are planned)

The thesis goal is scores that match the CCS panel. This section is the plan for measuring that and improving it once the client provides the rated papers (decided 2026-10-19). Nothing here is tuned on the sample data. Samples only check that the code runs.

**Rated papers.** Two CSVs linked by `paper_id` (templates in `datasets/to_collect/`, explained in `datasets/README.md`): `concept_papers.csv` (one row per paper: program, year, one column per box of the concept paper form) and `panel_ratings.csv` (one row per panelist per paper: the panelist's surname, final score, verdict, written comments; the filled-in workbook therefore stays private and out of git). Individual scores and comments are required, not just the panel's average: the comments explain why a paper lost points, and the individual scores show each panelist's strictness.

**Minimum size (decided 2026-10-20).** At least **50 papers**, with at least 8–10 Disapproved and 8–10 Approved, and at least 2 panelists' scores on at least 20 papers. About 30 papers can only measure untuned ESPA, with wide uncertainty (a correlation of 0.6 from 30 papers is plausibly anywhere from 0.3 to 0.8); 50 is the minimum to also improve and fairly test it. Per-program results need about 20 papers per program.

**Measure first: the evaluation script** (`npm run evaluate -- datasets/rated_papers_2025.xlsx`, `backend/evaluate.ts`). It runs ESPA on rated papers and reports, each with a 95% bootstrap confidence interval:

| Metric | What it says |
|---|---|
| MAE | Average gap in points between ESPA and the panel |
| Pearson r | Whether ESPA ranks papers the way the panel does |
| Quadratic weighted kappa (QWK) | Agreement with partial credit for near misses; the standard metric in automated essay scoring |
| Verdict agreement | How often ESPA lands in the panel's band |

**Verdict-only papers (decided 2026-10-20).** Disapproved papers have no score on the Rating Sheet, so they are recorded with the verdict and a blank score (panelist `panel` when the comments can't be tied to one panelist). They are never given a guessed score: any fixed number (70, 74…) would reward ESPA for landing near it and distort the correlations. They count in **verdict agreement**, and in a one-sided check that ESPA scored them **below 75**. MAE, Pearson r, QWK, the ICC and the mean-score baseline use only papers with a score. Report how many papers of each kind went into each number. A calibration formula is fitted on scored papers only, then checked on the verdict-only ones.

Two reference points make the numbers meaningful: **panelist-to-panelist agreement** (MAE between panelists and the intraclass correlation, ICC), which is the realistic best ESPA can reach, and a **baseline** that always predicts the panel's mean score, which ESPA must beat.

**Rules that keep the result valid.**
1. **Don't tune on the papers you report.** With about 100 papers or more: before looking at any results, randomly set aside 20–30% as a test set; make every prompt change, example choice, rubric rewrite and formula fit on the rest (using leave-one-out); score the test set **once**, at the end, and report that. With fewer papers, a test set is too small to mean much, so instead: fix the list of versions to compare **before** seeing results (untuned, + rubric rewrite, + examples, + calibration), evaluate every version with leave-one-out on all papers, and report all of them, not just the best.
2. **No leakage.** A paper is never its own few-shot example, and the rubric rewrite uses only comments on papers outside the test set.
3. **Keep the calibration formula small.** About 10–20 papers per input, so 2–4 inputs for 30–50 papers.
4. **Lock the model version** and report it: Qwen 3.5 9B from 2026-10-22 (V0–V3 and the first comparison pilot used Qwen 2.5 7B). Results hold for that model and prompt only.

**Versions to compare (fixed 2026-10-20, before the first full run's results).** Under rule 1 (fewer than about 100 papers), these are the only versions in the main comparison, each evaluated with leave-one-out on all rated papers, and **all are reported**, whichever wins. Results for 3 papers (2025-CS-01, 2025-CS-05, 2025-CS-17) were seen before this list was fixed; say so in the thesis.

| Version | What changes | Extra LLM runs |
|---|---|---|
| **V0** | The untuned pipeline as of commit `b888106` | — |
| **V0 + calibration** | V0's scores mapped by `final = a × raw + b`, least squares on the scored papers, fitted leave-one-out | None (arithmetic on V0) |
| **V1** | V0 + the 2 rated papers most similar to the one being scored (word overlap, as in the idea check), each with its panel average or "Disapproved, no score" and the panel's comments. Never the paper itself | All papers |
| **V2** | V1 + probability-weighted score (see below) | All papers |
| **V3** | V2 + calibration, as above | None (arithmetic on V2) |

- **Probability-weighted score (V2).** G-Eval's method: instead of the single score Qwen writes, use the score expected from its probabilities. Checked on Ollama 0.40.6: `logprobs` with `top_logprobs` works with the JSON schema. Qwen writes a score digit by digit, so one call gives the full distribution only for the tens digit; V2 is `Σ p(d) × 10d` over the tens digits plus the units digit Qwen wrote, with the probabilities rescaled over digit tokens (Ollama reports them before the JSON schema is applied). If this proves unreliable, the fallback is averaging 5 runs at temperature 0.7, decided before running V2.
- **Calibration inputs.** Raw score only. A second input (number of critical plus major weaknesses) is allowed only once there are at least 30 scored papers (Riley et al. 2020), and then as a separate, reported version.
- **Primary metrics, declared now:** verdict agreement (all papers) and MAE (scored papers). QWK, Pearson r and the rest are secondary. A version counts as better only if a primary metric improves beyond the overlap of the 95% confidence intervals; otherwise it is reported as "no clear difference".
- **Exploratory, not in the main comparison:** the rubric rewrite (preprint-backed only) and any per-panelist offsets. If tried, they are reported separately and labelled exploratory.

**Comparison pilot (fixed 2026-10-22, before running).** V0–V3 showed Qwen gives the same written score (78) to papers the panel rated 90–97.5 and to papers it Disapproved, so no score map can separate them (`reports/Small LLM score calibration methods.md`, step 1). The pilot tests the one evidence-backed alternative: asking which of two papers is stronger instead of asking for a number (Liusie et al., EACL 2024; Shibata & Miyamura, EMNLP 2025; Poudel et al., AIME-Con 2026). `npm run compare-pilot -- datasets/rated_papers_2025.xlsx` asks 10 fixed pairs of rated papers (listed in `backend/compare-pilot.ts`), each in both orders (Zheng et al. 2023): 6 approved papers against full-text Disapproved papers, and 4 scored pairs at least 5 points apart. None of the new scored papers (2026-CS-NN, 2026-IT-NN) are used; they stay held out.
- **Pass:** the higher-rated paper is chosen in **at least 15 of the 20 answers**, and **at most 3 of the 10 pairs** change winner when the order is swapped (LCES measured ~22% flips for Llama-3.1-8B, where comparison worked, and 43–51% for Mistral-7B, where it didn't).
- **If it passes:** build Poudel-style placement (each paper compared with ~6 rated papers across the range, both orders), with 2 of the new scored papers as references in the 75–85 gap and the rest as the test set. **If it fails:** ESPA is reported as a pass/fail screen with quoted reasons, and all new scored papers are the test set.
- **Result (2026-10-22): FAIL.** Qwen 2.5 7B chose the paper shown first in 20 of 20 answers (10 of 10 pairs flipped; 10 of 20 right, chance level). Its reasons described both papers correctly, then argued for whichever came first.

**Model change: Qwen 3.5 9B (fixed 2026-10-22, before running).** The client's laptop has 16 GB of RAM, which rules out the larger models that judge better (MoE models of 14–24 GB). Of the models that fit, `qwen3.5:9b` (Apache 2.0, March 2026, 6.6–7.6 GB) reports the strongest reasoning and instruction-following scores on its model card (MMLU-Pro 82.5 and IFEval 91.5, against 56.3 and 71.2 for Qwen 2.5 7B; vendor figures, likely with thinking on). It runs with thinking off (`think: false`), since hidden reasoning would multiply CPU time. No study has tested it as a judge, so it is checked here, unchanged code and prompts, against the same bars:
- **Runs:** V0 on all 39 rated papers, and the comparison pilot with the same pairs and pass rule. Results are saved per model (`datasets/results/rated_papers_2025.<version>.<model>.json`) and reported next to Qwen 2.5 7B's.
- **Length baseline (new in the report):** pass/fail from paper length alone, with the cutoff fitted leave-one-out. Qwen 2.5 7B ties it: 34 of 39 overall, 12 of 16 on the full-text papers. A model that can't beat it on the full-text papers isn't shown to judge quality.
- **Kept if** its V0 pass/fail on the full-text papers is at least as good as Qwen 2.5 7B's (12 of 16); otherwise ESPA goes back to Qwen 2.5 7B. If the pilot passes, the comparison method is built on it; if not, the two-step score (pass/fail plus one offset) is locked.

**Reworded scoring prompt (exploratory, 2026-10-22).** The original prompt defined a "major" weakness as one "a panelist would require … to be fixed and checked again", which is the Rating Sheet's own definition of Approved with Revisions, so a single major weakness ruled out Approved: Qwen 2.5 7B never scored above 82 in 117 runs, and Qwen 3.5 9B gave papers the panel scored 95 and 95.5 a 62 and a 68. `prompts/evaluation.md` now defines severity by how serious a problem is and says a sound paper with weaknesses the students can fix is Approved. It is reported as a separate, exploratory version (`npm run evaluate -- datasets/rated_papers_2025.xlsx v0 reworded`), on the rated papers only, with the same metrics and the length baseline: does a strong paper reach 86 or more while the Disapproved papers stay below 75?
- **Quick check first (fixed before running):** 10 full-text papers instead of all 39, to save time: all 5 approved (2025-CS-01, 05, 08, 16, 03) and 5 Disapproved, being the three Qwen 3.5 gave 68 under the old prompt, the highest of the Disapproved (2025-CS-23, 06, 13), the one Qwen 2.5 gave 78 (2025-CS-10), and one it gave 42 (2025-CS-07), to check a clearly weak paper stays low. Worth a full run if at least 3 of the 5 approved papers reach 75 or more (at least one reaching 86) and at most 1 of the 5 Disapproved papers does. The old-prompt V0 run was stopped after 20 papers (all 16 full-text ones) to make time for this.
- **Result: FAIL.** Every paper but one scored 78 or 82: the 5 approved papers 78–82 (none reached 86) and 4 of the 5 Disapproved 72–82. Pass/fail 6 of 10, the same as the length baseline. Saying "be forgiving" made Qwen forgiving of everything.

**Panel-based band descriptions (exploratory, fixed 2026-10-22, before running).** The panel's comments show it decides the band on the *problem*, not on how many weaknesses a paper has: 2026-CS-01 drew 10 major technical critiques and still averaged 83. The 2025 Disapproved comments ("what for?", "tech gap?", "datasets?", "Did you consult the municipal agriculturist?", "Pila already has solar", "Pang IT") all question whether the problem is real, specific, checked with the people who have it, unsolved, and in the right program; the 2026 papers scored 75–85 are real problems with gaps in the plan; the two scored 88 are concrete plans for a named client's described process. Step 4 of `prompts/evaluation.md` now describes each band in those terms instead of tying the band to weakness severity. One change; the rest of the prompt is unchanged. Rubrics that describe each score level concretely are the basis of Prometheus (Kim et al., ICLR 2024; Prometheus 2, EMNLP 2024).
- **Papers:** the same 10 from the quick check above, plus 7 of the 2026 papers (`datasets/final/rated_papers_2026_*.csv`, built from the folders with the panel critiques pasted into 2026-CS-01 and 03 cut out). Left out: 2026-CS-02 (a finished thesis with results, not a concept paper) and 2026-CS-04 (~16,000 tokens, over the 12,288-token context, and it includes post-defense validation results). The 2026 papers are no longer held out: the developer decided on 2026-10-22 to use them for development, since more papers will arrive; the final test set will be papers collected after the method is locked.
- **Pass:** on the 10 rated papers, at least 3 of 5 approved reach 75 (at least one 86) and at most 1 of 5 Disapproved does (as above); and on the 2026 papers, ESPA's band matches the panel's for at least 4 of the 7, with 2026-IT-04 below 75.
- Run: `npm run evaluate -- datasets/rated_papers_2025.xlsx v0 bands --papers=<the 10>` and `npm run evaluate -- datasets/final/rated_papers_2026 v0 bands`.
- **Result: FAIL.** 2026 papers: six scored 78 and the Disapproved 2026-IT-04 scored 82, the highest; the two the panel approved at 88 got 78. Rated papers (stopped after 3 of 10, since the result could not change): 2025-CS-01 (panel 95.5) 72, CS-05 (95) 78, CS-08 (97.5) 78. **The 2026 pass rule was too weak:** "band matches for 4 of 7" is met by answering 78 for every paper, since 4 of the 7 are Approved with Revisions (corrected 2026-10-23; it said 5); like pass/fail, it should have required beating that constant baseline. Pass/fail "6 of 7" means nothing for the same reason (only one paper failed).

**Scoring locked (2026-10-22).** Across the original, "forgiving" and band-description prompts, and Qwen 2.5 7B and Qwen 3.5 9B, ESPA gives almost every full paper 62–82 whatever the panel decided, and no version beats the length-only baseline. Prompt wording has reached its limit on this hardware; the remaining routes are out of scope (a larger model doesn't fit a 16 GB laptop, fine-tuning or calibration needs hundreds of rated papers, cloud models need DPO approval, a checklist formula needs invented weights). `prompts/evaluation.md` is locked at the **original wording** (restored 2026-10-22, identical to the prompt built before commit e60e96b). It was first locked at the band-description version, but comparing the versions on the full-text rated papers showed the original is the only one that separates papers: ranking AUC (approved scored above Disapproved) 0.85 on 16 papers (paper length alone: 0.80), score SD 10.4 points, 5 distinct scores; on the same 10 quick-check papers 0.74 against the "forgiving" version's 0.66 (length 0.64), whose SD was 2.8 with 3 distinct scores; the band-description version ranked the 7 new papers worse than chance (the Disapproved one highest). A synthetic paper written to be excellent also scored only 82 under the band-description version. The original's problem is its level (about 20–30 points below the panel: 24.4 on average on the 5 scored papers with Qwen 3.5 9B, against 16.7 for Qwen 2.5 7B's V0; so most papers show as Disapproved), not its order; the rewordings fixed the level by flattening every score to 78–82, losing the order. Even the original only edges past paper length on 16 papers, so the score is not validated under any version. The results page keeps the score at the top (the developer prefers it there) with a note to treat it as a rough indication and the feedback as the main result. Next: measure the feedback against the panel's own critiques. Papers that arrive after this lock are scored once, as the test set.

**Chapter 4 trials (fixed 2026-10-27, before running).** Four measurements the manuscript's testing plan (Table T1) needs and that no earlier run produced. Model `qwen3.5:9b`, thinking off; the scoring prompt is the locked V0 wording; nothing is tuned and every result is reported. Past research for every run is `datasets/final/past_research_2026.csv` only (53 theses), loaded into an in-memory database for each run, never the dev database. The trial batch and duplicate test run on a Google Colab GPU (`scripts/colab_trials.ipynb`, added 2026-10-27, before any run): the development PC's CPU (Ryzen 5 5600G, Ollama on CPU only) reached 90 °C+ on the first batch. Same model and quantization (Ollama `qwen3.5:9b`), prompt, settings and code; GPU arithmetic can differ slightly from CPU, so repeatability is reported as measured on the GPU, and latency is reported for both (the CPU figures from earlier runs on the development PC). The theses and papers go only to that Colab machine, never to an AI service.

- **Trial batch (repeatability, quotes, program awareness).** Papers: 2026-IT-02 (panel 88.0) and 2026-IT-01 (87.8), Approved; 2026-CS-01 (83.3) and 2026-IT-03 (84.4), Approved with Revisions; 2026-IT-04, Disapproved. Each is evaluated 3 times under its own program, and once under each of the other two programs (25 runs). Every run's full result is saved.
  - *Repeatability:* passes if every paper gets the same score in all 3 own-program runs (temperature 0). Verdicts reported too.
  - *Quotes:* the share of non-empty quotes that ESPA found in the paper (`evidenceFound`), over all 25 runs and per paper. Report only.
  - *Program awareness:* score and verdict per program, and every weakness coded by a person as BSCS-focus, BSIT-focus, MIT-focus or general, shown in random order without its program. Awareness shows as weaknesses from runs under program X being coded X more often than weaknesses from runs under the other programs. Report only. A published source for blind coding must be added to the sources table before this goes in the manuscript; without one it is reported as a descriptive check. **Dropped 2026-10-27, before any coding:** the developer chose not to do the blind coding, so program awareness is reported from the score and verdict table only, as descriptive, with its confound (every trial paper scored highest under BSIT, including the BSCS one, so a more lenient BSIT focus can't be told apart from awareness); RQ2 is reported as not established.
- **Duplicate test.** Cases go to the title check and the idea check (`checkDuplicates`), not the scoring call. Four types, about 10 each where available:
  - *own thesis:* a real 2025 concept paper, all its boxes, against the 2026 thesis it became (2025-CS-01 → 2026-CS4B-05, 2025-CS-03 → 2026-CS4B-07, 2025-49 → 2026-IT4E-EW05, plus any pair a person finds on the pair-check sheet). Passes if either check flags that thesis (title 40% or more, or idea check medium or high);
  - *exact:* a thesis title and abstract copied as is. The 10 are the first 10 codes when the 53 are sorted by SHA-256 of `<code>ch4-2026-10-27`. Passes if the title check flags it (40% or more) and the idea check says high;
  - *paraphrase:* a thesis's idea rewritten by a person without AI (new title, 3–5 sentences). Passes if the idea check flags the right thesis medium or high;
  - *unrelated:* the remaining real concept papers (2025 rated papers and 2026) that a person confirms match no thesis. Passes if neither check gives any warning.
  - Recorded per case: the title check's hit and percentage, whether the expected thesis made the shortlist of 3, the model's severity for it, and warnings about any other thesis. Reported as counts per type ("8 of 10"), with every miss and its cause (not shortlisted, or shortlisted and the model said no). The idea check runs as built, including the duplicate prompt's inconsistency ("similar approach" vs "medium = same problem, different approach"), which is reported as a limitation.
- **Feedback against the panel's critiques.** Does ESPA's feedback raise what the panel raised, more than another paper's feedback does? Method and control from Liang et al. (2024, *NEJM AI*; sources table). Papers: every rated paper whose panel critiques were recorded: 2026-CS-01 (10 major critiques with recommendations, pasted into `CP.docx`) and 2026-CS-03 (16 critiques by area, a table in `CP.docx`); 2025-CS-17, 18, 20 and 21 (short margin notes); and 2025-CS-01 if its scanned Summary of Recommendations is typed up. One run each under its own program, with the full result saved (2026-CS-01 reuses its first trial-batch run).
  1. *Critique list, written first.* A person lists each paper's distinct critiques from the panel's own text, one point per line, before seeing any ESPA output; margin notes in Filipino or shorthand are written out as the point they make ("what for?" → "the purpose of the system is unclear").
  2. *Matching, blind.* For each critique, the person sees one feedback list (ESPA's weaknesses and improvement steps) without knowing which paper it came from, and marks whether any item raises the same point. Each critique is matched twice, in random order: against its own paper's feedback, and against the control paper's.
  3. *Control:* the next paper in this fixed order, wrapping round: 2026-CS-01, 2026-CS-03, 2025-CS-01, 2025-CS-17, 2025-CS-18, 2025-CS-20, 2025-CS-21 (2025-CS-01 is skipped if it has no critique list).
  4. *Measure:* the share of critiques raised by the own paper's feedback and by the control's, overall and per paper, as counts. Report only. ESPA's feedback is described as raising the panel's critiques only if the own-paper share is above the control share; with about 40 critiques no significance is claimed.
  - **Dropped 2026-10-27, before any critique list was written:** the developer chose not to do it. The 6 feedback runs stay saved in the trial results. Chapter 4 makes no claim that the feedback matches the panel; feedback accuracy is reported as not tested.
  - *Threats to report:* 2026-CS-01's critique opens with "Below is a more technical, constructive, and panel-level version of the comments", so it was likely polished with an AI chatbot, which may favour LLM-style feedback; the 2025 critiques are brief notes on Disapproved papers; one person does both the critique lists and the matching.
- **User acceptance.** A 5-point Likert survey of panelists and students after using ESPA, on the manuscript's dimensions (perceived accuracy, explainability, AI chat utility) and the duplicate warnings; mean, SD and n per item. Report only; if it can't be run before the write-up, Chapter 4 says so.

**Panel-persona prompt (fixed 2026-10-28, before running).** The locked prompt describes the Rating Sheet, not how the panel judges: it found a major weakness in all 31 trial evaluations, and a major weakness rules out Approved, so no Qwen 3.5 run has scored 86 or more (a sample paper written to be excellent stayed at 82). `prompts/evaluation-panel.md` (with "panel" sections in `prompts/focus.md`) describes the panel's judgement instead: a skim of the idea and a SMART check; critical or major only for an idea done before, too generic, not achievable (no data, or too big for two semesters) or clearly outdated; writing and formatting minor; strengths for a dataset in hand, a clearly doable plan, a real contribution, SDG alignment (never a missing item) and up-to-date technology; separate expectations for the BSIT Capstone Project (a named client's process, a modern feature, user evaluation such as ISO 25010) and the BSCS Undergraduate Thesis (a research problem, a named method, a dataset, accuracy or F1); MIT keeps its one-line focus. **Source: the developer's observations of the panel plus patterns in the 2026 past theses** (`docs/intent/panel-persona-scoring.md`), not the panel's own written rule; reported that way. Everything else is the locked V0 pipeline: `qwen3.5:9b`, thinking off, no examples, no calibration. One attempt, nothing tuned, every result reported.
- **Papers (23):** the 16 full-text 2025 papers, the same ones behind the locked prompt's AUC of 0.85 (approved: 2025-CS-01, 03, 05, 08, 16; Disapproved: 2025-CS-06, 07, 09, 10, 13, 14, 17, 18, 20, 21, 23), and the 7 papers in `datasets/final/rated_papers_2026` (approved: 2026-IT-01, 02; Approved with Revisions: 4; Disapproved: 2026-IT-04).
- **Run:** `npm run evaluate -- datasets/rated_papers_2025.xlsx v0 panel --papers=2025-CS-01,2025-CS-03,2025-CS-05,2025-CS-08,2025-CS-16,2025-CS-06,2025-CS-07,2025-CS-09,2025-CS-10,2025-CS-13,2025-CS-14,2025-CS-17,2025-CS-18,2025-CS-20,2025-CS-21,2025-CS-23` and `npm run evaluate -- datasets/final/rated_papers_2026 v0 panel`, on a Colab GPU (`scripts/colab_panel.ipynb`, same model, code and prompt). Past research for the duplicate check is `datasets/final/past_research_2026.csv` only (53 theses), as in the Chapter 4 trials; the locked prompt's AUC of 0.85 was measured with the development database's past research, so a few papers' similar-title lists may differ. Results: `datasets/results/<workbook>.v0.qwen3.5-9b.panel.json`.
- **Pass, all three:**
  1. at least one of the 7 approved papers scores **86 or more**;
  2. none of the 12 Disapproved papers scores **75 or more**;
  3. on the 16 full-text 2025 papers, ranking AUC (approved above Disapproved, ties half; the report's "Ranking AUC, original files only" line) is **at least 0.85 and above paper length's** on the same papers (0.80).
  Rules 1 and 2 together can't be met by any constant score, the flaw of the band-description test's pass rule. The 2026 papers' AUC (6 passed, 1 failed), MAE and verdict agreement are reported but not judged.
- **If it passes:** `prompts/evaluation-panel.md` replaces the locked wording in the app, the change is described in Chapter 4 with this result and its secondhand source, and papers collected afterwards are scored once as the test set. **If it fails:** the locked prompt stays, and the result is reported as another prompt attempt that did not move the score.
- **Result (2026-10-28, Colab T4, Ollama 0.40.12): FAIL, rules 1 and 2.** (1) The highest score among the 7 approved papers was 78 (2025-CS-16 and 2026-IT-02); none reached 86. (2) The Disapproved 2026-IT-04 scored 78, tied for the highest of all 7 papers from 2026; the 11 Disapproved 2025 papers stayed at 62–72. (3) Passed: ranking AUC 0.89 on the 16 full-text 2025 papers (locked prompt 0.85, length 0.80); with 5 approved and 11 Disapproved papers that is about two pairs changing order. Pass/fail tied length on 2025 (12 of 16) and lost to it on 2026 (2 of 7 against 6 of 7); 2026 AUC 0.17, the same as length. Scores were 62, 68, 72 or 78 only: across every saved Qwen 3.5 run, under every prompt, the model has written only 42, 62, 68, 72, 78 and 82, and a reworded prompt shifts which of those it defaults to rather than how it ranks papers. The locked prompt stays. Results: `datasets/results/rated_papers_2025.v0.qwen3.5-9b.panel.json` and `panel.report-2025.txt` / `panel.report-2026.txt` (the 2026 per-paper scores are in its report).
- **Removed after the result (2026-10-28):** the prompt file, the `panel` label in the evaluation script, the ranking AUC line in its report, the app setting for trying the prompt and the Colab notebook were not kept. The prompt's exact wording is in `docs/intent/panel-persona-scoring.md` (appendix). The run commands above are the record of what was run: on main the label `panel` is only a name and scores with the locked prompt, so don't rerun them into the saved `.panel.json` file. The code commit in `panel.environment.txt` (a1dce8b) was on the deleted branch; it was main plus the switch to this prompt.

**Trained calibration (fixed 2026-10-29, before running).** A thesis adviser (the System Expert) asked that ESPA include a model trained on the project's data. Fine-tuning Qwen needs hundreds of rated papers and a GPU larger than free Colab's (`docs/decisions/002-no-fine-tuned-models.md`), so the trained model is a calibration step after Qwen: a censored linear regression (Tobit; Tobin 1958; Cameron & Trivedi 2022) that maps Qwen's raw score to the panel's scale, fitted by maximum likelihood on the panel's real results. It answers the earlier calibration's flaw (V0+cal used only the 6 scored papers, all 85–98, and predicted ~93 for everything): a Disapproved paper has no panel score, but the model still learns from it as "the panel's score was below 75". Qwen, its prompt and its feedback are unchanged; only the score shown, and the verdict band it falls in, would change.
- **Model:** panel score = a × Qwen score + b + noise with standard deviation σ. A scored paper contributes the normal density of its panel average; a Disapproved paper the probability that the line falls below 75. a, b and σ are fitted by maximum likelihood; the calibrated score is a × Qwen score + b, rounded and kept within 0–100. One input only: 23 papers can't support more, and every input added is one more thing that can memorise them. Because the map only moves and stretches Qwen's scores, it can change their level but not their order: papers Qwen ties stay tied, and the ranking AUC is Qwen's own (0.85 on the 16 full-text 2025 papers).
- **Papers (23, 11 scored and 12 Disapproved):** the 16 full-text 2025 papers (scored: 2025-CS-01 95.5, 03 92.0, 05 95.0, 08 97.5, 16 90.0; Disapproved: 2025-CS-06, 07, 09, 10, 13, 14, 17, 18, 20, 21, 23) and the 7 papers from 2026 (scored: 2026-CS-01 83.3, CS-03 84.0, CS-05 75.0, IT-01 87.8, IT-02 88.0, IT-03 84.4; Disapproved: 2026-IT-04). Panel score = the average of its panelists.
- **Qwen's raw scores:** the locked V0 prompt, `qwen3.5:9b`, thinking off. 2025: the saved `datasets/results/rated_papers_2025.v0.qwen3.5-9b.json`. 2026: a new run, `npm run evaluate -- datasets/final/rated_papers_2026 v0`, on a Colab GPU (`scripts/colab_calibration.ipynb`; corrected 2026-10-29, before any run, from "the development PC"), with past research the 184 theses of `datasets/samples/past_research.csv` only: the development database held just those when the 2025 file was scored (2026-10-22; the 53 theses from 2026 were added on 2026-10-27), and leaving the 2026 theses out keeps the 2026 papers from being checked against their own later theses. The 2025 scores come from the development PC's CPU and the 2026 ones from a GPU; GPU arithmetic can differ slightly. Six of the 7 papers were already scored under the locked prompt in the Chapter 4 trials (on Colab, with only the 53 theses as past research), so their raw scores are largely known; the calibration has not been fitted on any of them.
- **Test (leave-one-out, Stone 1974; Bates, Hastie & Tibshirani 2024):** each of the 23 papers is calibrated by a line fitted on the other 22, so no paper's own result is used to calibrate it. Run: `npm run calibrate` (`backend/calibrate.ts`); it prints both rules and saves the result to `datasets/results/calibration.tobit.json`.
- **Pass, both:**
  1. **Pass/fail** (calibrated score 75 or more = pass): more of the 23 right than paper length alone (the report's leave-one-out length cutoff) and more than the majority answer (12 of 23, "always fail").
  2. **Score gap** on the 11 scored papers: mean absolute error below the leave-one-out panel mean's (each paper predicted by the average of the other 10 scored papers).
  A constant score can't pass both: below 75 it ties the majority answer at best, and at 75 or more it gets 11 of 23. Also fails if the slope a fitted on all 23 papers is zero or negative. Reported but not judged: three-band verdict agreement, MAE on the scored papers against Qwen's raw score, and a, b and σ with 95% bootstrap intervals.
- **If it passes:** a, b and σ are fitted once on all 23 papers and fixed in the code. The app shows the calibrated score and its verdict, labelled as calibrated against past panel results; each evaluation stores both the raw and the calibrated score; Chapter 4 keeps its results as the evaluation of Qwen's raw output and adds this result as the trained step. Papers collected afterwards are calibrated once, as the test set. **If it fails:** the app is unchanged, and the result is reported: a model was trained on the panel's results as suggested and did not beat the baselines.
- **Result (2026-10-29, Colab T4, Ollama 0.40.13, code 0ee29dd): FAIL, rule 2.** Line fitted on all 23: panel ≈ 1.53 × Qwen − 25.2 (sd 10.9; slope 95% CI 0.82 to 2.46). (1) Passed: pass/fail 17 of 23 leave-one-out, against 12 for paper length and 12 for the majority answer (Qwen's raw score at 75 gets 13). (2) Failed: mean absolute error 8.55 points on the 11 scored papers, against 5.59 for guessing the other scored papers' average (Qwen raw: 18.78). Three-band verdicts 12 of 23. The two groups of scored papers don't sit on one line: the 2025 approved papers (panel 90–97.5) got raw 62–78 and the 2026 ones (75–88) raw 62–72, so the line overshoots one group and undershoots the other. As expected, it could not change Qwen's order: the Disapproved 2026-IT-04 got raw 72 like four approved papers from 2026 and was calibrated to 87, the highest of the 2026 papers, and three Disapproved 2025 papers (raw 68) were calibrated to 80. Qwen's 2026 raw scores here differ from the Chapter 4 trials for 2 of 6 papers (2026-IT-02 68 → 72, IT-04 78 → 72), the trials having used the 53 theses from 2026 as past research. The app is unchanged. Results: `datasets/results/rated_papers_2026.v0.qwen3.5-9b.json`, `calibration.tobit.json`, `calibration.report.txt`, `calibration.environment.txt`.
- **Exploratory, after the result (2026-10-29): pass/fail alone.** The developer decided after seeing the result that matching the panel's exact score is not needed, only pass or fail. That choice was made after the result, so this is reported as a secondary, exploratory finding, not a pass. Leave-one-out, the calibrated score at 75 got pass/fail right for 17 of the 23 papers (Wilson 95% CI 54% to 87%), against 12 for paper length, 12 for always answering fail, 13 for Qwen's raw score at 75 and 14 for a cutoff on Qwen's raw score fitted leave-one-out. In effect it moves Qwen's pass mark from 75 to about 65.5 (a raw 68 or more passes). Its 6 errors: 4 Disapproved papers passed (raw 68: 2025-CS-06, 13, 23; raw 72: 2026-IT-04) and 2 passed papers failed (raw 62: 2025-CS-05, 2026-CS-05); papers Qwen gives the same score can't be told apart. Before a pass/fail output goes into the app as validated, it needs its own test fixed in advance and run once on papers collected after 2026-10-29.
- **Adopted anyway (2026-10-29):** the developer put the calibration in the app after this result; see "Calibrated score". Unlike the plan above, the database stores only Qwen's raw score and the calibrated score is worked out when read.

**Ways to improve alignment, cheapest first.** Each is kept only if it improves the leave-one-out results on the non-test papers.

| Method | Papers needed (rough) | What it does |
|---|---|---|
| Rubric from the panel's comments | Any | Rewrite the band descriptions in the prompt around what actually costs points in the panel's comments |
| Retrieved examples (few-shot) | ~20+ | Add the 1–2 most similar rated papers to the scoring prompt, with their panel score and comments, condensed to fit `num_ctx` (or raise it, at a cost in RAM and CPU time) |
| Calibration | ~30–50 | The model also reports measurable judgements (e.g. counts of critical and major weaknesses); a small regression fitted on the rated-papers data maps them to the panel's score. This is what can break the clustering at 72 |
| Probability-weighted score, or averaging several runs | Any | Score expected from the model's probabilities in one call (G-Eval), or 3–5 runs at a small temperature, averaged. Spreads scores out; averaging costs 3–5× CPU time |
| Fine-tuning | Hundreds, plus a supported GPU | Not planned (`docs/decisions/002-no-fine-tuned-models.md`); tested anyway on the 23 papers from 2026-10-30, see "Fine-tuned Qwen comparison" |

**Individual panelists.** The main target is the panel's average score and the final verdict. A possible extension, only if panelists score independently (open question 7) and each has scored ~10–15 rated papers: learn each panelist's strictness as an offset ("P2 scores about 4 below average"), and use only that panelist's papers and comments as examples. Imitating an individual panelist's reasoning would need fine-tuning and is out of scope.

**Threats to validity**, to be reported with the results: panelists may agree because they discuss before scoring; scores bunched in a narrow range make correlations low and the mean-score baseline strong; standards and the template drift across years and panels; small samples give wide confidence intervals; Disapproved papers carry no score, so ESPA can only be checked on whether it put them below 75; if most Disapproved papers come from a few students, the verdict result reflects those students' writing more than weak papers in general.

**The claim this supports:** "On held-out papers, ESPA's scores agree with the panel to degree X, compared with panelist-to-panelist agreement of Y." Not "ESPA scores like the panel."

**Implementation:** the evaluation script lives outside the server (it reads the rated-papers workbook through LibreOffice, uses the database only for past research, and saves each paper's result to `datasets/results/<workbook>.<version>.<model>.json` so an interrupted run resumes; run a version with `npm run evaluate -- <workbook> v1`). The panel's score for a paper is its panelists' average, and the panel's verdict is the band that average falls in. When the improvement methods are built: calibration, if kept, becomes a step in the pipeline after Parse; evaluations store both the model's raw score and the calibrated score; and the "not yet validated" label is replaced with the measured agreement. *Superseded 2026-10-29 by "Calibrated score": the score shown is calibrated when read; the database keeps Qwen's raw score.*

**Sources (decided 2026-10-20: every metric and method must be backed by published work).** Each was checked against the paper itself or its official abstract page. Preprints are marked; prefer the peer-reviewed sources when writing the manuscript. A method with no source is not used. The client-facing version, with full citations and how to defend each method, is `thesis/review/METHODS_AND_SOURCES.md`.

| Used for | Source | What it supports |
|---|---|---|
| Why raw LLM scores need correcting | Mathew, Taher, Kundu & Barbosa (2026), "LLMs Do Not Grade Essays Like Humans", *Computers and Education: Artificial Intelligence* (arXiv:2603.23714) | Out-of-the-box GPT and Llama graders agree weakly with humans and "tend to avoid assigning extreme scores, compressing the scoring range", in "an approximately linear trend" |
| | Liu et al. (2023), "G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment", EMNLP 2023, pp. 2511–2522 | Direct LLM scores are dominated by one value, giving "low variance of the scores and the low correlation with human judgments" |
| QWK as the main agreement metric | Cohen (1968), "Weighted kappa", *Psychological Bulletin* 70(4), 213–220; Williamson, Xi & Breyer (2012), "A framework for evaluation and use of automated scoring", *Educational Measurement: Issues and Practice* 31(1), 2–13 | Weighted kappa's definition; QWK as the primary statistic for automated scoring against human raters |
| Reporting more than QWK | Doewes, Kurdhi & Saxena (2023), "Evaluating Quadratic Weighted Kappa as the Standard Performance Metric for Automated Essay Scoring", EDM 2023 | QWK alone can mislead (scale sensitivity, prevalence); report it with other metrics, as the script does (MAE, Pearson r, verdict agreement) |
| Panelist-to-panelist agreement (ICC) | Shrout & Fleiss (1979), "Intraclass correlations: Uses in assessing rater reliability", *Psychological Bulletin* 86(2), 420–428; Koo & Li (2016), "A Guideline of Selecting and Reporting Intraclass Correlation Coefficients for Reliability Research", *Journal of Chiropractic Medicine* 15(2), 155–163 | The script uses ICC(1,1): one-way random effects, absolute agreement, single rater, since different panelists rate different papers. Koo & Li: report the ICC form and its 95% CI; below 0.5 poor, 0.5–0.75 moderate, 0.75–0.9 good, above 0.9 excellent |
| 95% confidence intervals | Efron & Tibshirani (1993), *An Introduction to the Bootstrap*, Chapman & Hall | Percentile bootstrap intervals over papers |
| Leave-one-out evaluation | Stone (1974), "Cross-validatory choice and assessment of statistical predictions", *Journal of the Royal Statistical Society B* 36(2), 111–147 | Fitting and testing on different papers when there are too few for a separate test set. Recent: Bates, Hastie & Tibshirani (2024), "Cross-validation: what does it estimate and how well does it do it?", *Journal of the American Statistical Association* 119(546), 1434–1445, doi:10.1080/01621459.2023.2197686: cross-validation estimates the average error of models fitted on similar samples, and its usual confidence intervals can be too narrow |
| Calibration with Disapproved papers (censored regression) | Tobin (1958), "Estimation of Relationships for Limited Dependent Variables", *Econometrica* 26(1), 24–36 | Regression when some outcomes are known only to lie beyond a limit; fitted by maximum likelihood, each censored case contributing the probability of lying beyond it. Recent textbook treatment: Cameron & Trivedi (2022), *Microeconometrics Using Stata*, 2nd ed., Vol. II, ch. 19 "Tobit and selection models", Stata Press |
| Fine-tuning (tried 2026-10-30, not trainable on a free T4) | Dettmers, Pagnoni, Holtzman & Zettlemoyer (2023), "QLoRA: Efficient Finetuning of Quantized LLMs", *Advances in Neural Information Processing Systems 36* (NeurIPS 2023), arXiv:2305.14314 | A frozen 4-bit base model with trained low-rank adapters, so a large model can be fine-tuned on one GPU. Built on Hu et al. (2022), "LoRA: Low-Rank Adaptation of Large Language Models", *ICLR 2022*, arXiv:2106.09685 |
| Stratified k-fold cross-validation | Kohavi (1995), "A study of cross-validation and bootstrap for accuracy estimation and model selection", *Proceedings of IJCAI 1995*, 1137–1145 | Each paper tested once by a model fitted on the other folds, with passed and Disapproved papers spread evenly over the folds (used for the fine-tuned comparison) |
| Ranking AUC | Hanley & McNeil (1982), "The meaning and use of the area under a receiver operating characteristic (ROC) curve", *Radiology* 143(1), 29–36 | The AUC equals the chance that a random positive case is ranked above a random negative one (the Wilcoxon statistic), ties counting half |
| Rated examples in the prompt (few-shot) | Yancey, Laflair, Verardi & Burstein (2023), "Rating Short L2 Essays on the CEFR Scale with GPT-4", BEA 2023, pp. 576–584 | Without examples GPT-4 did worse than a length-only baseline; with calibration examples it almost matched a trained scorer (QWK 0.81 vs 0.84; humans 0.87) |
| Choosing the most similar examples | Liu et al. (2022), "What Makes Good In-Context Examples for GPT-3?", DeeLIO 2022 | Retrieving examples similar to the input beats picking them at random |
| Probability-weighted score; averaging several runs | Liu et al. (2023), G-Eval (above); Wang et al. (2023), "Self-Consistency Improves Chain of Thought Reasoning in Language Models", ICLR 2023 | G-Eval weights each possible score by its probability (and, for GPT-4, which gives no probabilities, samples 20 answers to estimate them), which fixes the low-variance problem above; self-consistency: sampling several answers and combining them beats one greedy answer |
| Rubric rewrite from the panel's comments | Harada, Yoshida, Kojima, Iwasawa & Matsuo (2025), "Automated Refinement of Essay Scoring Rubrics for Language Models via Reflect-and-Revise", arXiv:2510.09030 (**preprint, not peer-reviewed**) | Revising the rubric from gaps between LLM and human scores raised QWK by up to 0.47; included Qwen. Weakest-backed method: present it as exploratory |
| Calibration (linear) | Mathew et al. (2026), above | The compression is roughly linear, so a linear map from ESPA's score to the panel's is the matching correction. No peer-reviewed source was found that tests this exact fix on held-out essays, so report it as an applied technique, judged by leave-one-out results only |
| Calibration's size limit | Riley et al. (2020), "Calculating the sample size required for developing a clinical prediction model", *BMJ* 368:m441 | Fixed "papers per input" rules are context-dependent; with 30–50 papers keep the formula to 1–2 inputs (raw score, optionally weakness counts) |
| Feedback against human critiques, with a shuffled control | Liang et al. (2024), "Can Large Language Models Provide Useful Feedback on Research Papers? A Large-Scale Empirical Analysis", *NEJM AI* 1(8) (arXiv:2310.01783) | GPT-4's comments overlapped with reviewers' points about as much as two reviewers did (30.85% vs 28.58% for Nature journals; 39.23% vs 35.25% for ICLR). Control: LLM feedback paired with a different paper's reviews, since generic feedback would overlap almost as much after shuffling. They matched points automatically; ESPA's test matches them by hand, blind |

## Calibrated score (decided 2026-10-29)

**Objective.** The System Expert asked for a model trained on the project's data, and the client needs to show it working inside ESPA at the defense. The score students and faculty see becomes the trained calibration's score (SPEC "Trained calibration"), with its verdict and a plain label; Qwen's own score stays one tap away. Confirmed intent: `docs/intent/calibrated-score.md`. **Honesty note:** the calibration failed its pre-registered score rule (its scores were further from the panel than a plain average) and passed only pass/fail at 75 (17 of 23, exploratory); it is adopted by the developer's decision after that result, the three-level label below was never tested, and it is validated only when papers collected after 2026-10-29 are scored once under a test fixed in advance.

**Behaviour.**
- *Calibrated score* = a × Qwen's score + b, rounded and kept within 0–100, with a = 1.5293, b = −25.177 and σ = 10.946 fitted on all 23 papers (`datasets/results/calibration.tobit.json`). Qwen 78 → 94, 72 → 85, 68 → 79, 62 → 70, 42 → 39.
- *Verdict* = the Rating Sheet band the calibrated score falls in (86+ Approved, 75–85 Approved with Revisions, below 75 Disapproved).
- *Label* from the model's chance that the panel's score is 75 or more, 1 − Φ((75 − (a × Qwen + b)) / σ), using the unrounded value: **Likely to pass** at 65% or more, **Uncertain to pass** (renamed from "Borderline" on 2026-10-29, which students found unclear) at 35% to under 65%, **Unlikely to pass** below 35% (Qwen 72+ likely, 68 uncertain, 62 and below unlikely). The percentage is shown only behind the raw-score toggle, as "Estimated chance the panel passes it" (developer's request, 2026-10-29); it comes from the same calibration, not a separate model.
- *Everywhere a score is shown*: results page (score ring, history list), the proposal cards' "ESPA estimate", the paper page's results banner, the faculty review page, the admin overview's verdict counts and the chat's summary of the latest evaluation all use the calibrated score, verdict and label. Faculty reviews are untouched.
- *Raw score*: on the results page only, a "Show the AI's raw score and pass chance" button reveals Qwen's score, its verdict and the calibration's chance of passing, hidden by default, the same for every role.
- *Note under the score* (replaces the current one): "Calibrated using past panel results. Use it as a guide to whether the panel is likely to pass the paper; the exact number is approximate."
- *Past evaluations* show calibrated values too: calibration is applied when an evaluation is read, from the raw score already stored, so nothing is migrated.

**Where it lives.**
- `backend/modules/evaluation/calibration.ts` (new): the three constants and `calibrate(rawScore)` → `{ score, verdict, outlook, passChance }`. The only place the numbers live.
- `backend/modules/proposals/service.ts`: maps every stored evaluation and summary through `calibrate`. In the API, `finalScore` and `verdict` (evaluations) and `latestScore` and `latestVerdict` (summaries) become the calibrated values; new fields `outlook` / `latestOutlook`, and `passChance`, `rawScore` and `rawVerdict` on evaluations. The admin overview counts calibrated verdicts.
- The database is unchanged: `evaluations.final_score` and `verdict` keep Qwen's raw output.
- Frontend: `EvaluationReport.tsx` (score ring, label, note, raw-score toggle), `EvaluationResult.tsx` (history), `ProposalList.tsx`, `ProposalBuilder.tsx` (banner), with a small shared `OutlookText`: the verdict stays a tag and the outlook is a line of coloured text with an icon beside or under it, so the two don't read as two tags saying the same thing.
- Not changed: Qwen, the prompts, the feedback, `evaluateConceptPaper` (its `finalScore` stays raw), and the evaluation, trials and calibration scripts.

**Code style.** As the rest of the codebase; for example:
```ts
/** Qwen's raw score on the panel's scale, with the verdict and plain label shown to users (SPEC "Calibrated score"). */
export function calibrate(rawScore: number): { score: number; verdict: Verdict; outlook: Outlook } {
  const value = CALIBRATION.a * rawScore + CALIBRATION.b;
  const score = Math.min(100, Math.max(0, Math.round(value)));
  const chance = 1 - normalCdf((PASS_MARK - value) / CALIBRATION.sigma);
  return { score, verdict: computeVerdict(score), outlook: chance >= 0.65 ? 'Likely to pass' : chance >= 0.35 ? 'Uncertain to pass' : 'Unlikely to pass' };
}
```

**Testing.** `node --test`, next to the code.
- `calibration.test.ts`: the table above (78, 72, 68, 62, 42 → score, verdict, label); 0 and 100 stay within range; the constants equal `calibration.tobit.json`, so a refit can't silently drift from the app.
- Proposal tests: a stored raw score comes back calibrated in the evaluation, the summary and the admin counts, with `rawScore` and `rawVerdict` intact. Existing assertions on raw scores are updated to calibrated ones, and say so.
- Manual check in the browser: the results page, the toggle, a proposal card and the faculty review page, on desktop and phone width.

**Boundaries.**
- Always: keep the honesty note in this section; keep Qwen's raw score stored and reachable; one source for the constants.
- Ask first: changing the constants, the label cutoffs, or showing the percentage.
- Never: describe the calibrated score as validated or as the panel's score; change Qwen, its prompt or the feedback as part of this.

**Success criteria.**
- Every screen listed above shows the calibrated score, its verdict and its label, for new and past evaluations.
- The raw score is hidden by default and one tap away on the results page.
- `npm test` and `npm run typecheck` pass; the new tests cover the table, the range and the constants.
- The chat's summary of the latest evaluation quotes the calibrated score and verdict.

**Open questions:** none.

## Calibrated score evaluated like the raw score (2026-10-30, reported only)

**Objective.** Report the calibrated score that users see with the same papers, measures and charts as Qwen's raw score in "Alignment with the panel", so Chapter 4 can compare the two side by side. This is a report, not a test. Nothing in ESPA changes, there is no rule to pass, and the calibration's own result stays as recorded in "Trained calibration".

**Method.**
- *Papers:* the same ones as the deployed version's results. These are the 2025 development set: 20 papers, with 16 full texts and 4 that have only the old workbook's sections. The 7 papers of 2026 are reported separately.
- *Calibrated score per paper:* each of the 23 papers the line was fitted on gets its leave-one-out score from `datasets/results/calibration.tobit.json`. The 4 old-workbook papers were never fitted on, so they get the app's line.
- *Measures:* the same as the raw score's: MAE with Pearson r and QWK (bootstrap 95% intervals), three-band verdict agreement, pass/fail at 75, ranking AUC on the full-text papers, the three-band confusion matrix, and the same baselines.
- *Commands:* `npm run evaluate -- <workbook> v0+tobit --report` prints the text report for one workbook; `v0` prints the raw one. `scripts/ch4_figures.py` draws Figures 15 to 17.

**Result** (`datasets/results/calibrated-vs-raw.report-2025.txt`, `-2026.txt`, `calibrated-vs-raw.figures.txt`; run on Colab with `scripts/colab_calibrated_vs_raw.ipynb`, the same numbers as the local run, `trials/2026-10-30-calibrated-vs-raw/`):

| 2025 development set (20 papers; 5 scored) | Raw | Calibrated | Baseline |
|---|---|---|---|
| MAE, 95% CI | 24.40 [20.20, 29.20] | 14.20 [7.40, 22.10] | 2.40 (panel mean) |
| Pearson r / QWK | 0.30 / 0.02 | 0.24 / 0.05 | |
| Verdict agreement | 75% (15 of 20) | 65% (13 of 20) | |
| Pass/fail at 75 | 16 of 20 | 16 of 20 | paper length 16 |
| Ranking AUC, 16 full texts | 0.85 | 0.75 | paper length 0.80 |

- *Confusion matrices (16 full texts):* raw puts 4 of the 5 Approved papers in Disapproved, and all 11 Disapproved papers correctly in Disapproved. Calibrated gets 1 Approved right, puts 3 in Approved with Revisions and 1 in Disapproved, and passes 3 Disapproved papers (2025-CS-06, 13, 23) as Approved with Revisions.
- *2026 (7 papers, 6 scored):* MAE 14.09 → 3.84 (panel-mean baseline 3.06); verdict agreement 1 → 3 of 7; pass/fail 1 → 5 of 7 (paper length 6). The Disapproved paper 2026-IT-04 is passed.
- *Reading:* the calibration moves the score up to the panel's level, which halves the gap or better. It trades a Disapproved paper wrongly passed for each approved one it rescues, so verdict agreement on the 2025 set falls. The lower AUC comes from leave-one-out: each paper's line is a little different, so papers Qwen tied get split. The app uses one line, which keeps Qwen's order, so the app's own AUC is the raw score's 0.85.

## Fine-tuned Qwen comparison (fixed 2026-10-30, before any training)

**Objective.** Test whether fine-tuning Qwen on the panel's results does better than the calibration, on the same papers, by the same rules. The developer chose to fine-tune whatever the tools recommend (confirmed intent, 2026-10-30). Three approaches are scored on identical held-out folds: **raw** (Qwen's V0 score), **calibrated** (raw through a Tobit line refit on each fold's training papers) and **fine-tuned** (the V0 score of Qwen after QLoRA fine-tuning on each fold's training papers). The fine-tuned model goes into the app only if it wins under the rule below; otherwise it is reported in Chapter 4 only. This supersedes `docs/decisions/002-no-fine-tuned-models.md` for this test only.

**Method: supervised QLoRA fine-tuning** (Dettmers et al., NeurIPS 2023: a frozen 4-bit NF4 base model with trained LoRA adapters). Not continued pretraining (the paper is already in the prompt; it would teach what papers say, not how the panel grades), and not a classification head (Ollama can't serve one, and the feedback would be lost).
- *Model:* `unsloth/Qwen3.5-9B` loaded in 4-bit, the same model as the deployed `qwen3.5:9b`. **Limitation to report:** Unsloth's Qwen3.5 guide advises against QLoRA for this model ("higher than normal quantization differences") and recommends bf16 LoRA, which needs about 22 GB for 9B; a free Colab T4 has 16 GB, so QLoRA on 9B is the only like-for-like option. Ollama's import docs also say adapters work best when not trained on a quantized model, which applies to the adapter export below. Fallback, only if 9B doesn't fit at the needed length: bf16 LoRA on Qwen3.5 4B, labelled in every result as a smaller model than the deployed one, so it can't be read as like-for-like.
- *Input:* the exact chat request the app sends: the locked V0 scoring prompt as one user message, rendered with the same chat template Ollama uses for `qwen3.5:9b` with thinking off (checked token by token before training; a mismatched template is the usual cause of a fine-tune behaving badly).
- *Target:* the base model's own V0 response to that prompt (from the fresh base run below), with a `verdict` field inserted just before `score`, and the score replaced by the panel's average rounded to a whole number. **Loss only on the verdict and score:** every other token is masked, so the feedback is the model's own and unchanged by training. For a **Disapproved** paper the score is masked too: the model learns "Disapproved" and is never shown a made-up number (`datasets/README.md`: never fill in a guess).
- *Settings, fixed now and not tuned on any fold:* LoRA rank 16, alpha 16, dropout 0, on all linear layers; learning rate 2e-4, linear decay, 2 warm-up steps; 3 epochs; batch 1 with 4 gradient-accumulation steps; 8-bit AdamW; fp16 (a T4 has no bf16); seed 3407; sequence length the longest prompt plus its target, at most 12,288 (the app's context).
- *Free only:* Google Colab's free T4. Papers go only to that Colab machine, never to an AI service. Adapters are saved to the developer's Google Drive after each fold, so a session limit loses at most one fold.

**Papers and folds.** The 23 papers of "Trained calibration" (11 scored, 12 Disapproved). **5 folds**, fixed once: the papers are grouped as 2025 passed (5), 2025 Disapproved (11), 2026 passed (6), 2026 Disapproved (1); within each group they are sorted by the SHA-256 of `<paper_id>qlora-2026-10-30`; then the groups are taken in that order and the papers dealt to folds 1, 2, 3, 4, 5, 1, 2… without restarting. Fold sizes 5, 5, 5, 4, 4. Each fold in turn is the test fold; every approach is fitted on the other four. Every paper is tested once, by a model that never saw it. Written to `datasets/results/qlora.folds.json` before any training.

**Runs (all on the same Colab T4 through Ollama, past research `datasets/samples/past_research.csv` as in the calibration).**
1. *Fresh base run:* `qwen3.5:9b`, locked V0 prompt, all 23 papers, saving each paper's exact prompt and full response. Its scores are the **raw** approach in this comparison and the input of the **calibrated** one, so all three come from the same runtime; agreement with the saved scores from the calibration run is reported. Its responses are the training targets.
2. *Per fold:* train on the four other folds; export the adapter so Ollama can run it, trying in this order: a GGUF LoRA adapter on the `qwen3.5:9b` base (`ADAPTER` in a Modelfile); a merged `q4_k_m` GGUF (Unsloth `save_pretrained_gguf`); and, if neither works on Qwen3.5, scoring in Colab with transformers, in which case the base model is scored again in that same runtime and that becomes the raw approach. Then score the test fold with the full ESPA pipeline (`npm run evaluate`, `OLLAMA_MODEL=espa-qlora-f<N>`), with the scoring schema plus a `verdict` field (Approved, Approved with Revisions or Disapproved) before `score`; nothing else changes.
3. *Comparison* (`npm run qlora-compare`, no model calls): refits the Tobit line and the baselines on each fold's training papers, and reports everything below.

**Metrics, the same for all three approaches** (pass = score 75 or more; the fine-tuned model's score, not its verdict field, decides pass/fail, as for the other two):
- MAE on the 11 scored papers; baseline: the mean of the training folds' scored papers.
- Pass/fail accuracy on all 23 with Wilson 95% intervals, and its 2×2 table; baselines: the training folds' majority answer, and paper length with its cutoff fitted on the training folds.
- Three-band verdict agreement on all 23, and its 3×3 table.
- Reported, not judged: ranking AUC (one line can't change Qwen's order, but each fold has its own line, so pooled over the folds the calibrated AUC can differ a little from raw's; corrected 2026-10-30, before any run, from "raw and calibrated tie"; fine-tuning can change the order); the fine-tuned model's verdict field against its own score and against the panel; the share of quotes found in the paper (`evidenceFound`), to show whether the feedback changed; responses that failed to parse; training loss and minutes per fold.

**Win rule (fixed now).** The fine-tuned model is integrated only if, over the 5 folds, **both** hold:
1. its MAE on the 11 scored papers is below the baseline's **and** below the calibrated approach's;
2. its pass/fail accuracy on the 23 papers is at least the calibrated approach's.
It can't win if any of its responses fails to parse after the pipeline's retries, or if it is the 4B fallback. With 23 papers no difference is statistically significant; the results are reported as descriptive, with intervals. **Incomplete:** if not all 5 folds are scored by 2026-11-02, the comparison is reported as incomplete and nothing is integrated; no win is claimed from some folds.

**If it wins:** one more model is trained on all 23 papers with the same settings, exported to GGUF and loaded into Ollama; the app switches to it through `OLLAMA_MODEL` with the verdict-field schema, and shows its score directly, without the calibration. That integration gets its own SPEC section before it is built. **If it doesn't:** the app is unchanged and Chapter 4 reports the result: a fine-tuned model was trained on the panel's results and did not beat the calibration.

**Where it lives.**
- `backend/qlora-data.ts` (`npm run qlora-data`): writes the folds file, and each fold's training file (prompt, target, masked spans) from the fresh base run's saved prompts and responses. Training files contain paper text: they stay in Colab and Drive, not in git.
- `backend/evaluate.ts`: also saves each paper's prompt and full response (beside the results file), and takes `--verdict-field` for the schema with `verdict`.
- `backend/qlora-compare.ts` (`npm run qlora-compare`): the comparison, reusing `fitCensoredLine`, `cutoffBaseline` and `mae` from `metrics.ts`; prints a report and saves `datasets/results/qlora.compare.json`.
- `scripts/qlora_train.py`: Unsloth training with the loss mask, and the export. `scripts/colab_qlora.ipynb`: runs it all on a free T4, fold by fold, resuming from Drive; images are saved to files and zipped, never shown inline.
- `scripts/ch4_figures.py`: new figures for the three-way comparison (MAE, pass/fail with intervals, confusion tables).
- Adapters and GGUF files: Drive only, never git (they are derived from the students' papers; same privacy rules as the dataset).

**Testing.** `node --test` beside the code: the fold assignment (sizes, every paper once, groups spread, same result every run); the training targets (verdict inserted before score, panel score rounded, Disapproved papers have no score span); the comparison's arithmetic on a small hand-made set, including that a training fold's papers never fit a test fold's line. The Python side gets one check that the mask covers only the verdict and score tokens. First Colab step, before fold 1: a smoke run on one fold for a few steps, checking memory, the chat template, export and minutes per fold.

**Boundaries.**
- Always: fit everything on training folds only; report all three approaches whatever wins; keep Qwen's prompt locked.
- Ask first: changing any setting, fold or rule above after this commit (a change means a new pre-registered test); paying for a GPU.
- Never: train or tune on a test fold; fill in a score for a Disapproved paper; commit training files, adapters or GGUFs; send papers to a cloud AI service.

**Success criteria.** The folds and this section are committed before any training; `npm test` and `npm run typecheck` pass; the Colab notebook runs the five folds on a free T4; `qlora.compare.json` and its report hold every metric above for all three approaches; Chapter 4 reports the result against the win rule, with the QLoRA limitation.

**Sources:** Dettmers, Pagnoni, Holtzman & Zettlemoyer (2023), "QLoRA: Efficient Finetuning of Quantized LLMs", NeurIPS 2023; Hu et al. (2022), "LoRA: Low-Rank Adaptation of Large Language Models", ICLR 2022; Kohavi (1995), "A study of cross-validation and bootstrap for accuracy estimation and model selection", IJCAI 1995 (stratified k-fold); Bates, Hastie & Tibshirani (2024) (above); Unsloth's Qwen3.5 fine-tuning guide (vendor documentation, for the QLoRA warning and memory figures). Checked 2026-10-30 against the NeurIPS, ICLR and IJCAI proceedings pages; in the sources table above and `thesis/review/METHODS_AND_SOURCES.md`.

**Result (2026-10-30): the fine-tune could not be trained on a free T4; no win, the app is unchanged.** Run on Colab's free Tesla T4 (15 GB), code `8f31cb9`, Unsloth 2026.10.10, transformers 5.2.0, Ollama 0.40.13; logs in `trials/2026-10-30-qlora-smoke/`.
- *Checks that passed:* the loss mask on all 18 training examples of fold 1 (longest 9,745 tokens); the chat template (Ollama and training both count 2,683 prompt tokens for the same paper).
- *The smoke run (fold 1, 2 steps) ran out of GPU memory on the first step, on both models.* On a T4 (no bf16) Unsloth runs Qwen3.5 in float32 ("Using float16 precision for qwen3_5 won't work! Using float32"), so every activation is twice the planned fp16 size. That also rules out the 4B fallback as written: bf16 LoRA can't run on a T4, and 4B in float32 (about 17 GB of weights) doesn't fit, so 4B was tried in 4-bit instead.

  | Tried, in order (all kept for the next) | 9B 4-bit | 4B 4-bit |
  |---|---|---|
  | As pre-registered | out of memory | — |
  | Vision tower dropped (text-only training never uses it; 43.3M trainable on 9B) | out of memory | — |
  | `expandable_segments` allocator, Unsloth tiled MLP | out of memory | — |
  | Loss computed on the trained positions only (no full-vocabulary logits for ~10k positions) | out of memory | — |
  | `sdpa` attention | out of memory (asked for 2.24 GB with 1.37 GB free) | out of memory (asked for 5.66 GB, the size of one float32 attention matrix at 9,745 tokens × 16 heads) |

  The patched trainer is kept as `trials/2026-10-30-qlora-smoke/espa-qlora-smoke/qlora_train.smoke-patched.py`; `scripts/qlora_train.py` stays as pre-registered. Shortening the papers or the settings would be a new test (Boundaries), and a paid GPU is out (free only), so the fine-tuned approach is reported as **not trainable on free hardware**, and per the win rule nothing is integrated.
- *Raw and calibrated on the same 5 folds* (fresh base run; `datasets/results/qlora.report.txt`, `qlora.compare.json`):

  | Approach | MAE (11 scored) | Pass/fail (23), Wilson 95% | Three bands (23) | AUC |
  |---|---|---|---|---|
  | Raw | 20.96 | 12 (33% to 71%) | 12 | 0.69 |
  | Calibrated | 11.68 | 15 (45% to 81%) | 10 | 0.69 |
  | Fine-tuned | not trained | — | — | — |
  | Baselines | 5.26 (training mean) | 12 (majority), 11 (length) | | |

  Calibration again beats raw on MAE and pass/fail but not the mean baseline's MAE, as in "Trained calibration". The fresh base run's raw score equals the calibration run's saved score on 13 of 23 papers (Colab GPU vs the earlier run). Quotes found in the paper: 127 of 174.

**Open questions:** none.

## How it works page (built 2026-10-30)

**Objective.** A public page, `/how-it-works`, that explains in about a minute how ESPA reaches its score, for anyone: students, faculty, panelists and the client, with no technical background needed. Success is trust for the right reasons: readers know what ESPA checks, why the shown number is adjusted, and that it's an estimate the panel overrides. A collapsed section lets a system panelist check the math (model, fit, test) in a few minutes more.

**Behaviour.**
- *Route.* `/how-it-works` opens for everyone. Logged out: the page under a slim green top bar (ESPA wordmark → `/`, a "Log in" link). Logged in: inside the usual AppShell, so the navbar stays. No API calls, no Ollama.
- *Ways in.* A "How does ESPA score a paper?" link under the landing page's buttons; a "How it works" link with an icon in the navbar; a "How was this decided?" link under the score note on the results page, to `/how-it-works#score`. Opening the page with `#score` scrolls to Step 4 (pushState doesn't scroll to a hash by itself).
- *The story: four steps.* Each step has a short heading, two or three plain sentences, and a state of the sample paper card.
  1. **Check:** is it complete? Fewer than 80 words or fewer than 2 filled sections is sent back without being scored.
  2. **Compare:** has it been done before? The title is compared word by word with every past CCS study, and the AI reads the 3 closest abstracts to catch the same idea under a new title. Card: the closest past study and its percentage.
  3. **Read:** the AI reads it like a panelist, against the Rating Sheet criteria, and quotes your own words for each weakness. Card: one weakness with its quote highlighted.
  4. **Score** (`id="score"`): one number, adjusted using past panel results, then the verdict. Card: 68 becomes 79, then *Approved with Revisions · Uncertain to pass*. A 0–100 Rating Sheet line (below 75 Disapproved, 75–85 Approved with Revisions, 86+ Approved) shows the dot moving from 68 to 79.
- *The sample paper.* Made up, and labelled "Sample paper (made up)": its title, the past study it's compared with, its weakness and its quote. It's not a real student's paper or a real past study.
- *Step 4, continued:* three short parts.
  1. **How the AI gives its number.** It writes weaknesses (each with a quote), strengths and an improvement plan first, then one score from 0 to 100, the way a panelist writes one final score.
  2. **Why the number is adjusted.** Compared with real panel results, the AI is a strict grader: it scored papers 20–30 points below the panel, the way one teacher grades harder than another.
  3. **How the adjustment was learned.** From 23 past concept papers with known panel results; Disapproved papers count too, as "below 75". A picker with the AI's usual scores (42, 62, 68, 72, 78) shows each one's adjusted score, verdict and outlook, computed by `calibrate()`.
  Then one caveat: "Learned from 23 papers, so treat it as an estimate. The panel decides."
- *What ESPA doesn't do* (a strip of three): it doesn't send your paper to an online AI service (the AI runs on the ESPA computer); it doesn't decide your grade (the panel does); it doesn't learn from your paper.
- *The math behind the score.* A native `<details>`, closed by default, at the end of Step 4. Formulas in plain HTML (`<var>`, `<sub>`, `<sup>`).
  1. Raw score: Qwen 3.5 9B, temperature 0, thinking off, the final prompt (fixed 2026-10-22). On the 23 papers the adjustment was learned from it gave only five values (42, 62, 68, 72, 78); 82 has appeared in other runs.
  2. Model: panel = a·qwen + b + ε, ε ~ N(0, σ²), a censored (Tobit) regression.
  3. Fit: maximum likelihood on 23 papers. Each of the 11 scored papers contributes the normal density of its panel average; each of the 12 Disapproved papers contributes P(panel < 75) = Φ((75 − (a·qwen + b))/σ). The fitted a, b and σ are shown from `CALIBRATION`.
  4. Output: score = round(a·qwen + b), kept within 0–100; pass chance = 1 − Φ((75 − (a·qwen + b))/σ); Likely at 65% or more, Uncertain from 35%, Unlikely below 35%.
  5. Worked example for 68, every number computed from `CALIBRATION` and `normalCdf`: 78.8 → 79; z = −0.35; pass chance 64%, Uncertain. Then a table of 42, 62, 68, 72 and 78 → score, verdict, pass chance, outlook.
  6. Why this shape: a straight line fitted on scored papers only (all 85–98) predicted about 93 for everything; censoring lets Disapproved papers count; one input only, because 23 papers can't support more; the order is kept, so papers the AI ties stay tied.
  7. How it was tested: leave-one-out (refit 23 times, each time predicting the paper left out). Pass/fail at 75: 17 of 23, against 12 for paper length and 12 for the majority answer. Score error: MAE 8.55 against 5.59 for "always the panel average": **it failed the score rule**, and was adopted because the System Expert asked for a trained model. Against the raw score: 2026 MAE 14.09 → 3.84, still above the 3.06 panel-mean baseline; 2025 verdict agreement 75% → 65%.
  8. What it can't do (added while building, 2026-10-30): it keeps the AI's order, so it can't fix the AI's mistakes (a Disapproved paper with raw 72, like five approved papers, is shown 85 like them); above 78 it has no papers to learn from (a raw 82, seen in other runs, is shown as 100); the slope's 95% interval is 0.82 to 2.46.
  9. What was not trained: Qwen itself. Fine-tuning it (QLoRA) was tried and couldn't run on a free T4 GPU (ADR 002).
  10. Sources: Tobin (1958); Cameron & Trivedi (2022), as in "Sources".
- *Motion.* The active step is tracked with an IntersectionObserver; the card and the dot change with CSS transitions. With `prefers-reduced-motion`, changes are instant. Wide screens: steps on the left, the card sticky on the right. Phones (below `md`): no sticky card; each step shows its own card state inline.
- *Scrolling and reveal (added 2026-10-30).* Each step fills the screen and the page snaps to each step's start (CSS `scroll-snap-type: y mandatory` on the page, only while it's open, and not while the math section is open: the browser would follow the element it snapped to and throw the reader to the page's end), so a wheel notch, an arrow key or a normal swipe moves one step. Step 4 is taller than the screen, so it and everything after it scroll freely; a snap point at the end keeps the footer reachable. A very small trackpad scroll settles back on the current step, as snapping does. Each step and each part of Step 4 fades and slides in once as it comes into view. With `prefers-reduced-motion` there is no snapping and no reveal.
- *Scroll progress (added 2026-10-30).* A vertical bar in the gutter beside the steps fills as the reader moves through them, from Step 1 in place to the end of Step 4. It's pinned while the section is on screen and scrolls away with it, so it reads as this section's progress, not the site's. It shows position rather than animating, so it stays with reduced motion, and it's hidden from screen readers.
- *Diagrams (added 2026-10-31).* Two static flowcharts laid out like a conceptual framework (input, process, output bands), drawn as inline SVG with real text in `Diagrams.tsx`. The whole path sits after the intro, with its own snap point, and the drawing shrinks on a short screen, so a laptop can show all of it at once; it shows the paper's text reaching the AI, only the score reaching the calibration, and the calibration as the one trained box. The trained calibration opens the math section: training and use side by side. Its test result isn't on the chart (removed 2026-10-31 at the developer's request, to keep it a quick overview); the same section's "how it was tested" part still says it failed its score rule. Their numbers come from `calibrate()` and `CALIBRATION`. One narrow drawing serves every screen width. Screen readers get a list of the same steps instead of the drawing, and when a chart is narrower than 25rem that list also shows under it, because the drawing's text gets small. That goes by the chart's width (a container query), since the math section is narrower than the screen. Thesis Figures E and F are captures of these (`scripts/capture_diagrams.py`, written to `thesis/figures/`); rerun it after a refit.

**Where it lives.**
- `frontend/src/pages/HowItWorks.tsx` (new): the page and its sections.
- `frontend/src/features/how-it-works/` (new): `SampleCard.tsx` (the card for a given step), `RatingLine.tsx` (the 0–100 line with bands and a dot), `ScorePicker.tsx` (usual scores → `calibrate()`), `PanelistMath.tsx` (the `<details>` section), `Reveal.tsx` (fade and slide in on first view), `ScrollProgress.tsx` (the section's vertical bar), `Diagrams.tsx` (the two diagrams), `format.ts` (number formatting shared with the math section). Split so no file passes ~200 lines.
- `frontend/src/index.css`: the snapping rule, on while the page is open and its math section is closed.
- `frontend/src/App.tsx`: `/how-it-works` handled before the logged-in redirect, in both branches.
- `frontend/src/components/layout/Navbar.tsx`, `frontend/src/pages/Landing.tsx`, `frontend/src/features/evaluation/EvaluationReport.tsx`: the three links.
- The numbers come from `backend/modules/evaluation/calibration.ts` (`CALIBRATION`, `calibrate`, and `PASS_MARK`, exported for the page) and `metrics.ts` (`normalCdf`), imported like `VERDICT_BANDS` already is. Both are pure. The test results (17 of 23, 8.55, 5.59, ...) are fixed history and are written in the page.
- Not changed: the backend, the API, the database, scoring.

**Code style.** As the rest of the frontend. For example:
```tsx
/** The AI's usual raw scores, each with what ESPA shows for it (SPEC "How it works page"). */
const USUAL_SCORES = [42, 62, 68, 72, 78];

export function ScorePicker() {
  const [raw, setRaw] = useState(68);
  const shown = calibrate(raw);
  // ...a radio group of USUAL_SCORES, then shown.score, <VerdictBadge verdict={shown.verdict} />, <OutlookText outlook={shown.outlook} />
}
```

**Testing.**
- No new unit tests. The page's numbers come from `calibrate()`, which `calibration.test.ts` already checks for 42–78, the 0–100 range and the fitted constants. The rest is UI, which this project checks by hand ("Testing strategy").
- `npm test`, `npm run typecheck` and `npm run build` pass.
- Manual check in the browser:
  - logged out, and logged in as each role (navbar link; the page stays inside the AppShell);
  - the landing-page and results-page links, including `#score` landing on Step 4;
  - 1280 px and 360 px wide, with no sideways scrolling on a phone;
  - reduced motion turned on;
  - keyboard only: the picker, the `<details>` and every link.

**Boundaries.**
- Always: take the calibration numbers from `calibration.ts`; label the sample paper as made up; keep the caveat and the "failed the score rule" line.
- Ask first: adding a dependency (a math or animation library); showing any real paper's data; wording that calls the score accurate.
- Never: real student papers, scores or past-study titles on this page; calling the score validated or the panel's score; saying Qwen was trained on the project's data.

**Success criteria.**
- `/how-it-works` opens logged out and logged in, from the landing page, the navbar and the results page; `/how-it-works#score` opens at Step 4.
- The four steps, the sample card, the Rating Sheet line, the score picker, the caveat and the "doesn't do" strip are on the page; the panelist section is closed until tapped.
- The worked example and the table show the same values as the app's results page (68 → 79, 64%, Uncertain to pass).
- It works at 360 px and 1280 px, with reduced motion, and by keyboard.
- `npm test`, `npm run typecheck` and `npm run build` pass.

**Open questions:** none.

## Chapters III and IV for the client (decided 2026-10-31)

**Objective.** Chapter III of the client's manuscript still says ESPA trains no model, but the trained calibration was adopted on 2026-10-29. Give the client a change list that brings Chapter III in line with the system as built, and check that Chapter IV still matches the saved results. The client applies the Chapter III edits to their own manuscript and defends them before the panel. The deadline is about 2026-11-03.

**Deliverables.**
1. `thesis/review/CHAPTER3_CHANGES.md` (new), for the client:
   - One entry per change, in the order of the manuscript's sections. Each has the section's name, the exact text to find (or, for new text, the text it goes after), and ready-to-paste replacement text in the manuscript's own voice.
   - It covers everything in Chapter III that is wrong or missing, at least:
     - the "No Training or Fine-Tuning" passages: the "Process of Tuning" section and Table T2, and the Model Building, Evaluation and Deployment steps;
     - the trained calibration: why, its model, the 23 papers it's fitted on, maximum likelihood, the leave-one-out test and its rules;
     - the calibrated score evaluated the same way as the raw score;
     - the fine-tuning attempt: QLoRA, the fixed folds, the free T4 limit;
     - the pipeline steps, Figures 3 and 4, the system inputs and outputs, and the testing plan, wherever they now differ;
     - the How it works page, as a system feature;
     - "Preliminary Result" and the chapter's Summary, wherever they disagree with Chapter IV;
     - the calibration's and fine-tuning's citations, in Literature Cited.
   - A figure's entry says what to change in the drawing; it doesn't supply a new image.
   - A last section, "Also change these", lists the sentences in Chapters I and II and the preliminaries that contradict the calibration, each with its find text and a replacement. Example: Chapter II's "No training or fine-tuning workload".
2. `thesis/CHAPTER4_RESULTS_AND_FINDINGS.docx`: every number checked against the saved results (below), and any error fixed directly in the file. No rewrite and no new sections. If a fix changes a number in `thesis/review/CHAPTER4_RESULTS.md`, `CHAPTER4_EXPLAINED.md`, `MOCK_DEFENSE.md` or `DEFENSE_QA.md`, it changes there too.
3. `thesis/review/MANUSCRIPT_INCONSISTENCIES.md`: its "no fine-tuning phase" and similar items updated so they don't disagree with the new list, pointing to it for the details. `thesis/review/README.md` gets a row for the new document.

**Sources of truth, in order.**
- The system: the code, and this file's "Trained calibration", "Calibrated score", "Calibrated score evaluated like the raw score", "Fine-tuned Qwen comparison" and "How it works page".
- The numbers: `datasets/results/` (`calibration.tobit.json`, `calibrated-vs-raw.report-2025.txt`, `calibrated-vs-raw.report-2026.txt`, `qlora.report.txt`, `qlora.compare.json`, the trial results), and the V0 reports this file records.
- The citations: `thesis/review/METHODS_AND_SOURCES.md`. A source that isn't there is verified before it's cited.

**Assumptions.**
1. `thesis/CS01-ESFCATPSADCP-FINALMANU.docx` is the client's latest manuscript. Every find text comes from it, so a newer copy would need the list checked again.
2. Chapter III describes methods; the results stay in Chapter IV. Where Chapter III already reports a result, as "Preliminary Result" does, it's corrected to agree rather than removed.
3. The manuscript's Word file is never edited; the client applies the list.

**Commands.**
```
python3 -I <scratchpad>/check_finds.py     # every "Find" text occurs in the manuscript (below)
```
`npm run calibrate` isn't run, because it would refit; numbers are compared with the saved files instead. No code in the app changes, so `npm test`, `npm run typecheck` and `npm run build` aren't affected.

**Where it lives.** The three deliverables above. Nothing in `backend/` or `frontend/` changes. The Chapter IV file is edited as in the docx skill: unpack, edit `word/document.xml`, repack, validate, render to PDF and look at the changed pages.

**Style.** The list is written for the client, in plain words, like the other review documents. For example:

```markdown
### Process of Tuning

**Find:** "Process of Tuning (No Training or Fine-Tuning)"
**Replace with:** "Process of Tuning and Training"
**Why:** the calibration, a model trained on the panel's results, was adopted on 2026-10-29.
```

Replacement text uses the manuscript's terms ("rated concept papers", "Title Proposal"), and no student names.

**Testing.**
- A throwaway script extracts the manuscript's text and checks that every "Find" text occurs in it, and in the section the entry names. A find text that occurs more than once is lengthened until it's unique, or the entry says which occurrence.
- After the list is written, search the extracted manuscript for `train`, `fine-tun`, `calibrat`, `Qwen 2.5`, `no model` and `does not`, and account for every hit in Chapters I–III: covered by an entry, or fine as it is (for example, a paragraph about other studies' fine-tuning).
- Each number in the new text, and each in Chapter IV, is traced to its source file; anything that can't be traced is left out or raised with the developer.
- Calibration arithmetic in new text is recomputed from `CALIBRATION` (68 → 78.8 → 79, 64%).
- The edited Chapter IV is rendered and its changed pages are viewed.

**Boundaries.**
- *Always:* say what was actually done, including that the calibration failed its score rule and was adopted anyway at the System Expert's request; separate "Qwen" from "the calibration" every time; state that the fine-tuning couldn't run, not that it lost.
- *Ask first:* changing a result's meaning in Chapter IV (not just a typo or a number that differs); anything that would change a research question or objective; anything the source files can't settle.
- *Never:* call the calibration validated; say Qwen was trained; name a student or quote a real paper; cite a source that wasn't verified; edit the client's manuscript file; run new tests or change the system.

**Success criteria.**
- [ ] Every "Find" text passes the check, and every search hit above is accounted for.
- [ ] Once the list is applied, nothing in Chapters I–III contradicts the system or Chapter IV about training, the calibration, the fine-tuning attempt or the score shown to users.
- [ ] Every new method has a verified citation, and each citation is in the list's Literature Cited entries.
- [ ] Chapter IV's numbers all trace to saved results, and any fix is listed in the developer's summary.
- [ ] `MANUSCRIPT_INCONSISTENCIES.md` and the new list don't disagree.

**Out of scope.** Editing the manuscript file; restyling or shortening Chapter III beyond what's wrong; page numbers and the table of contents; new tests; new figures as images; the wider Chapter I and II inconsistencies already listed in `MANUSCRIPT_INCONSISTENCIES.md`, unless they contradict the calibration.

## Edit profile (decided 2026-11-07)

Any logged-in user (student, faculty or admin) can change their own **name** and **password**. Until now only an admin could change anything about an account, even a misspelled name. Admins can still change anyone's name, email, role, program and password on the Users page; that is unchanged.

- **Where:** clicking your name in the top bar opens `/profile`. Like `/how-it-works`, it's allowed for every role, outside the role's own paths.
- **Two forms on one page, each saved on its own:**
  - **Name:** a text box prefilled with the current name, saved with `PUT /api/auth/me` `{ name }`. Blank is refused, and surrounding spaces are trimmed (`requireString`). The top bar shows the new name straight away, because the page updates the shared `AuthProvider` user. Proposals, reviews and reviewer lists read the name from `users`, so they show it too. Notifications already sent keep the name they were written with.
  - **Password:** current password, new password, and the new one again. Saved with `PUT /api/auth/me/password` `{ currentPassword, newPassword }`. The two new boxes must match, checked in the browser only, since the server never sees the second copy.
- **The server checks the current password** with `verifyPassword`. If it's wrong: 400 `Current password is incorrect`, and nothing changes. Wrong current passwords count towards the same lockout as logging in (5 in a row lock the email for 15 minutes, for both). Otherwise someone at a computer left logged in could guess the password by trying many and then lock the owner out.
- **The new password** follows the existing rule (at least 8 characters, `checkPassword`).
- **After a password change,** this session stays logged in and every other session of that user is deleted. That matches an admin reset, which ends them all.
- **Email, program and role can't be changed here.** Both routes read only `name`, or the two password fields. Any other field in the body is ignored, so the server enforces this, not just the form.
- **Code:** two functions in `backend/modules/auth/service.ts`:
  - `renameSelf(db, user, name)`;
  - `changeOwnPassword(db, user, token, currentPassword, newPassword)`.

  Both routes go in `auth/routes.ts`, behind `requireRole()`. The page is `frontend/src/pages/Profile.tsx`, and the calls go in `frontend/src/api/auth.ts`.
- **Tests,** API tests in `backend/modules/auth/`:
  - renaming changes `/me`;
  - a blank name gets 400;
  - `email`, `role` or `program` in the body are ignored;
  - a wrong current password gets 400 and the old password still logs in;
  - a short new password gets 400;
  - a sixth wrong current password gets 429, and so does logging in;
  - a correct change makes the new password log in and the old one fail;
  - this session still works, and another session of the same user is logged out;
  - logged-out requests get 401.

  The page is checked by hand in the browser with a throwaway database.
- **Out of scope:**
  - changing your own email, program or role;
  - "forgot password" by email;
  - profile pictures;
  - deleting your own account.

## Persona chat

Students brainstorm with three personas that mirror the real roles in the Undergraduate Thesis course. **They are one model with three prompts, not three models:** every reply comes from `qwen3.5:9b`, and only the instructions placed before the conversation differ. Nothing is trained per persona.

| Persona | Role in the course | Focus |
|---|---|---|
| Research Adviser | Thesis adviser | Research direction, whether the topic is researchable, the gap, novelty, title framing, objectives alignment. The main brainstorming partner. |
| ML/Systems Expert | Technical critic | Whether the model or system can be built in the time available, the dataset, the evaluation method. For BSIT and MIT: architecture, tech stack, deployment feasibility. |
| Academic Editor | English and format critic | Wording (including title wording), the LSPU format, SMART objectives, whether the RRL is synthesized rather than listed. |

Each persona has a variant per program (BSIT, BSCS, MIT), chosen from the student's account.

How a reply is built (`chat/prompt.ts`, with the wording in `prompts/chat.md` and `prompts/focus.md`):

1. **System prompt** = the persona's role and focus for the student's program, plus rules shared by all three: use only the student's text and the context given; never invent citations, datasets or results; say what is missing instead; don't write the proposal or a section for the student; keep replies under about 150 words unless asked for more; plain text.
2. **Context**, rebuilt for every message: if the chat belongs to a proposal, the proposal's current sections and its latest ESPA evaluation (score, verdict, weaknesses); past CCS research with similar titles, and up to 3 related past studies with their abstracts, for the proposal, or for the student's first message when there is no proposal (`similarity` module).
3. **History:** the most recent messages of the conversation, so follow-up questions work. Older messages are dropped to stay within the 12,288-token context.

The browser sends only the persona id (`adviser`, `systems_expert`, `editor`) and the message, never prompt text. The reply streams to the browser as it is generated (on a CPU laptop a full reply takes roughly 20–60 seconds) and is saved when complete, even if the student leaves the page. Temperature is 0.3: brainstorming benefits from some variety, and unlike scoring, chat replies don't need to be reproducible.

Conversations are private to the student: faculty and admins can't read them. Each proposal has one chat (asking for it again returns the same one); free brainstorms can be as many as the student likes. Because a 7B model can still invent sources despite the rules, the chat screen tells students to check any study, dataset, tool or statistic it names.

## Concept paper sections

**The concept paper form (decided 2026-10-20).** Real concept papers (two samples in `datasets/concept_papers/`) all use the same LSPU CCS form: A. Basic Information (Project Title, Topic, Proponent), B. Technical Description, Statement of the Problem, General and Specific Objectives, How did others solve the problem?, How do you intend to solve the problem?, Target users / Beneficiaries, Significance of study, References. What varies between papers is only how students fill the free-form Technical Description box (an introduction in one paper, a research design and limitations in another). So the rated papers have **one column per box**, copied as-is:

| Column | Template box | What to copy |
|---|---|---|
| `paper_id` | — | Year, program code and folder number, matching the folder in `datasets/concept_papers/`, e.g. `2025-CS-01` |
| `program` | — | `BSCS`, `BSIT` or `MIT` |
| `year` | — | Year of the Title Proposal |
| `title` | Project Title | The title exactly as written |
| `topic` | Topic | The keywords line |
| `technical_description` | B. Technical Description | The **whole box** as-is, sub-headings included, however the student structured it (introduction, research design, data collection, limitations…) |
| `problem` | Statement of the Problem | Including the numbered research questions |
| `objectives` | General and Specific Objectives | Both parts |
| `related_work` | How did others solve the problem? | |
| `proposed_solution` | How do you intend to solve the problem? | Including the framework explanation. Write each figure as `[Figure: caption]`, e.g. `[Figure: Conceptual Framework]` |
| `beneficiaries` | Target users / Beneficiaries | |
| `significance` | Significance of study | |
| `references` | References | Blank if the paper has none (that itself matters: panels notice missing references) |

The proponents' names are not recorded.

**ESPA uses the same sections (done 2026-10-20).** The editor, the evaluation prompt, the quality gate, the chat context and the faculty view all read the shared `SECTIONS` list in `backend/modules/evaluation/types.ts`. Each section's `key` is the dataset column above; its `label` is the box's heading on the form, which is what students see and what the model is given (e.g. "How did others solve the problem?"). The idea check describes a proposal by its title, topic, technical description, problem and objectives. `references`, like every section, may be left empty. The first build used 8 sections (`title`, `introduction`, `gap`, `problem`, `description`, `objectives`, `rrl`, `methodology`) that don't match the form; `openDatabase` rewrites papers and evaluation snapshots saved with them (introduction + gap + description → technical_description, rrl → related_work, methodology → proposed_solution), so no text is lost.

**Past CCS research (decided 2026-10-20):** one list of past theses and department studies, replacing the separate past-theses list and Knowledge Base, which served the same purpose. Each record is `code` (catalog number or another unique code), `title`, `abstract`, `program`, `year`. The abstract replaces the Knowledge Base's hand-written problem, methodology and tools: it already contains them, it's copied rather than written by faculty, and it lets the idea check catch paraphrases (`docs/decisions/008-one-past-research-list.md`). Admins import it as a CSV. Until the client's list arrives, `seed` loads `datasets/samples/past_research.csv`: the 84 real but outdated library titles (no abstracts) and the old app's 100 unreviewed example entries. Similar titles are passed to the model when scoring, so sample titles can affect its output until the real list replaces them.

**Title length limit (decided 2026-11-07).** The Project Title is capped at **255 characters**, so a pasted paragraph or keyboard-mashed text can't fill the proposal list and every page that shows the title. Real titles fit with room to spare: the longest of the 53 past studies in `datasets/final/past_research_2026.csv` is 203 characters, and the longest of the 7 rated concept papers is 171.

- **One constant:** `MAX_TITLE_LENGTH = 255`, next to `SECTIONS` in `backend/modules/evaluation/types.ts`. The editor already imports that file, so the server and the box can't disagree.
- **The box stops at 255:** while the title is open, the editor's textarea gets `maxLength={MAX_TITLE_LENGTH}`. The browser then refuses more typing and cuts pasted text at 255, with no extra code.
- **Visual feedback:** under the title box, a counter such as `230 / 255` appears once the title reaches 200 characters, which only the longest real titles do. At 255 it turns the app's error red (`text-red-800`) and reads `255 / 255 · Character limit reached`. It sits in an `aria-live="polite"` region so screen readers announce it. Other sections keep their word count only.
- **The server refuses longer titles:** `parseSections` (`backend/modules/proposals/service.ts`) rejects a `title` over 255 characters with `400 "Project Title" is longer than 255 characters`. This applies to creating and to saving, so calling the API directly can't bypass the box. The other sections keep their 30,000-character limit.
- **Existing over-long titles are not changed:** the database is left alone, and those proposals still open and show their full title. Saving one is refused until the title is shortened. The box shows the counter in red over the limit (for example `300 / 255`), and the save error tells the student why. With `maxLength`, a browser allows deleting but not adding.
- **Characters** means what both JavaScript's `.length` and the textarea's `maxLength` count (UTF-16 code units), so the box and the server always agree.
- **Tests:** one API test in `backend/modules/proposals/proposals.test.ts`:
  - a 255-character title saves;
  - a 256-character title gets 400, on both create and save.

  The box and the counter are checked by hand in the browser (`npm run dev`, with a throwaway database). Checks:
  - typing stops at 255;
  - pasting 1,000 characters keeps the first 255;
  - the counter appears at 200 and turns red at 255.
- **Out of scope:**
  - limits on the other sections;
  - word-count limits;
  - shortening existing titles;
  - a title limit taken from a CCS rule. None is known; if one turns up, change the constant.

`datasets/samples/concept_papers.json` is a tentative dataset: the section text is real, but `rater_id`, `final_score`, `verdict` and `comments` are placeholders. Its papers may be used as test inputs; its scores are never seeded or used as ground truth.

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Language | TypeScript (strict) | Server runs `.ts` directly through Node's type stripping, with no build step; Vite handles the frontend |
| Runtime | Node.js 22.18+ (dev machine has 26) | Needed for type stripping without a flag |
| Backend | Express 5 | Catches errors from async route handlers natively (Express 4 needs a wrapper) |
| Database | SQLite through built-in `node:sqlite` | No native build step; replaces `sqlite3` |
| Password hashing | Built-in `node:crypto` `scrypt` | No bcrypt dependency |
| Sessions | Random token in an httpOnly cookie, stored in SQLite | |
| LLM | Ollama REST API, `qwen3.5:9b` (thinking off), through built-in `fetch` | |
| Frontend | React 18 + Vite | CRA is deprecated |
| Styling and icons | Tailwind CSS 3, lucide-react | Same as the old app, for the same look |
| Tests | Built-in `node:test` | No test framework dependency |

Dropped from the manuscript and old app: Python, Flask, PyTorch, Hugging Face, the 3 fine-tuned models, Axios, Framer Motion, `natural`, `compromise`, `sentiment`, `node-fetch`, `body-parser`, `cors` (same origin in production; Vite proxies in dev).

## Commands

```
npm install                 # installs backend/ and frontend/ (npm workspaces)
npm run dev                 # server on :5000 (node --watch) + Vite on :5173 with a proxy to :5000
npm test                    # node --test backend/
npm run typecheck           # tsc --noEmit for backend/ and frontend/
npm run build               # builds frontend/ into frontend/dist
npm start                   # production: Express serves the API and frontend/dist on :5000
npm run seed                # loads the sample past research into SQLite, creates the first admin (ADMIN_EMAIL / ADMIN_PASSWORD, or a generated password printed once)
```

Env (`.env`, with defaults; all listed in `.env.example`): `PORT=5000`, `DB_PATH` (default `backend/espa.db`), `OLLAMA_URL=http://localhost:11434`, `OLLAMA_MODEL=qwen3.5:9b`, and for `npm run seed` only, `ADMIN_EMAIL` (default `admin@espa.local`) and `ADMIN_PASSWORD` (default: generated and printed once).

## Project structure

```
backend/
  index.ts              → opens the database, starts listening
  config.ts             → reads env and .env once (used by index.ts and seed.ts)
  db.ts                 → SQLite connection and schema (the only file that creates tables)
  app.ts                → builds the Express app: mounts each module's router, serves frontend/dist (used by index.ts and API tests)
  seed.ts               → imports the sample past research, creates the first admin
  shared/               → code used by more than one module (http errors, validation helpers, the Ollama client)
  modules/
    auth/               → accounts, sessions, role middleware
    proposals/          → concept papers, evaluations history, faculty reviews
    similarity/         → title check (Jaccard), related past research (word overlap), past-research import
    evaluation/         → quality gate, prompt, Ollama client, parsing, verdict
    admin/              → users, overview, past research import routes
    chat/               → persona chat: conversations, persona prompts, streamed replies
frontend/
  src/
    main.tsx, App.tsx   → routing by role
    api/                → typed fetch client, one file per server module
    components/ui/      → generic building blocks (Button, Card, Badge, Field, Table, Spinner…)
    components/layout/  → app shell, top navbar, page header, auth backdrop
    features/<module>/  → components and hooks for one module (e.g. EvaluationReport, TitleCheck)
    pages/              → one file per screen; composes features and ui, holds no business logic
docs/
  architecture.md       → modules, data flow, the AI pipeline, in plain language
  decisions/            → one short ADR per major decision
datasets/
  final/                → the datasets ESPA actually uses: past research for the app, and the 2026 rated papers (CSVs only)
  samples/              → development and demo data: concept papers (placeholder labels), past research (real but outdated titles, unreviewed examples)
  to_collect/           → templates for data the client still has to provide
thesis/
  CS01-ESFCATPSADCP-FINALMANU.docx → the client's final manuscript (Ch. I–III)
  CHAPTER4_RESULTS_AND_FINDINGS.docx → Chapter IV
  review/               → code and manuscript review notes
scripts/dev.ts          → runs server and web dev servers together (no extra dependency)
SPEC.md, README.md
```

Each server module folder has the same shape, so every module reads the same way:

```
modules/evaluation/
  routes.ts         → HTTP only: parse the request, call the service, send the response
  service.ts        → the module's public functions (other files in the folder, like rubric.ts, are internal)
  types.ts          → the module's data types (imported by frontend/ too)
  *.test.ts         → tests next to the code
  README.md         → what the module does, its public functions, what it depends on
```

## Modularity rules

1. **Modules talk through `service.ts` only.** A module never imports another module's `routes.ts` or internal files, and never queries another module's tables directly. One exception: `auth` also exposes `middleware.ts` (`requireRole`, `currentUser`), because other modules' routes need it and `service.ts` can't import Express.
2. **Dependencies point one way:** auth ← proposals → evaluation → similarity; chat → proposals, similarity; admin → auth, proposals, similarity. No cycles.
3. **Logic doesn't know about HTTP.** `service.ts` never imports Express. That keeps it testable and reusable (the later evaluation script will call `evaluation/service.ts` directly, without the web server).
4. **External systems sit behind one client each.** Ollama is reached only through `shared/ollama.ts` (moved from `evaluation` when `chat` became its second user), so tests can stub it and a different model only touches one file.
5. **Configuration lives in one place per concern:** sections and verdict bands in `evaluation`, every prompt's wording in `prompts/` (plain text the client and panel can read and edit; `prompts/README.md`), env vars read once in `config.ts`.
6. **Frontend reuse rule:** a UI pattern used on two or more screens becomes a component in `components/ui` or `features/`; a pattern used once stays in its page. Pages compose; they don't style raw HTML repeatedly.
7. **No speculative abstraction:** no interface with one implementation, no plugin system, no generic repository layer. Modular means clear boundaries, not more layers.

## Data model

```
users        id, name, email UNIQUE, password_hash, role (student|faculty|admin), program, created_at
sessions     token PK, user_id, created_at
proposals    id, student_id, program, title, sections JSON, created_at, updated_at
evaluations  id, proposal_id, sections JSON (snapshot), final_score, verdict,
             feedback JSON, warnings JSON, model, created_at
reviews      id, proposal_id, faculty_id, final_score, verdict, comments, created_at
past_research id, code UNIQUE, title, abstract, program, year NULL
chats        id, student_id, proposal_id NULL UNIQUE, title, created_at, updated_at
chat_messages id, chat_id, role (user|assistant), persona NULL, content, created_at
```

Each submission creates an `evaluations` row, so the revision history is the list of evaluations. `final_score` and `verdict` hold Qwen's raw output; the app shows them calibrated ("Calibrated score"). `reviews` uses the same shape as the planned `panel_ratings.csv`, so faculty reviews made in the system can later feed the rated papers. A chat's `title` is taken from its first message. `persona` is set on assistant messages, so switching personas mid-conversation shows who answered each reply; deleting a chat deletes its messages.

## API

```
POST /api/auth/register      student self-registration
POST /api/auth/login         sets session cookie
POST /api/auth/logout
GET  /api/auth/me
PUT  /api/auth/me            own name (see "Edit profile")
PUT  /api/auth/me/password   own password; needs the current one

GET  /api/proposals          student: own; faculty/admin: all
POST /api/proposals          student
GET  /api/proposals/:id      owner, faculty, admin; includes evaluations (calibrated score, verdict and outlook, plus rawScore and rawVerdict) and reviews
PUT  /api/proposals/:id      owner
POST /api/proposals/:id/evaluate   owner; runs the pipeline, stores and returns the evaluation
POST /api/proposals/:id/reviews    faculty

POST /api/similarity/title   live duplicate check while typing the title

GET    /api/chats             student: own conversations, newest first
POST   /api/chats             student; optional proposalId (must be their own; returns its existing chat if any)
GET    /api/chats/:id         owner; includes messages
DELETE /api/chats/:id         owner
POST   /api/chats/:id/messages   owner; { persona, content }; streams the reply as text, then saves it

GET/POST/PUT/DELETE /api/users     admin
GET  /api/admin/overview     admin; totals for the dashboard
GET  /api/research, POST /api/research/import   admin; import body { csv, replace? } (the CSV file's text)
GET  /api/health             includes whether Ollama is reachable
```

## Screens

Same general style as the old app: dark green (#004d40) and white, a sticky green top navbar, square-cornered bordered panels, uppercase bold headings and labels, dashboard tiles, a serif font in the paper editor, and the green gradient on public pages. Theme colors are Tailwind tokens (`brand`, `surface`).

- Landing, Login, Register, How it works (public; see "How it works page")
- Profile, for every role: change your own name and password (see "Edit profile")
- Student: My Proposals, Proposal Builder (with live title check and an "Ask an adviser" button that opens the proposal's chat), Evaluation Result (with history), Brainstorm (conversation list, persona picker, streamed replies)
- Faculty: Papers to review, Proposal Review (ESPA's evaluation next to the review form)
- Admin: Overview, Users, Proposals, Past research

## Code style

TypeScript, strict mode, ES modules. Server code uses **erasable syntax only** (no `enum`, `namespace` or parameter properties) so Node can strip the types; use union types instead of enums. Import local files with the `.ts` extension. No classes unless needed. Small named functions; one module per concern; types shared between server and web live in the server module that owns them; comments only where the "why" isn't obvious.

```ts
// backend/modules/similarity/service.ts
const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => !STOPWORDS.has(w)) ?? []);

export function jaccard(a: string, b: string): number {
  const A = words(a), B = words(b);
  const shared = [...A].filter((w) => B.has(w)).length;
  return shared / (A.size + B.size - shared || 1);
}
```

React: function components and hooks only; state kept local or lifted to `App.tsx`; no state-management library. Components take typed props and don't fetch data themselves unless they're a `features/` component built for that.

### Self-documenting code

- **Names say what, types say shape.** `computeVerdict(score: number): Verdict`, not `calc(x)`. No abbreviations except well-known ones (`id`, `kb`, `llm`).
- **Domain words match the panel's words:** `concept paper`, `verdict`, `Approved with Revisions`, `panelist`, `past research`. A faculty member reading a type or function name should recognise the term.
- **Small functions, one job each.** If a function needs a comment to explain *what* it does, rename or split it.
- **Every exported function and type gets a one-line TSDoc comment** saying what it's for (not how). Comments inside functions only explain *why* (a threshold, a workaround, a decision).
- **No magic numbers.** Thresholds, limits and timeouts are named constants next to the code that uses them.

## Testing strategy

- `node:test`, files next to the code (`backend/modules/*/*.test.ts`).
- **Test first (TDD)** where the correct answer is known in advance: verdict mapping, quality gate, Jaccard and title matching, LLM JSON parsing, and access-control rules.
- **Test after** for routes and database glue: one API test per route.
- **Not unit-tested:** UI (checked manually) and prompt or score quality (checked later by the evaluation script against panel scores, since LLM output has no exact expected value).
- **Unit:** Jaccard and title matching, the quality gate, JSON parsing (including malformed LLM output), verdict mapping, password hashing.
- **API:** each route against an in-memory SQLite database with Ollama stubbed; covers role checks (a student can't read another student's proposal, only faculty can review).
- **Manual:** one end-to-end run per role in the browser with real Ollama before calling a slice done.
- No frontend unit tests and no coverage target.

## Documentation

Written for someone who knows basic web development but has never seen ESPA: a new student maintainer, a panelist, or an expert asking how the AI works. Plain language, short sentences, a table or diagram where it's clearer than prose.

| Document | Audience | Contents |
|---|---|---|
| `README.md` | Anyone | What ESPA is and does, shown with screenshots; links to the other guides |
| `GETTING_STARTED.md` | Non-developers setting it up | Setting ESPA up on one laptop, step by step |
| `HOW_IT_WORKS.md` | Anyone | How ESPA scores a paper and how the chat works, in plain language |
| `DEVELOPMENT.md` | Developers | Requirements, install, seed, run, test, deploy on the LAN, research scripts |
| `docs/architecture.md` | Maintainers, experts | Module map with dependencies, how a request flows, the data model, **the AI pipeline step by step** (also the basis for the expert consultation) |
| `docs/decisions/NNN-title.md` | Maintainers, thesis writers | One ADR per major decision: context, decision, consequences. Initial set: holistic scoring; no fine-tuned models; verdict bands; TypeScript with Node type stripping; `node:sqlite`; local Ollama only; chat personas are prompts, not models |
| `backend/modules/*/README.md` | Maintainers | What the module does, its public functions, what it depends on |
| TSDoc on exports | Maintainers (shown in the editor on hover) | One line per exported function and type |

Docs are updated in the same change as the code they describe. A task isn't done if its module README or `architecture.md` is out of date.

## Boundaries

- **Always:** run `npm test` and `npm run typecheck` before committing; validate request bodies at the API; hash passwords; check the role on every protected route; keep prompts, sections and verdict bands in one place each.
- **Ask first:** adding a dependency, changing the data model after it's built, changing the pipeline steps, anything that changes what the manuscript would have to say.
- **Never:** store passwords in plain text; store app data in localStorage (a session flag at most); fabricate scores or metrics; call cloud AI APIs; commit `.env` or `espa.db`.

## Success criteria

1. `npm install && npm run seed && npm start` on a fresh machine with Ollama running gives a working app on one port.
2. A student on computer A submits a concept paper; a faculty member on computer B sees it and its evaluation.
3. An evaluation returns a final score, a verdict, strengths and weaknesses with evidence quotes, and an improvement plan. Re-running the same paper gives the same score within ±3 points.
4. A paper whose title matches past CCS research shows a duplicate warning with the matched title and percentage.
5. A paper under 80 words is rejected without calling the LLM.
6. Malformed LLM output never produces a score.
7. Students can't see other students' proposals; only faculty can submit reviews; only admins can manage users.
8. `npm test` and `npm run typecheck` pass.
9. The UI is recognisably the same style as the old app.
10. The modularity rules hold: no cross-module imports except through `service.ts`, no Express in any `service.ts`, no dependency cycles.
11. Persona chat: a student can chat without a proposal; a follow-up question that depends on an earlier message is answered in context; replies stream; the persona prompt comes only from the server; students can't open each other's chats and faculty and admins get 403 on `/api/chats`.
12. Every module has a README, every exported function has a TSDoc line, and `docs/architecture.md` explains the AI pipeline well enough for a non-developer to follow.

## Out of scope for this build

Per-criterion scores and weights (no panel data to check them against), the 3 fine-tuned models and the Flask service, weighted model fusion, Deep Linguistic Analysis, the writing assistant, separate or fine-tuned models per chat persona, faculty or admin access to student chats, web search in the chat, internet plagiarism checking, adjustable rubric weights in the UI, the activity log, the evaluation-metrics page, file upload (DOCX/PDF) for concept papers, email, password reset, and preparation for the expert consultation. The alignment methods come after this build (see "Alignment with the panel"). The manuscript's speed claims (2–4 s chat replies and 8–12 s evaluations, line 1059; ≤15 s mean response time at 5 concurrent users, line 1979) assume a GPU and are not targets: ESPA runs on a CPU laptop for the defense, and the measured times go into `MANUSCRIPT_INCONSISTENCIES.md`.

## Open questions

1. ~~Concept paper headings~~ Resolved 2026-10-20: one section per box of the LSPU CCS concept paper form (see "Concept paper sections"). The 8 sections recorded on 2026-10-19 were wrong; the app was changed to match.
2. ~~The 70–74 gap~~ Resolved: Disapproved is below 75.
3. ~~Self-registration~~ Resolved: students register themselves; admins create faculty and admin accounts.
4. ~~Deployment machine~~ Resolved: plan for CPU. Ollama uses a GPU automatically if one is present, so no code is needed for it. On CPU an evaluation may take 1–3 minutes, so: the Ollama call gets a 10-minute timeout and is always streamed (Node's fetch gives up if response headers take more than 5 minutes, and a raised timeout doesn't change that; an unstreamed answer only sends headers when it's finished, which broke on a 5-minute paper on 2026-10-20); the evaluation is saved on the server even if the student closes the page; and the UI shows a "this can take a few minutes" message.
5. ~~Faculty reviews~~ Resolved: students can see faculty reviews of their own proposals.
6. ~~AI chat~~ Resolved 2026-10-19 with the client: students use it to brainstorm, with or without a proposal; the three personas are real course roles; conversations are saved and private; streamed replies of 20–60 s on a CPU laptop are acceptable, since ESPA runs on one laptop for thesis purposes only.
7. **Are panelists' individual scores recorded independently?** If panelists discuss a paper before writing their scores, the individual scores are not independent: panelist-to-panelist agreement is inflated and per-panelist modeling isn't meaningful. Ask the client before planning that extension.
