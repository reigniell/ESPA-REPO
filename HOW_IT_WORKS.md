# How ESPA works

A plain-language explanation of what ESPA does behind the screen: how it scores a concept paper, how the chat works, and what the AI model is. No programming knowledge needed. (For the technical version, see `docs/architecture.md`. The app also has a shorter, animated explanation of the score, for anyone, at `/how-it-works`.)

---

## ESPA in one paragraph

A student types their concept paper into ESPA, box by box, like the CCS concept paper form. When they click **Evaluate**, ESPA checks whether the title or idea has been done before, then asks an AI model to read the paper the way a panelist would: list its weaknesses and strengths, suggest improvements, and give one score from 0 to 100. ESPA adjusts that score using past panel results, and the adjusted score becomes a verdict using the Rating Sheet's bands. Students can also **brainstorm** with three AI personas (an adviser, a technical expert and an editor). When a student asks faculty members to review their paper, those faculty can read it with ESPA's evaluation and write their own reviews; a bell at the top tells them, and tells the student when a review arrives.

---

## The pieces, and where they run

Everything runs on **one laptop**. Other devices only need a web browser.

```
  Student's or faculty's browser
              │
              ▼
  ESPA server  ──────────►  AI model (Qwen 3.5 9B, run by Ollama)
              │
              ▼
  Database (one file: backend/espa.db)
```

| Piece | What it does |
|---|---|
| **The website** | The screens you see: writing papers, results, chat, admin pages |
| **The ESPA server** | The program you start with `npm start`. It checks who is logged in, saves papers, runs the evaluation steps and talks to the AI model |
| **Ollama** | A free program that runs AI models on the laptop itself |
| **The AI model** | Qwen 3.5 9B, the "brain" that reads papers and writes feedback |
| **The database** | One file holding all accounts, papers, evaluations, reviews and chats |

**Privacy:** the AI model runs on the laptop, not on the internet. Student papers are never sent anywhere. That's required because concept papers are personal data under the Data Privacy Act of 2012.

---

## What is the AI model?

ESPA uses **Qwen 3.5 9B**, a free, openly available language model released in 2026. "9B" means it has about 9 billion internal settings learned from a huge amount of text. It was chosen because it's the most capable model that fits in a 16 GB laptop.

What a language model does is simple to describe: **it reads text and writes the text that most likely comes next.** If the text it reads says "You are a faculty panelist… here is a concept paper… list its weaknesses", it writes a list of weaknesses. The instructions it reads are called the **prompt**.

Some things that surprise people:

- **It wasn't trained on CCS papers.** ESPA doesn't teach the model anything. It uses the model as it is and gives it careful instructions every time. The only thing trained on CCS results is a small calibration that adjusts the score afterwards (Step 6). Training the model itself was tried in October 2026, but it ran out of memory on the free graphics card available. (The manuscript originally planned three specially trained models; their training data turned out to be generated, so ESPA uses one model with good instructions instead.)
- **It doesn't remember anything between uses.** Each evaluation and each chat message starts fresh. Everything it needs (the paper, the instructions, the recent conversation) is sent along every time.
- **The same model does everything.** Scoring, the duplicate check and all three chat personas use the same model with different instructions.
- **It's slow on a laptop.** Without a graphics card it runs on the laptop's main processor, so an evaluation takes about 5–10 minutes and a chat reply a minute or two.

All the instructions ESPA gives the model are plain text files in the **`prompts`** folder, so anyone can read exactly what the model is told (see `prompts/README.md`).

---

## What happens when a student clicks Evaluate

ESPA goes through six steps. Only steps 3 and 4 use the AI; the others are ordinary checks that work the same way every time.

### Step 1: Is there enough to read?
The paper needs **at least 80 words in at least 2 boxes**. If not, ESPA tells the student what's missing and stops. An AI given almost nothing tends to make things up, so it isn't asked.

### Step 2: Has this title been done before?
ESPA compares the title with the title of every past CCS study, word by word, ignoring words that appear in almost every title ("system", "web-based", place names). It counts how many meaningful words the two titles share. **40% or more** shared words shows up as a possible duplicate.

*Example:* "Calamansi leaf disease detection using CNN" and "Leaf disease detection of calamansi using deep learning" share 4 of their 7 meaningful words (*calamansi, leaf, disease, detection*): 57%, so it's flagged. Swap "detection" for "classification" in one title and they share only 3 of 8 (37.5%), so it isn't.

### Step 3: Has this idea been done before? (AI)
Two titles can differ while the idea is the same. ESPA finds the **3 past studies** whose title and abstract share the most words with the student's paper, and asks the AI: "Is this proposal the same idea as any of these?" The AI answers for each one: essentially the same project, same problem with a different approach, or just related. If no past study overlaps at all, this step is skipped.

### Step 4: Scoring (AI)
The AI reads the **whole paper** with instructions (`prompts/evaluation.md`) that tell it to:

1. **Act as a CCS faculty panelist** rating a Title Proposal concept paper, keeping in mind what the student's program (BSCS, BSIT or MIT) focuses on.
2. **Judge it against the Rating Sheet criteria**: Topic Alignment, Novelty, Purpose, RRL/System and Feasibility. These guide its judgement, but like a real panelist it gives **one overall score**, not a score per criterion.
3. **List the weaknesses first**, each with:
   - how serious it is: **critical** (not researchable or not scholarly as written), **major** (a panelist would require it to be fixed and checked again) or **minor** (polish);
   - a sentence explaining the problem;
   - a short **quote from the paper** showing where it is.
4. **List the genuine strengths**, also with quotes.
5. **Give 3–5 improvement steps**, most important first.
6. **Give the overall score**, using the Rating Sheet's score bands.

The AI writes its criticism *before* deciding the score. That's deliberate: it bases the score on the problems it actually found.

### Step 5: Checking the AI's answer
ESPA doesn't take the AI's answer on trust:

- The answer must be in the exact expected format: a whole-number score from 0 to 100, plus every list. If it isn't, ESPA asks once more. If the second answer is also unusable, ESPA shows an error. **ESPA never invents a score.**
- **Every quote is looked up in the paper.** A quote is shown only if those exact words are really in the paper; if the AI misquoted, the feedback is shown without the quote, so it never puts words in the student's mouth.

### Step 6: The adjusted score and the verdict
The AI is a strict grader, so ESPA adjusts its score with a **calibration**: a small formula learned from 23 past concept papers with known panel results, which also counts Disapproved papers as "below 75". It's about 1.53 × the AI's score − 25.2, so the AI's 68 is shown as 79. This step doesn't use the AI, and the AI's own score is kept and is one tap away on the results page.

The adjusted score is turned into a verdict using the Rating Sheet's bands:

| Score | Verdict |
|---|---|
| 86–100 | Approved |
| 75–85 | Approved with Revisions |
| Below 75 | Disapproved |

ESPA also shows a label, **Likely**, **Uncertain** or **Unlikely to pass**, from the calibration's estimate of the chance that the panel's score is 75 or more. The label has not been tested.

The result is saved along with a copy of the paper as it was, so the history shows exactly what each evaluation read. Even if the student closes the page, the result is waiting when they come back.

---

## How good are the scores?

Honestly: **they are estimates, and not yet reliable as numbers.** The feedback is the most useful part.

ESPA was tested against **39 concept papers the panel had already rated**:

- **With the earlier model (Qwen 2.5 7B),** the AI gave almost every full paper the same score, 72 or 78, whether the panel approved it with 97 or disapproved it. It got pass or fail right for most papers, but so did simply checking how long the paper was. So the score wasn't yet showing real judgement.
- **With Qwen 3.5 9B,** the feedback is noticeably better. The weaknesses it points out are real ones: they match problems the students themselves later found while writing their theses. But it scored **more strictly than the panel**: papers the panel rated 95 and above got scores in the 60s and 70s.
- **Rewording the instructions didn't fix it.** Two rewordings were tried on 2026-10-22, including one built from the panel's own comments. Both made Qwen give nearly every full paper 78 or 82, whether the panel approved it with 88 or disapproved it. That looks closer to the panel, but it no longer tells papers apart. So ESPA uses the original instructions: their scores run about 20–30 points below the panel's (many papers show as Disapproved), but they rank papers in the right order more often than not. The model on a laptop can't yet reproduce the panel's score, so those instructions were fixed on 2026-10-22 and not changed afterwards.
- **The calibration narrows the gap but isn't validated.** On the 2025 papers, the average gap to the panel fell from about 24 points to about 14, and it got pass or fail right for 17 of 23 papers. But it's still further from the panel than simply guessing the panel's average, so it failed its test. It was adopted anyway because a thesis adviser asked for a model trained on the project's data, and it can't fix the AI's mistakes: papers the AI gives the same score stay tied.

So read ESPA's score as a guide to whether the panel may pass the paper, and use the weaknesses and improvement steps as the real feedback. The results page says the number is approximate.

---

## How the chat works

Students can brainstorm their topic or title with three **personas** that mirror the roles in the Undergraduate Thesis course:

| Persona | Helps with |
|---|---|
| **Research Adviser** | Direction: is it researchable, what's the gap, what's new, do the objectives follow from the problem |
| **Technical expert** (ML/Systems Expert for BSCS, Systems Architect for BSIT, Enterprise Systems Expert for MIT) | Feasibility: data, methods, architecture, how it will be tested |
| **Academic Editor** | Writing: title wording, format, clear objectives, a review of literature that compares studies instead of listing them |

**The three personas are the same AI model with different instructions.** Nothing is trained separately for each. Every time a student sends a message, ESPA sends the AI:

1. **Who to be** (`prompts/chat.md` and `prompts/focus.md`): which persona, what it pays attention to for the student's program, and rules every persona follows:
   - use only the student's text and the information given;
   - never invent citations, authors, datasets or statistics;
   - don't write the proposal for the student; help them think instead;
   - keep replies short (about 150 words).
2. **What it knows about the student's work:** their concept paper as currently saved, ESPA's latest evaluation of it, similar past titles, and up to 3 related past studies with their abstracts.
3. **The recent conversation:** the last 10 messages, which is what lets the student ask follow-up questions.

The reply appears word by word as the AI writes it, and is saved when finished. **Chats are private:** faculty and admins can't read them.

**One caution:** despite the rules, the AI can still occasionally make things up. In testing, it once named a dataset that doesn't seem to exist. The chat screen reminds students to check any study, dataset, tool or statistic the AI mentions.

---

## Who can see what

| | Student | Faculty | Admin |
|---|---|---|---|
| Write and evaluate their own papers | ✓ | | |
| Use the chat | ✓ | | |
| Read papers and their ESPA evaluation | own only | those they're asked to review | all |
| Ask faculty to review their paper | ✓ | | |
| Write a review (score, verdict, comments) | | on papers they're asked to review | |
| Read faculty reviews | of own papers | of papers they're asked to review | ✓ |
| Read chats | own only | | |
| Change their own name and password (click your name at the top) | ✓ | ✓ | ✓ |
| Create accounts, reset passwords, import past research | | | ✓ |

---

## Want to change how ESPA judges?

| To change | Where |
|---|---|
| What the AI is told when scoring | `prompts/evaluation.md` |
| What each program's panel looks for, and each persona's focus | `prompts/focus.md` |
| The chat personas' rules | `prompts/chat.md` |
| The duplicate-idea check | `prompts/duplicate-check.md` |

These are plain text files. `prompts/README.md` explains how to edit them safely. Changes apply to the next evaluation or chat message. Keep in mind that small wording changes can move scores noticeably, so test a few papers after any change.

---

## Words used in this document

| Word | Meaning |
|---|---|
| **AI model / language model** | A program that has learned from a huge amount of text to read and write language. ESPA uses Qwen 3.5 9B |
| **Prompt** | The instructions and information given to the AI each time. ESPA's are in the `prompts` folder |
| **Ollama** | The free program that runs the AI model on the laptop |
| **Persona** | A role the AI plays in the chat, set by its instructions |
| **Verdict band** | The score range for each verdict on the Rating Sheet (86–100, 75–85, below 75) |
| **Rated papers** | Concept papers the panel already rated, used to test how close ESPA's scores are to the panel's |
