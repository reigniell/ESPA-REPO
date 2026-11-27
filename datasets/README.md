# ESPA datasets

Only real, sourced data goes in `final/`. Generated or unsourced data stays out (see bottom). What to collect, and why, is explained for the client in `thesis/review/DATASETS_NEEDED.md`.

## final/: the datasets ESPA uses

Only real, sourced data as CSV, in the formats of `to_collect/`.

| File | What | Used by |
|---|---|---|
| `past_research_2026.csv` | Past CCS studies (`code, title, abstract, program, year`) for the duplicate checks: all 53 batch 2026 theses (17 BSCS, 36 BSIT), taken from `past_theses/`. Year is the batch, so it's 2026 even where a cover is dated Nov/Dec 2025 | **The app:** import it on Admin → Past research (without "Replace" to keep the sample records, or with it once the real list is complete) |
| `rated_papers_2026_concept_papers.csv`, `rated_papers_2026_panel_ratings.csv` | The 2026 concept papers and their panel ratings (the rated papers's two tabs) | The evaluation script: `npm run evaluate -- datasets/final/rated_papers_2026` (the shared name, without the suffix) |
| `calibration_dataset.csv` | The trained calibration's training data, exactly what the line was fitted on: one row per paper (23: 16 from 2025, 7 from 2026). `qwen_raw_score` is Qwen's V0 score (the input); `panel_score` is the panel's average (the target), blank when the paper was Disapproved; `censored` is 1 for those, whose score is known only to be below 75. Written by `npm run calibrate` from the sources above, so don't edit it by hand | The manuscript (the calibration's dataset table); refitting from it alone gives the same line |

**Adding past theses:** a thesis PDF's cover page gives the title, program and year, and its abstract page the abstract; only those two pages are needed. Put each batch in its own `past_research_<year>.csv`, one row per thesis. The `code` must never be reused: use the library catalog number if there is one, otherwise the year and file name (e.g. `2026-CS4B-05`). Authors and advisers aren't recorded. Scanned (image-only) PDFs need OCR before their text can be read.

## Sources and results

| Path | What |
|---|---|
| `concept_papers/<paper_id>/` | The scanned or typed documents behind the rated papers: `CP` (concept paper), `RS` (Rating Sheet), `SOR` (Summary of Recommendations). One file is `CP.pdf`; a document in several files is numbered `CP_00.jpg`, `CP_01.jpg`… |
| `rated_papers_2025.xlsx` | 2025 concept papers with their panel ratings (tabs `concept_papers`, `panel_ratings`), for the evaluation script: `npm run evaluate -- datasets/rated_papers_2025.xlsx` |
| `past_theses/` | The cover and abstract pages of each thesis behind `final/past_research_2026.csv` (the full theses are too large for git), named by section and group (e.g. `CS4B-05.pdf`) |
| `concept_paper_dataset_.xlsx` | The client's working copy of the collection workbook (not read by ESPA) |
| `results/` | One file per evaluation run: `<workbook>.<version>.<model>[.<label>].json`, e.g. `rated_papers_2025.v0.qwen3.5-9b.reworded.json`; the pilot is `<workbook>.pilot.<model>.json`. Runs always save here, wherever the workbook is |

These files name panelists, students and advisers, and quote students' work; the developer approved committing them on 2026-10-22. `concept_papers/IT_CHECKLIST.csv` is a personal tracker: don't commit it.

## to_collect/ (templates: header row only)

Build them as one Google Sheets workbook with four tabs and export each tab as CSV. Line numbers refer to the earlier `thesis/manuscript.md` (removed 2026-10-27, still in the git history); the current manuscript is `thesis/CS01-ESFCATPSADCP-FINALMANU.docx`.

| File | One row per | Columns | Used for | Minimum |
|---|---|---|---|---|
| `concept_papers.csv` | concept paper | `paper_id, program, year`, then one column per box of the concept paper form: `title, topic, technical_description, problem, objectives, related_work, proposed_solution, beneficiaries, significance, references` (table below) | The rated papers (with the next file), for the evaluation script | 50 papers |
| `panel_ratings.csv` | panelist per paper | `paper_id, panelist, final_score, verdict, recommendations` | The rated papers: each panelist's own Rating Sheet score and verdict, and their Summary of Recommendations | 2+ panelists per paper |
| `past_research.csv` | past CCS study | `code, title, abstract, program, year` | Both duplicate checks; **imported on the admin Past research page** | As many as the library has |
| `duplicate_tests.csv` | test case | `test_id, case_type, program, query_title, query_abstract, expected_code, notes` | Measuring the duplicate checks (L2029–2041) | ~10 per case type |

The concept paper columns follow the boxes of the LSPU CCS concept paper form (decided 2026-10-20). Students fill the free-form Technical Description box differently, so each **box** is copied into its column as-is rather than splitting text by its sub-headings:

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

Rules per column:

- `program`: `BSCS`, `BSIT` or `MIT` (the importer also accepts the library catalog's spellings such as `B.S. INFO TECH`).
- `code` (past research): the library catalog number, or any code that is unique and never reused. `year` and `abstract` may be blank when unknown; without an abstract the AI judges that study by its title only.
- `panelist`: the panelist's surname, spelled the same on every paper, or `panel` when comments can't be tied to one panelist. The workbook therefore names panelists: keep the repository private.
- `final_score`: the total as written (decimals kept). Blank for Disapproved papers, which have no score on the form; never fill in a guess.
- `verdict`: `Approved`, `Approved with Revisions` or `Disapproved`, as written on the Rating Sheet.
- `case_type`: `exact` (a past title copied), `paraphrase` (a past study's idea in new words) or `unrelated` (similar words, different topic). `expected_code` is the `code` of the past study it should match, blank for `unrelated`. Test cases must **not** be added to `past_research.csv`, or the check finds them because they're stored there.

De-identify student names and get CCS Research Committee approval before collecting (Data Privacy Act of 2012).

## samples/

Data for development and demos only, never ground truth: placeholder labels, unverified entries, or real records that aren't the dataset ESPA will use.

| File | Records | Source | Limits |
|---|---|---|---|
| `concept_papers.json` | 15 | Client's typed concept papers (all BSCS 2025) | Section text is real, typed under the old 8 sections and converted to the form's boxes (introduction, gap and description were merged into `technical_description`; topic, beneficiaries, significance and references are empty). `rater_id`, `final_score`, `verdict` and `comments` are placeholders. Older one-file format; real data uses `concept_papers.csv` and `panel_ratings.csv`. |
| `past_research.csv` | 184 | Merged from the old app's two files (see below) | Loaded by `npm run seed`. **Not the dataset ESPA will use.** Rows `THCD…` (84): real library theses, titles only, outdated (2017–2023), 81 BSIT, 3 BSCS, 0 MIT. Rows `CCS-…` (100): the old app's Knowledge Base, likely hand-written examples never reviewed by faculty; their "abstract" is the entry's problem, methodology and tools joined into one sentence, and their year is blank. Treat any duplicate warning based on them as a demo. |

The two old files were `ESPA/data/pastTheses.json` (library catalog; authors were dropped, since ESPA doesn't use them) and `ESPA/data/ccsKnowledgeBase.json`.

## Not valid — do not train or evaluate on these

- `notebook_outputs/*.csv`, `*.xlsx`: generated with `random.choice` / `random.uniform` in the Colab notebooks.
- `ESPA/data/ccs_evaluated.json`, `train_set*`, `val_set*`, `test_set*`: template text (`rebuild_training_data.py`), unsourced scores; proposal text is derived from the score.
- `ESPA/data/ccsKnowledgeBase.json`: 100 entries, likely hand-written, unverified against real CCS research. Usable as example research only after faculty review.
- `ESPA/data/cleaned_dataset.json`: `preprocess.py` output of the old thesis list; regenerate rather than copy.
