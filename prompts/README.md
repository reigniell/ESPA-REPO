# ESPA's prompts

Everything ESPA tells the AI model is in this folder, as plain text. Open a file to read exactly what the model is asked; edit it to change what ESPA asks. The app reads these files every time, so an edit applies to the next evaluation or chat message without restarting anything.

| File | Used for |
|---|---|
| `evaluation.md` | Scoring a concept paper: the score, verdict, weaknesses, strengths and improvement steps |
| `duplicate-check.md` | Deciding which past CCS studies are really the same idea as a proposal |
| `chat.md` | The brainstorming chat: the rules every persona follows |
| `focus.md` | What each program's panel and each chat persona pays attention to, one section per program |
| `comparison.md` | Research only (the comparison pilot); the app doesn't use it |

## Editing safely

- **Keep every `{{placeholder}}`** (for example `{{paper}}` or `{{program}}`), spelled exactly as it is. ESPA replaces them with the student's paper, program and so on. Each file's opening note lists its placeholders. If one is deleted or misspelled, ESPA stops with an error naming the file, instead of sending the model a broken prompt.
- **In `focus.md`, keep the `## ` headings exactly as they are**; ESPA finds each program's text by its heading.
- Text between `<!--` and `-->` is a note for people. The model never sees it.
- What the model must return (the list of weaknesses, the score and so on) is fixed by the app. Changing the wording here changes how the model judges, not the shape of its answer.

## Edits change the results

The evaluation results in the thesis hold only for the prompt they were run with (SPEC, "Alignment with the panel"). After changing `evaluation.md`, run the evaluation script again under a new label, for example `npm run evaluate -- datasets/rated_papers_2025.xlsx v0 my-change`, so the new results are saved separately and can be compared with the old ones. Every version of these files is kept in git, so any earlier wording can be restored.

## History

- **2026-10-22:** the prompts moved here from the code. `evaluation.md` was reworded to be more forgiving. The old wording defined a "major" weakness as one the panel must check again, which is the Rating Sheet's own definition of Approved with Revisions, so one major weakness ruled out Approved: in 117 runs on the rated papers, Qwen 2.5 never scored above 82. Severity now describes how serious a problem is, and a sound paper with fixable weaknesses can be Approved. Tested on 10 rated papers: nearly everything scored 78 or 82, so it failed.
- **2026-10-22, later:** step 4 now describes each band the way the panel's own comments show it decides: first whether the problem is real, specific and checked with its users, then the quality of the plan. Tested on 7 new papers: still 78 for nearly all.
- **2026-10-22, final:** `evaluation.md` is back to the **original wording** and locked there (SPEC, "Scoring locked"). Both rewordings flattened every score to 78–82; the original scores about 20–30 points below the panel but is the only version that ranks approved papers above Disapproved ones. Change it only with a new test.
