# evaluation

Turns a concept paper into ESPA's evaluation: a score from 0 to 100, a verdict, strengths, weaknesses, an improvement plan and duplicate warnings. Uses Qwen 3.5 9B running locally through Ollama.

## The pipeline, step by step

| Step | What happens | Uses the AI model? | File |
|---|---|---|---|
| 1. Quality gate | The paper needs at least 80 words in at least 2 sections. Otherwise it's rejected with the reason, and the model isn't called (thin papers make models invent content). | No | `quality.ts` |
| 2. Title check | The title is compared with every past CCS study's title (Jaccard similarity, see the `similarity` module). Matches of 40% or more become warnings. | No | `similarity` module |
| 3. Idea check | The 3 past studies whose title and abstract share the most words with the proposal's title, gap, problem, description and objectives are sent to the model with their abstracts. It judges whether the proposal is the same idea. Skipped when none overlap. | Yes | `prompts/duplicate-check.md`, `prompt.ts`, `service.ts` |
| 4. Scoring | The model reads the paper with the program's focus, the Rating Sheet criteria and verdict bands, and any duplicates from step 2. It lists weaknesses (each labelled critical, major or minor), strengths and improvement steps, then gives **one overall score**. | Yes | `prompts/evaluation.md`, `prompt.ts` |
| 5. Checking the answer | The answer must match a fixed JSON shape (score is a whole number 0–100, every list present). If it doesn't, the model is asked once more; if the second answer is also unreadable, ESPA reports an error. **ESPA never makes up a score.** Each strength and weakness has a `description` (the model's own sentence) and a `quote` copied from the paper. Every quote is looked up in the paper, and quotes that aren't there are marked as not found. A description that is only a severity word ("major") counts as unreadable, because the model once swapped the fields. | No | `parse.ts` |
| 6. Verdict | The score is mapped to the Rating Sheet bands: 86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved. | No | `rubric.ts` |

### Important limits

- **Scores are estimates, not validated.** Tested against panel ratings (SPEC, "Alignment with the panel"): the raw scores rank papers roughly in the panel's order but run about 20–30 points below it, and no version beat a paper-length baseline. The calibration below narrows the gap but failed its score rule. The app says the score is approximate; the quoted feedback is the main output. The pipeline itself doesn't adjust the model's score: `evaluateConceptPaper` returns it raw, and the calibration is applied when an evaluation is read.
- **The criteria are guidance, not separate scores.** The model considers Topic Alignment, Novelty, Purpose, RRL/System and Feasibility, but gives one number, the same way a panelist does.
- **Past research:** the seeded sample list until an admin imports the real one (`datasets/final/past_research_2026.csv`, see `datasets/README.md`).

## Model settings (`shared/ollama.ts`)

| Setting | Value | Why |
|---|---|---|
| Temperature | 0 | The same paper should get the same answer |
| Context | 12,288 tokens | Ollama's default of 4,096 silently cut off 6 of the 15 sample papers; the longest rated paper's prompt is ~7,400 tokens before the answer and any rated examples (raised from 8,192 on 2026-10-20). A warning is logged when a call nearly fills it |
| Timeout | 10 minutes, streamed | CPU-only machines took up to ~5 minutes per paper on the rated papers. Streamed because Node's fetch gives up when headers take over 5 minutes |
| Output format | JSON schema (`EVALUATION_SCHEMA` in `parse.ts`) | Ollama constrains the answer to this shape; weaknesses come before the score so the model critiques first |

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `evaluateConceptPaper(deps, paper, program, options?)` | Runs the whole pipeline. `options` (evaluation script only): rated `examples` for the prompt (V1) and `weightScore` for the probability-weighted score (V2, `weighted.ts`). Throws 422 (paper too thin), 502 (unreadable answer twice) or 503 (model unreachable). |
| `checkDuplicates(deps, paper)` | Steps 2–3 only: the similar titles, the shortlist of related past studies the model was shown, and the warnings. Used by `evaluateConceptPaper` and the Chapter 4 duplicate test. Throws 503 (model unreachable). |

`calibrate(rawScore)` in `calibration.ts` turns Qwen's raw score into what users see (SPEC "Calibrated score"): the trained calibration's score (1.53 × Qwen − 25.2, within 0–100), its verdict band, and an outlook, *Likely to pass*, *Uncertain to pass* or *Unlikely to pass*, from the model's chance that the panel's score is 75 or more (65% and 35% cutoffs), and that chance as a whole percent (`passChance`). The constants are the line fitted in `datasets/results/calibration.tobit.json` (a test checks they match). It was adopted after the calibration failed its score rule; only the 75 cutoff was tested. `evaluateConceptPaper` itself still returns Qwen's raw score.

`qlora.ts` is the fine-tuned Qwen comparison's logic (SPEC "Fine-tuned Qwen comparison"), used only by `npm run qlora-data` and `npm run qlora-compare`: the five folds, the training targets (Qwen's own answer with the panel's verdict and score; the spans the loss counts) and the three-way comparison with its win rule. `VERDICT_FIELD_SCHEMA` in `parse.ts` is the answer shape the fine-tuned model learns (a verdict before the score); only the evaluation script's `--verdict-field` sends it. Training runs in Colab (`scripts/qlora_train.py`, `scripts/colab_qlora.ipynb`).

`types.ts` holds the shared shapes: `SECTIONS` (the 10 boxes of the concept paper form: key = dataset column, label = the form's heading), `ConceptPaper`, `Verdict`, `EvaluationResult` and `Warning`. The frontend imports these too.

`createOllamaClient(url, model)` in `backend/shared/ollama.ts` builds the model client passed in `deps`; tests pass a fake instead. The chat uses the same file's streaming client.

## Depends on

`similarity` (`findSimilarTitles`, `findKnowledgeBaseCandidates`), the `Program` type from `auth`, `shared/ollama.ts` (the model client), `db.ts`, `shared/http.ts`.
