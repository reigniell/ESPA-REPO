# ESPA: Questions the Panel May Ask

Short answers to say out loud, in plain words. Each matches what the system actually does (as of 2026-10-31). The details and sources are in `METHODS_AND_SOURCES.md`; the Chapter 4 results are explained in `CHAPTER4_EXPLAINED.md`, with practice questions in `MOCK_DEFENSE.md`.

**One rule for every answer:** if you don't know, say so. "We tested it, and it didn't work" is a strong answer at a defense. A claim the panel can disprove in the demo is not.

---

## How the AI scores

**"How does the AI score a paper?"**
> ESPA gives the concept paper to a language model running on this laptop, with instructions to act as a CCS panelist. The instructions list the Rating Sheet criteria (Topic Alignment, Novelty, Purpose, RRL/System and Feasibility) and the meaning of each verdict. The model first lists the paper's weaknesses, each with a quote from the paper, then its strengths and an improvement plan, and only then gives one score from 0 to 100. A small calibration, trained on past panel results, converts that score to the panel's scale, and ESPA turns the result into a verdict using the Rating Sheet bands: 86–100 Approved, 75–85 Approved with Revisions, below 75 Disapproved.

**"Why one score? Why not a score per criterion?"**
> Because panelists write one final score on the Rating Sheet, not one per criterion. We can only check ESPA against what the panel records. Separate criterion scores would need weights we'd have to invent.

**"Does the AI learn from past theses? Was it trained on our papers?"**
> The language model itself wasn't changed. A small formula after it, the calibration, was trained on 23 papers the panel rated, and adjusts the score shown. We also tried fine-tuning the language model on those papers, but on the free Colab GPU it ran out of memory, so the model is used as it is; what makes it about LSPU CCS is the instructions: the program's focus, the Rating Sheet criteria and the verdict bands. Past theses are used only to check for duplicate topics.

**"Will the same paper always get the same score?"**
> On the same computer, yes. The model runs with randomness turned off (temperature 0), and in our test all 5 papers got the same score in all 3 runs. A different kind of computer can give a slightly different score: one paper got 72 on a processor (CPU) and 78 on a graphics card (GPU), because the two do arithmetic very slightly differently. ESPA runs on one machine, so a student resubmitting the same paper gets the same result.

**"Why do the scores look like 72, 78, 82, and never 77 or 79?"**
> That's how the model behaves: it falls back on a few favourite numbers. It's one reason we tell students to treat the score as approximate and the listed weaknesses as the real feedback.

---

## Accuracy

**"How accurate is it? Did you test it?"**
> Yes, against real panel ratings: past concept papers with each panelist's Rating Sheet score and verdict. We fixed the versions to compare before seeing any results, and we report all of them. The result is that ESPA puts papers in roughly the right order, so approved papers usually score higher than disapproved ones. But its own scores are about 20 to 30 points lower than the panel's. A calibration trained on past panel results narrows that gap, but it failed one of its two rules: it's still further from the panel than guessing the panel's average. So it isn't validated, and a note under the score says it's approximate.

**"Then why show a score at all?"**
> The order is useful: a lower score does point to a weaker paper. And the score sits beside the part that does help: specific weaknesses, each tied to a quote from the student's own text, and an improvement plan. The decision stays with the panel.

**"Why are its scores so low?"**
> Its instructions say a "major" weakness is one the panel would require to be fixed and checked again. That's the Rating Sheet's own wording for Approved with Revisions, so a single major weakness keeps a paper below 86. We tried rewording it, but the reworded versions gave almost every paper 78 or 82 and lost the ordering, so we kept the original.

**"Can't you just adjust the scores upward?"**
> We did, and that's the score users see. The first attempt used only 6 scored papers, all rated 85 to 98, and learned to predict about 93 for everything. The trained calibration also counts Disapproved papers, as "below 75", so it can reach low scores. It got pass or fail right for 17 of 23 papers, as an exploratory result, but it failed its score rule. It was adopted anyway because the System Expert asked for a trained model, and it won't be called validated until new papers are scored under a rule fixed in advance.

---

## Duplicate topics

**"How does it know if a topic has been done before?"**
> Two checks. First, it compares the title with every past CCS title, word by word, ignoring common words like "system" and "web-based"; 40% or more in common is flagged, with the percentage shown. Second, it finds the three past studies whose titles and abstracts share the most words with the paper, and asks the model whether it's the same idea under a different title. Both appear as warnings; the panel decides.

**"Does it search the internet or IEEE?"**
> No. It checks only the college's own list of past research. That keeps it offline and private.

---

## Trust and safety

**"Can the AI make things up?"**
> Yes, language models can. Two safeguards: every weakness and strength must quote the student's paper, and ESPA checks that each quote really is in the paper, marking any that aren't. And if the model's answer is unreadable, ESPA asks once more, then reports an error. It never invents a score. In the chat, the screen tells students to check any study, dataset or tool the AI names.

**"Is students' work safe?"**
> Everything runs on this laptop: the model, the database and the app. Nothing is sent to the internet or to a cloud AI service. (For testing only, we ran the trial batch on a borrowed Google Colab computer with the same open model, because our desktop overheated; the papers went only to that machine, never to an AI service.) Other computers can use it over the local network. Each student sees only their own papers, chats are private to the student, and faculty see only the papers students asked them to review.

**"Won't students just let the AI write their paper?"**
> ESPA doesn't write papers. The evaluation critiques what the student wrote, and the chat personas are instructed not to write the proposal for them. They ask questions and point out gaps.

---

## Design choices

**"Why this model and not ChatGPT?"**
> Privacy and cost. ChatGPT would send students' unpublished ideas to an outside company, which would need the university's data privacy approval. We use Qwen 3.5 9B, an open model that runs offline on a 16 GB laptop. We switched to it from Qwen 2.5 7B because it reports stronger reasoning, and we tested it the same way.

**"Why is it slow?"**
> It runs on the processor, without a graphics card. We measured one evaluation at about 7 minutes on a desktop processor; a chat reply takes around a minute. The evaluation is saved even if the student leaves the page. With a graphics card it took under a minute, with no code change.

**"Your manuscript mentions three fine-tuned models and a weighted ensemble. Where are they?"**
> We dropped them. The data meant to train them turned out to be generated, not real panel evaluations, so models trained on it would have learned made-up scores. ESPA uses one model with clear instructions, which we could test honestly against real panel ratings, and a small calibration trained on real panel results.

**"Why three chat personas?"**
> They mirror the roles in the Undergraduate Thesis course: the Research Adviser (direction, gap, novelty), a technical expert (feasibility, data, architecture), and the Academic Editor (wording, format, objectives). It's one model with three sets of instructions, each adjusted to the student's program.

---

## What's next

**"How would you make it better?"**
> Three things. First, validating the calibration on papers collected after October 29, scored once under a rule fixed in advance. Second, measuring the feedback instead of the number: how many of the panel's written comments ESPA's weaknesses also raise, which we planned but didn't carry out. Third, a short questionnaire asking panelists how they judge a title proposal, in their own words, to improve the instructions.

**"What does your study actually claim, then?"**
> That a small model running offline on a laptop can give students quoted, specific feedback on their concept papers, and flag possible duplicate topics, before the Title Proposal. We measured how closely its scores agree with the panel, and they don't agree closely enough to replace the panel's judgment.
