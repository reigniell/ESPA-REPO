# Developing ESPA

The developer reference: requirements, install, running, the data, the research scripts and tests. **Setting ESPA up on a laptop to use it?** Follow [GETTING_STARTED.md](GETTING_STARTED.md) instead; it's written in plain language for Windows. **To understand how ESPA scores papers and how the chat works,** read [HOW_IT_WORKS.md](HOW_IT_WORKS.md).

## Requirements

| What | Version / size | Notes |
|---|---|---|
| [Node.js](https://nodejs.org) | 22.18 or newer | Runs the TypeScript server directly (type stripping), and has SQLite built in (`node:sqlite`), so there is no database to install |
| [Ollama](https://ollama.com) | any recent version | Runs the AI model locally |
| The model | `qwen3.5:9b`, 6.6 GB download | About 8–9 GB of free RAM while it runs, so the laptop needs 16 GB |
| [LibreOffice](https://www.libreoffice.org) | optional | Only for the research scripts that read `datasets/rated_papers_2025.xlsx` (see "Research scripts"); the app doesn't need it |

A graphics card is optional. Ollama uses a supported GPU automatically (NVIDIA, or AMD cards that ROCm supports); otherwise it uses the CPU, which is slower: an evaluation takes about 5–10 minutes and a chat reply up to a minute or two. Some AMD cards, such as the RX 6600, are not supported by ROCm and run on the CPU (see `docs/decisions/006-local-ollama-only.md`).

## Install

```sh
git clone https://github.com/reigniell/ESPA-REPO espa && cd espa   # private repo: needs access
npm install                  # installs backend/ and frontend/ (npm workspaces)
cp .env.example .env         # optional: every setting has a default; see the comments in the file
ollama pull qwen3.5:9b       # downloads the model once (6.6 GB)
npm run seed                 # creates backend/espa.db, loads sample past research, creates the first admin
```

`npm run seed` prints the admin's email (`admin@espa.local` by default) and, unless you set `ADMIN_PASSWORD` in `.env` first, a generated password **shown only once**. Write it down; after logging in you can change it by clicking your name in the top bar. Running the seed again is safe: it skips records that already exist and never changes an existing admin.

Then load the real past research for the duplicate checks: log in as the admin, open **Past research**, and import `datasets/final/past_research_2026.csv` (all 53 batch-2026 theses). Leave "Replace existing records" unticked to keep the sample records alongside it; tick it once the client's complete list replaces them.

## Run

**For development** (reloads on every change):

```sh
npm run dev                  # API on :5000, app on http://localhost:5173
```

**For a demo or real use** (one port, faster):

```sh
npm run build                # builds the app into frontend/dist
npm start                    # API and app on http://localhost:5000
```

Rerun `npm run build` after pulling changes to the frontend; `npm start` serves whatever was last built.

Ollama must be running (it usually starts on its own after installing; otherwise run `ollama serve`). If it isn't, ESPA still works but evaluations and the chat say the AI is not available.

### Using it from other computers on the same network

1. Start ESPA with `npm start` on the computer that has Ollama.
2. Find that computer's address: `ip addr` (Linux), `ipconfig` (Windows) or System Settings → Network (macOS), for example `192.168.1.20`.
3. On the other device, open `http://192.168.1.20:5000`.
4. If it doesn't load, allow port 5000 through that computer's firewall, for the local network only. On Linux with ufw: `sudo ufw allow from 192.168.1.0/24 to any port 5000 proto tcp` (use your network's range). On Windows, allow Node.js on private networks when asked.

To check the computer is ready before a demo, open `http://localhost:5000/api/health`: `"ai": "ready"` means Ollama is running with the model; `"model-missing"` means run `ollama pull qwen3.5:9b`; `"unreachable"` means start Ollama.

Only ESPA is shared this way; Ollama stays reachable from the ESPA computer only.

## Accounts

| Role | How the account is made | Can do |
|---|---|---|
| Student | Registers on the Register page | Write concept papers, evaluate them and see the history, brainstorm in the chat, ask faculty to review a paper, read those reviews |
| Faculty | An admin creates it (Users page) | Read the papers students asked them to review, with ESPA's evaluation; submit their own score, verdict and comments |
| Admin | The seed creates the first; admins create more | Manage accounts (including password resets), see all proposals, view and import past research |

Make a second admin account early as a backup. Admins can reset any account's password on the Users page, but ESPA sends no email, so if the only admin forgets their password nobody can reset it.

## Data

`datasets/README.md` describes every file. In short:

- **`datasets/final/`** holds the real data: the batch-2026 past research (import it as above) and the 2026 rated papers.
- **`datasets/rated_papers_2025.xlsx`** holds the 2025 rated papers.
- **`datasets/samples/`** is sample data for development and demos: real but outdated thesis titles (what `npm run seed` loads), unreviewed example research, and concept papers with placeholder scores.

The score users see is Qwen's raw score converted by a calibration trained on 23 panel-rated papers (a censored, or Tobit, regression). It's an **estimate and is not validated**: it failed its score rule (see SPEC "Trained calibration"), and the note under the score says it's approximate. The app's How it works page explains it step by step.

## Research scripts

These produce the thesis results in `datasets/results/`. None are needed to run the app. Each script's first lines explain its options.

| Command | What it does | Needs |
|---|---|---|
| `npm run evaluate -- datasets/rated_papers_2025.xlsx [version] [label]` | Scores the rated papers and reports agreement with the panel. Versions: `v0` (default), `v1`, `v2`, or `v0+cal` / `v3` / `v0+tobit` to recalibrate saved scores without model calls (SPEC "Versions to compare"). Also takes `datasets/final/rated_papers_2026` | LibreOffice for the workbook, Ollama |
| `npm run calibrate` | Fits the trained calibration and tests it leave-one-out; saves `datasets/results/calibration.tobit.json` | LibreOffice; no model calls |
| `npm run compare-pilot -- datasets/rated_papers_2025.xlsx` | Can Qwen tell which of two papers the panel rated higher? (SPEC "Comparison pilot") | LibreOffice, Ollama |
| `npm run trials` | The Chapter 4 trials: repeatability, quotes found, program awareness, feedback runs | LibreOffice, Ollama |
| `npm run duplicate-test` | The duplicate checks on exact and own-thesis cases | LibreOffice, Ollama |
| `npm run performance [paper-id]` | Time for one full evaluation and the model's RAM, on the machine it runs on | Ollama, nothing else using it |
| `npm run qlora-data`, `npm run qlora-compare` | The fine-tuned Qwen comparison's folds and results (SPEC "Fine-tuned Qwen comparison") | LibreOffice |

Model runs save each result as it finishes, so you can stop and rerun; delete the results file to start over. On a CPU, expect about 2–4 minutes per paper.

## Check that everything works

```sh
npm test                     # 157 tests, no Ollama needed (the AI is faked)
npm run typecheck            # TypeScript checks for backend and frontend
```

## Troubleshooting

| Problem | Fix |
|---|---|
| "The AI evaluator is not available" | Start Ollama (`ollama serve`) and check `ollama list` shows `qwen3.5:9b` |
| Evaluations take minutes | Normal on a CPU. The result is saved even if the page is closed; open the proposal later |
| Changes to the app don't show after `npm start` | Run `npm run build` again |
| Forgot the admin password | Another admin resets it on the Users page. Without another admin, delete `backend/espa.db` and run `npm run seed` again (this erases all data) |
| Port 5000 is taken | Set `PORT` in `.env` (and the proxy in `frontend/vite.config.ts` for `npm run dev`) |
| A research script fails reading the workbook | Install LibreOffice and make sure `soffice` is on the PATH |

## Documentation

| Document | For |
|---|---|
| `README.md` | What ESPA looks like and does, with screenshots |
| `GETTING_STARTED.md` | Setting ESPA up on one laptop, step by step, for non-developers |
| `HOW_IT_WORKS.md` | **How ESPA works, in plain language**: the AI model, how a paper is scored, the chat, what the scores mean |
| `/how-it-works` in the app | A shorter, step-by-step explanation of the score for students and panelists, with the math behind it |
| `prompts/` | **Exactly what ESPA asks the AI**, as plain text you can read and edit (start with `prompts/README.md`) |
| `docs/architecture.md` | How ESPA is built and **how the AI works, step by step** |
| `docs/decisions/` | Why the main decisions were made (one short page each) |
| `backend/modules/*/README.md` | What each part of the server does |
| `SPEC.md` | The full specification |
| `datasets/README.md` | The datasets and what's still needed from the client |
| `thesis/review/` | Review notes for the manuscript, including where it differs from the built system |
