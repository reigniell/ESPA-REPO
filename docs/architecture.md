# How ESPA is built

For maintainers. For a plain-language explanation of how ESPA and its AI work, read `HOW_IT_WORKS.md` first.

## The big picture

```
 Browser (React app)
        │  HTTP, session cookie
        ▼
 ESPA server (Node.js + Express) ──────────► Ollama on the same computer
        │                                     running Qwen 3.5 9B
        ▼
 SQLite database (one file: backend/espa.db)
```

- **One computer runs everything**: the server, the database file and the AI model. Other devices on the network only need a browser.
- **The AI is local.** The server sends text to Ollama at `localhost:11434`; nothing goes to the internet.
- In production (`npm start`) the server also serves the built React app, so it's all on one port (5000).

## The server's modules

The server is split into modules, one folder each under `backend/modules/`. Each module owns its own tables and exposes its functions through one file, `service.ts`; other modules may only call those functions. Each folder has a README describing it.

| Module | What it does | Uses |
|---|---|---|
| `auth` | Accounts, passwords, sessions, roles | — |
| `similarity` | Compares proposals with past CCS research (titles, and titles with abstracts); imports that list | auth (types) |
| `evaluation` | The AI evaluation pipeline (below) | `similarity` |
| `proposals` | Concept papers, their evaluation history, faculty reviews | `auth`, `evaluation` |
| `chat` | The persona chat (below) | `proposals`, `similarity` |
| `admin` | Admin routes: users, overview totals, dataset import | `auth`, `proposals`, `similarity` |

Shared code lives in `backend/shared/`: error handling and request checks (`http.ts`), and the **only** code that talks to Ollama (`ollama.ts`). Swapping the model or the AI runtime means changing that one file.

The rules behind this layout (`SPEC.md`, "Modularity rules"):
1. Modules call each other only through `service.ts`, never each other's tables.
2. Dependencies go one way; no module depends on one that depends on it.
3. `service.ts` files don't know about HTTP, so the logic can be tested and reused without the web server.

The frontend (`frontend/src/`) mirrors this: `api/` has one file per server module, `features/<module>/` holds that module's components, `components/ui/` holds generic building blocks (buttons, fields, panels), and `pages/` has one file per screen. Types are shared: the frontend imports the server's `types.ts` files directly, so both sides agree on every shape.

## What happens when a student clicks Evaluate

1. The browser saves the paper (`PUT /api/proposals/:id`), then calls `POST /api/proposals/:id/evaluate`.
2. `auth` checks the session cookie and that the user is a student who owns this proposal.
3. `proposals` loads the saved paper and passes it to `evaluation`.
4. `evaluation` runs the pipeline below, calling `similarity` and Ollama.
5. `proposals` stores the result together with a copy of the paper as it was, so the history shows exactly what was evaluated.
6. The browser shows the result, with a timer while it waits. On a 16 GB laptop's CPU this takes about 5–10 minutes; if the student closes the page, the result is still saved.

## Data

```
users          accounts: name, email, password hash, role, program (students)
sessions       who is logged in (random token in an httpOnly cookie, 7 days)
proposals      a student's concept paper: one text per box of the concept paper form (10)
evaluations    each ESPA evaluation: raw score, raw verdict, feedback, warnings, a copy of the paper
reviews        each faculty review: score, verdict, comments (same fields as the Rating Sheet)
past_research  past CCS theses and studies: code, title, abstract, program, year (duplicate checks, chat context)
chats          a student's conversations (optionally tied to one proposal)
chat_messages  the messages, with which persona wrote each reply
```

Passwords are stored only as salted `scrypt` hashes. Deleting a user deletes what they own (a student's proposals, a faculty member's reviews).

## How an evaluation works

ESPA reads a concept paper and gives **one overall score from 0 to 100**, a verdict, strengths, weaknesses and an improvement plan, the same kind of result a panelist writes on the Rating Sheet. It works in six steps. Only steps 3 and 4 use the AI model; the rest are ordinary code that behaves the same way every time.

| Step | What happens | AI? |
|---|---|---|
| **1. Is there enough to read?** | The paper needs at least 80 words in at least 2 sections. Otherwise ESPA says why and stops. A language model given almost nothing tends to invent content, so it isn't asked. | No |
| **2. Has this title been done?** | The title is compared word by word with the title of every past CCS study (Jaccard similarity: shared words ÷ all distinct words, ignoring common words like "system" or place names). 40% or more is shown as a possible duplicate. | No |
| **3. Has this idea been done?** | Titles can differ while the idea is the same. ESPA finds the 3 past studies whose title and abstract share the most words with the proposal's title, gap, problem, description and objectives, and gives them to the model with their abstracts. The model judges whether the proposal is the same idea. Skipped when nothing overlaps. | Yes |
| **4. Scoring** | The model reads the whole paper along with: what the student's program (BSIT, BSCS, MIT) focuses on, the Rating Sheet criteria (topic alignment, novelty, purpose, RRL/system, feasibility) as guidance, the verdict meanings, and any duplicates found in step 2. It lists weaknesses first (each marked critical, major or minor, with a quote from the paper), then strengths, an improvement plan, and finally one score. | Yes |
| **5. Checking the answer** | The answer must follow a fixed format (a whole-number score from 0 to 100, every list present). If it doesn't, the model is asked once more; if the second answer is also unusable, ESPA reports an error. **ESPA never makes up a score.** Every quote is looked up in the paper: quotes that aren't really there are not shown. | No |
| **6. Verdict** | The score is turned into a verdict: 86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved. The database keeps this raw score and verdict; what users see is calibrated when read (below). | No |

Model settings: temperature 0 (the same paper gives the same answer; tested), thinking mode off (Qwen 3.5's hidden reasoning would multiply the time), a context of 12,288 tokens (Ollama's default of 4,096 silently cut off 6 of 15 sample papers; long rated papers plus rated examples need more than 8,192), and a 10-minute limit for slow computers. Details: `backend/modules/evaluation/README.md`.

### What the scores do and don't mean

The score users see is calibrated: `calibrate()` in `backend/modules/evaluation/calibration.ts` converts the raw score when an evaluation is read (about 1.53 × raw − 25.2, fitted on 23 rated papers by censored regression), and gives the verdict, the pass chance and the Likely, Uncertain or Unlikely label. It is an estimate, not validated: the calibration failed its score rule and was adopted anyway. On 39 panel-rated papers, Qwen 2.5 7B gave nearly every full paper 72 or 78 and did no better than paper length at pass/fail; Qwen 3.5 9B gives sharper feedback, but its raw scores run about 20–30 points below the panel's. Rewording the prompt didn't help, so the original wording was kept. Results and the pre-registered rules are in `SPEC.md` ("Versions to compare", "Comparison pilot", "Model change", "Reworded scoring prompt", "Trained calibration", "Calibrated score", "Fine-tuned Qwen comparison"); a plain-language summary is in `HOW_IT_WORKS.md`, and the app's public `/how-it-works` page explains the score to everyone. The criteria guide the model but aren't scored separately (`docs/decisions/001-holistic-scoring.md`), and Qwen is not fine-tuned (`docs/decisions/002-no-fine-tuned-models.md`).

## How the chat works

Students can brainstorm with three personas that mirror the thesis roles in the Undergraduate Thesis course: the **Research Adviser** (direction, gap, novelty), the **technical expert** (ML/Systems Expert for BSCS, Systems Architect for BSIT, Enterprise Systems Expert for MIT: feasibility, data, evaluation) and the **Academic Editor** (wording, format, objectives).

**The three personas are one model with three sets of instructions** (`docs/decisions/007-chat-personas-are-prompts.md`). For every message, ESPA sends the model:

1. **Instructions:** which role to play and what that role pays attention to for the student's program, plus rules all personas share: use only the student's text and the context given, never invent citations, datasets or results, don't write the proposal for the student, keep replies short.
2. **Context:** if the chat belongs to a proposal, the paper as currently saved and its latest ESPA evaluation; titles similar to the topic; related past studies with their abstracts.
3. **The recent conversation** (last 10 messages), which is what lets the student ask follow-up questions.

The reply appears word by word as the model writes it (first words after about 10–25 seconds on a CPU with Qwen 2.5 7B; Qwen 3.5 9B is somewhat slower) and is saved when finished. Chats are private: faculty and admins can't read them.

**Limits:** a small local model sometimes breaks its rules; in testing it named a dataset that doesn't appear to exist. The chat screen tells students to check any study, dataset, tool or statistic the AI names.

## Where to change common things

| To change | Edit |
|---|---|
| Verdict bands, concept paper sections | `backend/modules/evaluation/types.ts` (`VERDICT_BANDS`, `SECTIONS`) |
| Scoring instructions, program focus, criteria | `prompts/evaluation.md`, `prompts/focus.md` (see `prompts/README.md`) |
| Minimum words and sections | `backend/modules/evaluation/quality.ts` |
| Duplicate thresholds, ignored words | `backend/modules/similarity/service.ts` |
| Persona instructions and shared rules | `prompts/chat.md`, `prompts/focus.md` |
| Persona names and descriptions shown to students | `backend/modules/chat/types.ts` (`PERSONAS`) |
| The AI model | `OLLAMA_MODEL` in `.env` (any model Ollama can run) |
| Colours | `frontend/tailwind.config.js` (`brand`, `surface`) |

After changing a prompt, run a few sample papers and compare: wording changes move scores (see above).

## Tests

`npm test` runs about 160 tests with Node's built-in test runner. They start the real server on an in-memory database with a fake AI, so they need no Ollama and finish in seconds. They cover access rules (who may see and do what), the evaluation pipeline's handling of good, bad and failing model answers, imports, and the chat. Prompt quality and real model behaviour are checked by hand on the sample papers.
