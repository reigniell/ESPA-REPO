# 008. One past-research list, with abstracts

Date: 2026-10-20 · Status: accepted

## Context

The manuscript and the first build kept two datasets for the duplicate checks: a list of **past theses** (title, authors, year, program), compared by title only, and a **CCS Knowledge Base** (title, specialization, a problem summary, methodology, tools) whose entries were also given to the model to compare ideas. Both describe the same thing, past CCS work, at different levels of detail. The Knowledge Base needed a faculty member to write a summary, methodology and tools for every study, and the 100 entries we have look made up. Candidates for the model's idea check were chosen by title alone, so a known idea under a new title could slip past both checks.

## Decision

ESPA keeps **one list of past CCS research**: `code` (catalog number or another unique code), `title`, `abstract`, `program`, `year`. The abstract replaces the Knowledge Base's hand-written fields.

- The **title check** compares the proposal's title with every past title (Jaccard, as before).
- The **idea check** picks the 3 past studies whose title and abstract share the most words with the proposal's title, topic, technical description, problem and objectives (shared words ÷ √(size × size), which doesn't penalise a short text), and gives them to the model with their abstracts.
- Admins import the list as a CSV, the format a spreadsheet exports. Authors are not stored.
- Duplicate-detection test cases stay a **separate** file that points to past studies by `code`. Putting them in the list would make the check find them just because they're stored there.

## Consequences

- The client collects one list instead of two, mostly by copying from the library catalog; no study is entered twice; a study can start as a bare title and gain an abstract later.
- The idea check can catch paraphrases: a past study with a different title is still found through its abstract.
- Studies without an abstract are judged by title only. The admin screen shows how many have one.
- The sample data merges the old files: the library titles have no abstracts, and the old Knowledge Base entries' "abstract" is their problem, methodology and tools joined together.
- The old `theses` and `kb_entries` tables are dropped when ESPA starts (they only ever held sample data); run `npm run seed` again to load the merged samples.
- The manuscript's "curated CCS Knowledge Base and a database of over 300 past theses" needs rewording to one list.
