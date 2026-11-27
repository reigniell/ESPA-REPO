# similarity

Finds past CCS research (theses and other department studies) that resembles a proposal. This is step 2 of the AI pipeline (the title check), and it chooses which past studies go to the LLM in step 3 (the idea check). The chat uses the same two lookups for context.

## How similarity is measured

Both measures compare **meaningful words**: lowercased, punctuation removed, and **stopwords** dropped. Stopwords are common English words, words that appear in nearly every CCS title ("system", "development", "web-based") and local place names ("Laguna", "Sta. Cruz"). Without that list, unrelated titles look similar just because both are "a web-based system for Laguna".

| Measure | Compares | Formula | Used for |
|---|---|---|---|
| **Jaccard** (`jaccard`) | title with title | shared words ÷ all distinct words in both | The title check: **≥ 40%** (`DUPLICATE_THRESHOLD`) is shown to the student as a possible duplicate |
| **Overlap** (`overlap`) | the proposal's title and main sections (topic, technical description, problem, objectives) with a past study's title and abstract | shared words ÷ √(words in one × words in the other) | Choosing studies for the idea check: the top 3 at **≥ 10%** (`RELATED_THRESHOLD`) go to the LLM |

Jaccard suits two titles of similar length. Overlap is used for texts of very different lengths, where Jaccard would come out tiny just because the longer text has more words. Comparing abstracts is what catches a known idea under a new title, which the title check misses.

Matching looks at **all programs**, because a duplicate topic counts no matter which program did it first.

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `jaccard(a, b)`, `overlap(a, b)` | The two measures above (0 to 1) |
| `findSimilarTitles(db, title)` | Past studies with a title ≥ 40% similar, most similar first (max 5) |
| `findRelatedResearch(db, text, limit)` | Past studies whose title and abstract overlap `text` by ≥ 10%, with their abstracts, for the LLM |
| `parseResearchCsv(text)` | Check and convert the past-research CSV (`code, title, abstract, program, year`). A bad row rejects the file, naming its spreadsheet row |
| `importResearch(db, records, { replace })` | Add past studies; existing `code`s are skipped. `replace` deletes all first (one transaction) |
| `listResearch(db)` | Every record, newest first, for the admin screen |
| `countResearch(db)` | How many past studies there are, and how many have an abstract |
| `programFromCourse(course)` | Accept `BSCS`/`BSIT`/`MIT` and the library catalog's spellings ("BS Info.Tech.", "B.S Comp.Sci.") |

CSV reading itself is in `shared/csv.ts`.

## Routes

| Route | Who | Does |
|---|---|---|
| `POST /api/similarity/title` | Logged in | Live title check while a student types |

## Data

Owns the `past_research` table (code, title, abstract, program, year). `npm run seed` loads `datasets/samples/past_research.csv`, which is **sample data**: real but outdated library titles without abstracts, plus the old app's unreviewed example entries. Admins replace it with the client's real data on the Past research page. The format is explained in `datasets/README.md`.

## Depends on

`auth` (`requireRole`, the `PROGRAMS` type), `db.ts`, `shared/http.ts`, `shared/csv.ts`.
