# Mock Defense: Chapter 4

A practice script for defending Chapter IV. Read a question aloud, answer it without looking, then compare with the model answer. The terms are explained in `CHAPTER4_EXPLAINED.md`; questions about how the system works are in `DEFENSE_QA.md`.

**How to use it**
1. Practise the opening statement until you can say it in about a minute.
2. Have a groupmate play the panel: one question from each round, then the "pushes further" follow-ups.
3. Rehearse Round 3 (the score) and Round 4 (the hard questions) the most. The panel will spend its time where the results are weakest.

**Three rules for every answer**
1. **Lead with the number.** "13 of 13" beats "it performed well".
2. **Admit limits before they're pointed out.** A limit you name is a strength; one the panel finds is a weakness.
3. **Never defend more than you measured.** If it wasn't tested, say "we didn't test that", then what you'd do next.

---

## Opening statement (about 1 minute)

> Chapter IV reports how we tested ESPA against real CCS data. Before each test, we wrote down which papers to use, how many runs, and what counts as a pass, and we report every result, including the ones that went against us.
>
> Three results support the system. First, it's consistent: the same paper evaluated three times on the same machine got the same score every time, for all five papers. Second, the duplicate check caught all 13 known duplicates, ten copied theses and three concept papers that later became theses. Third, its feedback is grounded: about 80% of the quotes it uses as evidence are real text from the student's paper.
>
> Two results do not. The AI's own score runs about 20 to 30 points below the panel's, and it never gave the verdict Approved. A calibration we trained on past panel results narrows that gap, and it's what users see, but it failed one of its two pre-set rules, so it isn't validated. And while the program focus changes the score, we could not show that ESPA adapts to each program's requirements.
>
> So our claim is limited: ESPA gives students consistent, evidence-based feedback and warns them about repeated research, privately on a local machine, but its score is a rough indication and does not replace the panel.

---

## Round 1: Method

**Q1. "How do we know you didn't adjust the system until the results looked good?"**
> Every test's rules were written in our specification before it ran, with the date, and the scoring instructions were fixed on October 22. The one decision made after seeing a result was adopting the calibration, and the chapter says so. That's also why we report the results that went against us.

*If they push further: "Then why did you try so many versions?"*
> The versions were part of development, and the list was fixed before the first full run. We report them all under "Other Attempts" in Chapter IV, including the ones that failed. The deployed version was chosen for ranking papers best, not for the lowest error.

**Q2. "Why only five papers in the trial batch?"**
> They're the 2026 papers with full text and panel results, chosen to cover all three verdicts: two Approved, two Approved with Revisions and one Disapproved. With five papers we report counts like "5 of 5", not percentages or statistical claims.

**Q3. "Where did your rated papers come from?"**
> Real concept papers from 2025 and 2026, with the panel's actual Rating Sheet results. The panel recorded numeric scores only for papers it approved, so of the 20 papers from 2025 scored with the final prompt, 5 have scores, and of the 7 from 2026, 6 do. The rest have only the verdict.

**Q4. "Your tests ran on Google Colab. Doesn't that break your privacy claim?"**
> The deployed system runs entirely on one machine. For testing only, we moved the 31-evaluation batch to a Colab GPU because our desktop's processor overheated past 90 °C. Colab lent us a computer: we installed the same open model there ourselves. The papers went only to that machine, never to an AI service like ChatGPT. It's disclosed in the chapter.

*If they push further: "Did it change the results?"*
> Same model, same settings, same code. One difference we found and report: a CPU and a GPU can give slightly different scores for the same paper. That's in Research Question 5.

---

## Round 2: Results

**Q5. "Summarize your duplicate check results."**
> 13 of 13 passed. For the ten copied theses, the title check matched at 100% and the AI rated the overlap high every time. For the three concept papers that became theses, the titles matched at 80, 83 and 100%, also rated high. The right thesis was first on the shortlist in every case.

*If they push further: "That's easy, it's a copy. Would it catch a reworded idea?"*
> We didn't test reworded ideas, and we say so. The idea check is designed for that, since the AI compares the content rather than the title, but it's unmeasured. That's the first thing we'd add, with paraphrases written by a person, not the AI, so the AI isn't grading its own writing.

**Q6. "Was there any false alarm?"**
> One extra warning: for one paper, the AI also flagged a second thesis as a high overlap. Both automate faculty document evaluation with BERT. We reviewed it and judged it genuinely the same idea, so it's a correct related catch. On the trial papers, no false alarms appeared.

**Q7. "Explain the repeatability result in Table 13."**
> Each of five papers was evaluated three times with identical input. All five got the same score and verdict in all three runs. That's because the model runs at temperature 0, which removes randomness.

**Q8. "What does 59% of quotes found mean? Is ESPA making up 41%?"**
> No. 59% were found word for word. Of the rest, 48 were real passages the AI shortened with an ellipsis, and 21 pointed at a section the student left empty, which is accurate. About 80% are real text, and only about 10% couldn't be verified. We kept 59% as the official figure because that's the automatic check we defined before testing.

**Q9. "How long does one evaluation take?"**
> About 7 minutes on a desktop processor, and under a minute with a GPU. It's slow, but a student submits once and the result is saved even if they leave the page. The model uses about 6 GB of memory, so it fits a 16 GB laptop.

---

## Round 3: The score

**Q10. "Your MAE is 24.4. Isn't that terrible?"**
> Yes, and we say so. ESPA's scores are about 20 to 30 points below the panel's. For comparison, two panelists differ by about 3 points, and just guessing the panel's average would give an error of 2.4 on those same papers. That's why a note under the score says it's approximate, and why ESPA treats the quoted feedback as its main output.

**Q11. "But your verdict agreement is 75%. That's good, isn't it?"**
> It looks good, but it isn't evidence of accuracy. Most papers in our data were Disapproved, and ESPA says Disapproved to almost everything. A rule that always says Disapproved would also agree 75% of the time on those same papers. So the 75% comes from the data, not from ESPA judging well.

*This is the most important answer in the defense. Say it before they do.*

**Q12. "Then is the score useless?"**
> Not completely. ESPA ranks approved papers above disapproved ones 85% of the time, slightly better than paper length alone at 80%. So a lower score does tend to mean a weaker paper. But the margin is small and the papers few, so we don't claim the score is valid; it's an indication only.

**Q13. "Why doesn't ESPA score like the panel?"**
> Two reasons. First, ESPA only sees the concept paper. It judges the way a panelist would, against the same Rating Sheet criteria, but only within what is written on the page. Panelists bring much more: they hear the presentation and the answers to their questions, they know the field, the college's past projects and what is realistic for a student group, and they know the adviser and the client. ESPA has none of that context.
>
> Second, ESPA scores according to its instructions, and the instructions describe the Rating Sheet, not the panel. They tell the model what the criteria are, but not how our panelists actually think: what they look for first, what makes them disapprove a paper, how strict they are on each criterion, and how they turn their impressions into a number. A panelist's judgment comes from experience; ESPA only has the written criteria.

*If they push further: "So how would you make it more accurate?"*
> We tried one version already: instructions describing how the panel judges, based on the developer's own observations. It failed its rules: no approved paper reached 86, and a Disapproved paper tied for the highest score. A better version has to come from the panelists themselves, which is why we prepared a questionnaire asking how they judge a proposal, in their own words. That hasn't been tested, so we present it as a next step, not a proven fix.

**Q14. "Why are the scores so low?"**
> The instructions describe a "major" weakness using the Rating Sheet's own wording for Approved with Revisions, so a single major weakness keeps the score below 86. We tried rewording it, but the reworded versions gave nearly every paper the same score and lost the ranking. We kept the version that ranks papers best.

**Q15. "Why didn't you just add 20 points?"**
> That's close to what the trained calibration does. An earlier attempt, the correction line in "Other Attempts", used only six scored papers, all rated 85 to 98, so it learned to give about 93 to everything and verdict agreement fell to 23% and 13%. The trained calibration also counts the Disapproved papers, as "below 75", so its line can reach low scores: about 1.53 × the AI's score − 25.2.

**Q16. "What exactly did you train?"**
> Not the AI. We trained a small model after it: a linear regression that also counts Disapproved papers as "below 75", called a Tobit model. The input is two values for each of 23 past papers: the AI's score and the panel's result. 11 have a panel score and 12 were Disapproved. The output is three numbers: the slope, the shift and the typical spread. In the app, a raw 68 becomes 79, Approved with Revisions, Uncertain to pass.

**Q17. "Did the calibration pass its test?"**
> No. We fixed two rules before running it, and each paper was tested by a line that never saw it. It got pass/fail right for 17 of 23, against 12 for paper length and 12 for the majority answer, so that rule passed. But its average error was 8.55 points, against 5.59 for guessing the panel's average, so that rule failed, and with it the test. We report the 17 of 23 as exploratory only.

*If they push further: "Is it validated?"*
> No. It will be validated only when papers collected after October 29, 2026 are scored once, under a rule fixed in advance.

**Q18. "It failed. Why is it in the system?"**
> The System Expert asked that ESPA include a model trained on the project's data, and the developer adopted the calibration after seeing the result. The chapter says exactly that. Without it, nearly every paper shows as Disapproved. Users see a note that the score is approximate, the AI's own score is one tap away, and the panel still decides.

**Q19. "Did the calibration make ESPA better?"**
> Mixed. The gap to the panel shrank from 24 to 14 points on the 2025 papers and from 14 to 4 on the 2026 papers, but it's still further than guessing the panel's average. On the 2025 papers, pass/fail stayed at 16 of 20: it correctly passes three approved papers and wrongly passes three Disapproved ones, so verdict agreement fell from 75% to 65%. On the 2026 papers, pass/fail rose from 1 to 5 of 7, but it still passes the one Disapproved paper.

**Q20. "Can it fix the AI's mistakes?"**
> No. It only moves and stretches the scores, so it keeps the AI's order, and papers with the same raw score stay tied. A Disapproved paper that got a raw 72 is shown the same score as the approved papers that got 72. And the Likely, Uncertain and Unlikely labels were never tested; only pass/fail at 75 was.

**Q21. "Why are the scores always 62, 68, 72 or 78?"**
> That's how the model behaves: language models favour certain numbers. Across 31 evaluations, it gave only five distinct scores. It's another reason the score is coarse and the written feedback matters more.

**Q22. "Your Pearson r is 0.30. Explain."**
> Pearson r could only be computed on the five papers the panel scored numerically, all between 85 and 97.5. With five points, the confidence interval runs from −0.82 to 1.00, meaning it could be almost anything. We report it because the manuscript asks for it, but it can't be interpreted.

---

## Round 4: The hard questions

**Q23. "If the score doesn't work, what is your contribution?"**
> Three things we measured. A private, offline system that gives every student feedback tied to quotes from their own paper, consistently. A duplicate check that caught every known repeat in our tests. And an honest measurement of how far a small local AI is from panel judgment, using real panel data, with baselines. That last finding is useful to anyone planning AI assessment at the college.

**Q24. "Research Question 2 failed. Why keep it?"**
> We didn't change the research question after seeing the result. The finding is that the program focus changes the score, but every paper scored highest under BSIT, even the BSCS paper, so we can't tell awareness apart from BSIT being more lenient. A test of whether the feedback itself changes by program was planned but not carried out, and we say that.

*If they push further: "Why didn't you do that test?"*
> It needed a person to code every weakness by hand without knowing its program. We decided not to do it within the study period, before collecting any of that data. It's recommended for future work.

**Q25. "Your repeatability claim: same machine only. Isn't that a weakness?"**
> It's a limitation we found and report. On a CPU, one paper scored 72 where the GPU gave 78 three times. Computers do arithmetic very slightly differently, and at temperature 0 a tiny difference can change the AI's word choice. In practice, ESPA runs on one machine, so a student resubmitting the same paper gets the same result.

**Q26. "Students will trust the score anyway. Isn't that dangerous?"**
> That's why the app says under the score that it's approximate, and puts the quoted weaknesses and improvement plan at the centre. The panel still decides. We'd recommend the college use ESPA as a pre-check before the Title Proposal, not as a grade.

**Q27. "You didn't do the user survey. How do you know it's useful?"**
> We don't claim it is. We measured what the system does, not how people feel about it. The survey is designed in Chapter III and is the next step.

**Q28. "Is your result just because your AI is too small?"**
> Possibly. A larger model might judge better, but it wouldn't fit a 16 GB laptop, which was our constraint for privacy and cost. We did try fine-tuning Qwen on our 23 rated papers, but training ran out of memory at its first step on the free Colab GPU, on both the 9B and the smaller 4B model, and a paid GPU was out of budget. We tested the best option that fits.

---

## Round 5: Future work

**Q29. "What would you do with six more months?"**
> Four things, in order. Validate the calibration: score papers collected after October 29 once, under a rule fixed in advance. Rewrite the scoring instructions from what our panelists tell us in the questionnaire, then test that like every other version. Test reworded ideas in the duplicate check. And run the user survey with students and panelists.

**Q30. "Would a GPU fix your problems?"**
> It would fix the speed, from about 7 minutes to under a minute, with no code change. It wouldn't fix the score: the GPU runs gave the same pattern of low scores.

---

## Traps to avoid

| Trap | Why it's a trap | Say instead |
|---|---|---|
| "ESPA is 75% accurate." | Always-Disapproved scores the same | "Its verdict agreement equals a rule that always says Disapproved." |
| "ESPA detects plagiarism." | Only copies and real repeats were tested | "It caught all 13 known duplicates; reworded ideas weren't tested." |
| "It always gives the same score." | CPU and GPU differed | "Same score every time on the same machine." |
| "It's fast." | 7 minutes on a CPU | "About 7 minutes on a CPU, under a minute on a GPU." |
| "The AI never makes things up." | About 10% of quotes unverified | "About 80% of quotes are real text, and ESPA marks the ones it can't find." |
| "We trained the AI." | Qwen was never changed | "We trained a small calibration after it. The AI itself wasn't trained." |
| "The calibration improves accuracy." | It failed its score rule and isn't validated | "It narrows the gap, but it's further than guessing the panel's average, and it isn't validated." |
| "Fine-tuning lost." | It never ran | "It couldn't be trained on free hardware, so there was nothing to compare." |
| Getting defensive about the score | The panel will push harder | "Yes, the score doesn't match the panel. Here's what we measured instead." |
| "The AI just isn't good enough." | Sounds like giving up, and it isn't the whole reason | "It only sees the paper, and its instructions describe the Rating Sheet, not how our panelists actually judge." |
| Guessing an answer | One wrong number undoes the rest | "I'd have to check that; the exact figure is in Table X." |

---

## Numbers to know by heart

| | |
|---|---|
| Automated tests | **157 of 157** pass |
| Duplicate test | **13 of 13** (10 copies, 3 own theses) |
| Repeatability | **5 of 5** papers, same score 3 times |
| Quotes | **59%** word for word, **about 80%** real text |
| Score gap, raw | **24.4** points from the panel (panelists differ by **3**; guessing the average **2.4**) |
| Score gap, calibrated | **14.2** on 2025 papers, **3.84** on 2026 papers |
| Calibration test | pass/fail **17 of 23**; error **8.55** vs **5.59**: **failed** |
| Calibration line | **1.53** × raw **− 25.2**, fitted on **23** papers (**11** scored, **12** Disapproved) |
| Verdict agreement | **75%**, same as always-Disapproved |
| Ranking AUC | **0.85** vs paper length **0.80** |
| Speed | **about 7 min** on a desktop CPU, **43 s** on a GPU |
| Memory | **6.1 GB** model, **12.8 GB** peak, fits **16 GB** |
| Trial evaluations | **31** runs of **11** papers |
