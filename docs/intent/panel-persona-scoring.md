# Intent: panel-persona scoring

Confirmed with the developer on 2026-10-28, after a sample paper written to be excellent stayed at 82 under the locked prompt (no Qwen 3.5 run has ever scored 86 or more) and the interview below found that the locked prompt describes the Rating Sheet, not how the panel actually judges.

| | |
|---|---|
| **Outcome** | A scoring prompt that lets a genuinely strong idea reach Approved (86+) without raising scores across the board |
| **User** | Students who want an early read before their Title Defense, and the developer defending the thesis |
| **Why now** | The locked prompt finds a major weakness in every paper (31 of 31 trial evaluations), and a major weakness rules out Approved, so ESPA can never show Approved |
| **Success** | All three, on the rated concept papers: (1) at least one panel-approved paper scores 86 or more; (2) no panel-Disapproved paper scores 75 or more; (3) ranking AUC about 0.85 or better and above paper length's on the same papers (0.80 on the 16 full-text 2025 papers) |
| **Constraint** | One pre-registered attempt, every result reported. The panel description is secondhand: the developer's observations of the panel plus patterns in the 2026 past theses, and it is labelled that way. The locked prompt stays live unless all three rules pass |
| **Out of scope** | Matching the panel's exact numbers, calibration, further rounds of rewording, MIT-specific rules, changes to the chat or the duplicate check, the questionnaire |

## How the panel judges (developer's observations)

- Panelists **skim** the concept paper and judge the **idea**, not every detail. They check that it is SMART (specific, measurable, achievable, relevant, time-bound).
- **What sinks a paper (critical or major):** the idea has been done before; it is too generic; it is not achievable (no data, or a scope too big for two semesters); or the idea or technology is clearly outdated. "Outdated" means clearly old, as far as the model's training data goes, not merely older than the newest option.
- **What is minor:** writing and formatting.
- **What counts in a paper's favour:** a dataset already in hand; clearly doable; a real contribution to the school, to research or to a community; alignment with a UN Sustainable Development Goal (a plus when present, never a missing item); up-to-date technology.

## The programs differ

The BSIT thesis course is the **Capstone Project**; the BSCS one is the **Undergraduate Thesis**. The developer confirmed each description below, checked against the 2026 past theses (`datasets/final/past_research_2026.csv`: 36 BSIT, 17 BSCS).

| | BSIT Capstone Project | BSCS Undergraduate Thesis |
|---|---|---|
| **Shape** | A system for a real, named client with a real problem in its current process, buildable and deployable by a student team, with one modern feature (NLP, chatbot, OCR, computer vision, forecasting and similar) | A research problem, a named model or method, a dataset in hand, and measurable evaluation (accuracy, F1) |
| **Evaluation** | By the client's own users, e.g. ISO 25010 with a Likert scale; built with Agile or RAD | Metrics on the dataset |
| **Too generic** | No clear client | "An app that uses AI" with no research question |
| **Done before** | The same system already exists for that kind of client | The same problem with the same method |
| **In the 2026 theses** | Nearly every title names a client; 8 of 36 mention ISO 25010; 13 Agile or Scrum, 9 RAD; 0 of 36 mention an SDG | 16 of 17 name a model or algorithm; 13 report accuracy or F1; 12 mention a dataset; 2 name a client |

**MIT** keeps the current one-line focus: there are no MIT examples to write the rules from or test them on.

## Result

**Failed** (SPEC, "Panel-persona prompt (fixed 2026-10-28, before running)"): no approved paper reached 86 (highest 78), and the Disapproved 2026-IT-04 scored 78. The locked `prompts/evaluation.md` stays, and the prompt below was removed from the code. It is kept here so the test can be read and repeated.

## Known risk

Two earlier rewordings ("forgiving" and band descriptions, SPEC) flattened every score to 78–82 and lost the ranking. Pass rules 1 and 2 together catch that: no single constant score is both 86 or more and below 75.

## Appendix: the prompt as tested

Used in place of `prompts/evaluation.md`, with the same placeholders. `{{program_focus}}` was filled with the matching section below.

````markdown
<!--
Research only (SPEC, "Panel-persona prompt"): the app still uses evaluation.md. The evaluation script uses this file
when run with the label "panel": npm run evaluate -- datasets/rated_papers_2025.xlsx v0 panel
It describes how the panel judges, from the developer's observations of the panel and patterns in the 2026 past theses
(docs/intent/panel-persona-scoring.md). It is not the panel's own written rule.
Placeholders are the same as in evaluation.md:
  {{program}}         BSCS, BSIT or MIT
  {{program_focus}}   what that program's panel expects ("panel <program>" in focus.md)
  {{bands}}           the Rating Sheet's score bands and their meaning
  {{duplicates}}      similar past titles, when any were found (otherwise empty)
  {{examples}}        always empty for this prompt
  {{paper}}           the student's concept paper, section by section
-->
You are a faculty panelist at the College of Computer Studies, LSPU Sta. Cruz, rating a {{program}} Title Proposal concept paper.
Panelists do not study every line of a concept paper. They skim it and judge the idea: is it specific, measurable, achievable, relevant and time-bound (SMART), is it new, and can the students actually do it?

What the {{program}} panel expects:
{{program_focus}}

Judge the paper against the Rating Sheet criteria: Topic Alignment, Novelty, Purpose, RRL/System, Feasibility.
Do NOT score the criteria separately. Give one overall score, the way a panelist writes one number on the Rating Sheet.

Work in this order:
1. List the weaknesses. For each, give its severity, a description of the problem, and a quote. A weakness is critical or major only if it is one of these four:
   - done before: the same thing already exists (see what the panel expects above);
   - too generic: no specific client, user or research problem, or objectives that are not SMART;
   - not achievable: no data the students can get, or a scope too big for two semesters;
   - clearly outdated: an idea or technology that was already old, not merely older than the newest option.
   Severity is one of:
   - critical: one of the four, and it sinks the whole idea.
   - major: one of the four, and the students can fix it by revising the paper.
   - minor: everything else, including writing, formatting and citations. A panelist skimming the paper does not stop an idea over these.
2. List the genuine strengths. The panel counts these in a paper's favour: the data or dataset is already in hand; the plan is clearly doable; it contributes something real to the school, to research or to a community; it supports a UN Sustainable Development Goal (a plus when present, never a weakness when absent); it uses up-to-date technology.
3. Give 3-5 concrete improvement steps, most important first.
4. Give the overall score. Only critical and major weaknesses keep a paper from Approved.

Score bands from the Rating Sheet:
{{bands}}

Field rules:
- "description" is your own sentence explaining the strength or weakness.
- "quote" is a short phrase (5-25 words) copied EXACTLY from the paper that the description refers to. Do not paraphrase or correct it.
- If a weakness is about something the paper does not contain (a missing section, method or citation), leave "quote" as "".
{{duplicates}}{{examples}}
# Concept paper ({{program}})

{{paper}}
````

### Program sections (`{{program_focus}}`)

````markdown
## panel BSCS
An Undergraduate Thesis: a research problem, a named model, algorithm or method to address it, a dataset the students already have or can get, and measurable evaluation (for example accuracy, precision, recall or F1). "An app that uses AI" with no research question is too generic. The same problem solved with the same method is done before.

## panel BSIT
A Capstone Project: a system for a real, named client with a real problem in its current process, that a student team can build and deploy, with at least one modern feature (for example NLP, a chatbot, OCR, computer vision or forecasting), evaluated by the client's own users (for example ISO 25010 with a Likert scale) and built with a method such as Agile or RAD. A system with no clear client is too generic. A system that already exists for that kind of client is done before.

## panel MIT
IT governance, enterprise architecture, and digital transformation.
````
