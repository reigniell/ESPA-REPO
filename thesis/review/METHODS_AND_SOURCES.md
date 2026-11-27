# ESPA's Scoring Methods and Their Sources

For the client: what each scoring and evaluation method in ESPA is, why it's used, and the published research behind it, so every choice can be defended before the panel. Written 2026-10-20.

Every source below was checked online against the paper or its official page (ACL Anthology, arXiv, journal or PubMed Central page). Where a number is quoted, it was read in the paper itself. **Preprints** (posted online, not yet peer-reviewed) are marked; prefer the peer-reviewed sources in the manuscript, and present preprint-backed methods as exploratory.

The technical version of this list, with how each method is wired into ESPA, is in `../../SPEC.md` ("Alignment with the panel" → "Sources").

---

## 1. Using an LLM to score concept papers

**What ESPA does.** A local LLM (Qwen 3.5 9B; Qwen 2.5 7B until 2026-10-22) reads the concept paper, lists its weaknesses and strengths with quotes, and gives one overall score, the way a panelist writes one number on the Rating Sheet. A small calibration trained on past panel results then converts that score to the panel's scale (section 3).

**Why it's defensible.** Using LLMs as automatic raters is an established research area, and asking the model to explain its judgement while scoring is supported:

- **Zheng, L., et al. (2023).** Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena. *Advances in Neural Information Processing Systems 36* (NeurIPS 2023, Datasets and Benchmarks Track). arXiv:2306.05685.
  Strong LLMs used as judges reached over 80% agreement with human preferences, about the level humans reach with each other. The paper also documents the judges' biases (for example favouring longer answers), which is why ESPA's scores must be checked against the panel, not assumed correct.
- **Mizumoto, A., & Eguchi, M. (2023).** Exploring the potential of using an AI language model for automated essay scoring. *Research Methods in Applied Linguistics, 2*(2), 100050. https://doi.org/10.1016/j.rmal.2023.100050
  An early study showing a GPT model can score essays against a rubric with useful accuracy. (Checked through its DOI and citing papers.)
- **Stahl, M., Biermann, L., Nehring, A., & Wachsmuth, H. (2024).** Exploring LLM prompting strategies for joint essay scoring and feedback generation. *Proceedings of the 19th Workshop on Innovative Use of NLP for Building Educational Applications (BEA 2024)*, 283–298.
  Having the LLM produce feedback and the score together made the scores more accurate. ESPA does the same: weaknesses and strengths first, then the score.

**Likely panel question:** "Why one overall score instead of scoring each criterion?" The Rating Sheet itself has panelists write one final score, and there are no per-criterion panel scores to check criterion scores against (see `../../docs/decisions/001-holistic-scoring.md`).

---

## 2. Why ESPA's raw scores need correcting

**What was observed.** On the first rated papers, ESPA gave 78 to papers the panel scored about 95. This is expected, and documented:

- **Mathew, J. G., Taher, S., Kundu, A., & Barbosa, D. (2026).** LLMs do not grade essays like humans. *Computers and Education: Artificial Intelligence.* arXiv:2603.23714.
  Out-of-the-box GPT and Llama graders agree only weakly with human graders. "LLMs tend to avoid assigning extreme scores, compressing the scoring range," giving weak essays too much and strong essays too little, in "an approximately linear trend."
- **Liu, Y., Iter, D., Xu, Y., Wang, S., Xu, R., & Zhu, C. (2023).** G-Eval: NLG evaluation using GPT-4 with better human alignment. *Proceedings of EMNLP 2023*, 2511–2522.
  When an LLM writes a score directly, "one digit usually dominates the distribution of the scores," which "may lead to the low variance of the scores and the low correlation with human judgments."

**How to say it to the panel:** "Uncorrected LLM scores are known to bunch in the middle of the scale. That is why ESPA is measured against real panel ratings and corrected with the methods in section 4, rather than trusted as is."

---

## 3. How ESPA is measured against the panel (the evaluation script)

`npm run evaluate` scores the rated papers with ESPA (without showing it the panel's ratings) and compares the results with the panel's. Each number is reported with a 95% confidence interval.

| Metric | What it tells you | Source |
|---|---|---|
| **Quadratic weighted kappa (QWK)** | Agreement with partial credit for near misses (1 = identical, 0 = chance). The main metric in automated scoring | **Cohen, J. (1968).** Weighted kappa: Nominal scale agreement with provision for scaled disagreement or partial credit. *Psychological Bulletin, 70*(4), 213–220. **Williamson, D. M., Xi, X., & Breyer, F. J. (2012).** A framework for evaluation and use of automated scoring. *Educational Measurement: Issues and Practice, 31*(1), 2–13 |
| **MAE, Pearson r, verdict agreement** | Average gap in points; whether ESPA ranks papers like the panel; how often it gives the same verdict | Reported alongside QWK because QWK alone can mislead: **Doewes, A., Kurdhi, N. A., & Saxena, A. (2023).** Evaluating quadratic weighted kappa as the standard performance metric for automated essay scoring. *Proceedings of the International Conference on Educational Data Mining (EDM 2023)* |
| **ICC(1,1)** between panelists | How much panelists agree with each other: the realistic ceiling for ESPA | **Shrout, P. E., & Fleiss, J. L. (1979).** Intraclass correlations: Uses in assessing rater reliability. *Psychological Bulletin, 86*(2), 420–428. **Koo, T. K., & Li, M. Y. (2016).** A guideline of selecting and reporting intraclass correlation coefficients for reliability research. *Journal of Chiropractic Medicine, 15*(2), 155–163 |
| **95% confidence intervals** | How much each number could change with a different set of papers | **Efron, B., & Tibshirani, R. J. (1993).** *An Introduction to the Bootstrap.* Chapman & Hall |
| **Leave-one-out testing** | Every improvement is tested on papers it wasn't built from | **Stone, M. (1974).** Cross-validatory choice and assessment of statistical predictions. *Journal of the Royal Statistical Society: Series B, 36*(2), 111–147. Recent: **Bates, S., Hastie, T., & Tibshirani, R. (2024).** Cross-validation: What does it estimate and how well does it do it? *Journal of the American Statistical Association, 119*(546), 1434–1445 |
| **Censored regression (Tobit)** for the trained calibration | Learns from Disapproved papers, which have no panel score, as "below 75" | **Tobin, J. (1958).** Estimation of relationships for limited dependent variables. *Econometrica, 26*(1), 24–36. Recent: **Cameron, A. C., & Trivedi, P. K. (2022).** *Microeconometrics Using Stata: Vol. 2. Nonlinear Models and Causal Inference Methods* (2nd ed.), ch. 19 "Tobit and selection models". Stata Press |

**Notes for the manuscript.**
- Koo & Li require stating the ICC form. ESPA uses **ICC(1,1): one-way random effects, absolute agreement, single rater**, because different panelists rated different papers. Their interpretation guide: below 0.5 poor, 0.5–0.75 moderate, 0.75–0.9 good, above 0.9 excellent, judged on the confidence interval, not just the single number.
- A **baseline** that always predicts the panel's average score is also reported. ESPA must beat it to show it's doing more than guessing the typical score.

---

## 4. Ways to make ESPA agree more with the panel

None of these change the Qwen model itself. Each was to be kept only if it improved the leave-one-out results, and all versions tried are reported, not just the best. The exception is the trained calibration (section 4.3), which failed its rules and was adopted anyway.

**The comparison was fixed in advance (2026-10-20).** Before the first full results were seen, the versions to compare, their order and the main metrics (verdict agreement and MAE) were written down in `../../SPEC.md` ("Versions to compare"): V0 untuned, V0 + calibration, V1 + rated examples, V2 + probability-weighted score, V3 + calibration. Fixing them in advance means nobody can say methods were tried until one happened to look good. Mention this in the methodology chapter.

### 4.1 Rated examples in the prompt (few-shot) — strongest evidence, first choice

**What it does.** Before scoring a paper, ESPA shows Qwen the 1–2 most similar rated papers with the panel's score and comments. A paper is never shown as its own example.

- **Yancey, K. P., Laflair, G., Verardi, A., & Burstein, J. (2023).** Rating short L2 essays on the CEFR scale with GPT-4. *Proceedings of the 18th Workshop on Innovative Use of NLP for Building Educational Applications (BEA 2023)*, 576–584.
  Without examples, GPT-4 did worse than a baseline that only measured essay length. With rated ("calibration") examples it nearly matched a trained scoring system (QWK 0.81 vs 0.84; the two human raters agreed at 0.87).
- **Liu, J., Shen, D., Zhang, Y., Dolan, B., Carin, L., & Chen, W. (2022).** What makes good in-context examples for GPT-3? *Proceedings of Deep Learning Inside Out (DeeLIO 2022).*
  Choosing examples similar to the input works better than choosing them at random.

**Needs:** about 20 or more scored papers, spread across the score range.

### 4.2 Probability-weighted score, or averaging several runs — good evidence

**What it does.** Instead of taking the one score Qwen writes, use how likely Qwen thought each score was, and take the expected score. This needs one call. The fallback is asking Qwen 5 times with a little randomness and averaging, which costs 5 times the time on the laptop.

- **Liu et al. (2023), G-Eval** (section 2): weights each possible score by the model's probability for it; for GPT-4, which gives no probabilities, it samples 20 answers to estimate them ("n = 20, temperature = 1"). This addresses the bunched-score problem.
- Checked 2026-10-20: the installed Ollama (0.40.6) returns these probabilities for Qwen 2.5 7B. Qwen writes a score one digit at a time, so the full probabilities are available for the tens digit only; ESPA's version weights the tens digit and keeps the units digit Qwen wrote. Describe this adaptation in the manuscript.
- **Wang, X., Wei, J., Schuurmans, D., Le, Q., Chi, E., Narang, S., Chowdhery, A., & Zhou, D. (2023).** Self-consistency improves chain of thought reasoning in language models. *International Conference on Learning Representations (ICLR 2023).*
  Sampling several answers and combining them beats taking one answer.

### 4.3 Calibration (a small correction formula) — partial evidence

**What it does.** A simple linear formula, fitted on the scored rated papers, maps ESPA's raw score to the panel's scale (for example `final = a × ESPA score + b`), optionally using the number of critical and major weaknesses as a second input. This fills the role the manuscript gave to the "weighted fusion" of the three fine-tuned models.

- **Mathew et al. (2026)** (section 2) found the score compression is approximately linear, so a linear correction is the matching fix.
- **Riley, R. D., et al. (2020).** Calculating the sample size required for developing a clinical prediction model. *BMJ, 368*, m441.
  How many cases a prediction formula needs depends on the data; with 30–50 papers, the formula is kept to 1–2 inputs.

**Be upfront about:** no peer-reviewed study was found that tests this exact correction on new essays. Its justification in the thesis must come from ESPA's own leave-one-out results.

**What was built (2026-10-29).** With only the 6 scored papers (all 85–98), the first version learned to say about 93 for everything. The trained calibration uses censored regression (section 3), so it also learns from Disapproved papers as "below 75". It takes one input, the raw score, and was fitted on 23 papers. It failed its score rule, and it was adopted at the System Expert's request; it is not validated.

### 4.4 Rewriting the rubric from the panel's comments — weak evidence, exploratory

**What it does.** Rewrite the score-band descriptions in the prompt around what actually cost papers points in the panel's comments.

- **Harada, K., Yoshida, L., Kojima, T., Iwasawa, Y., & Matsuo, Y. (2025).** Automated refinement of essay scoring rubrics for language models via reflect-and-revise. arXiv:2510.09030. **Preprint, not peer-reviewed.**
  Revising the rubric based on gaps between the LLM's and humans' scores raised QWK by up to 0.47. The models tested included a Qwen model.

**Present it as exploratory**, since its only support is a preprint.

---

## 5. Why not fine-tune, and what replaced the three fine-tuned models

The manuscript describes three fine-tuned models (CCS Contextual Model, CCS Statistical Scorer, HuggingFace CPU Expert Model) fused with Qwen by a weighted ensemble. These were dropped (`../../docs/decisions/002-no-fine-tuned-models.md`): fine-tuning needs hundreds of rated papers and a supported GPU, and there are 39 papers and a CPU laptop.

| Manuscript model | What does its job now |
|---|---|
| CCS Contextual Model (fit to the program) | Each program's focus is given to Qwen in the prompt |
| CCS Statistical Scorer (section quality, thin or generic text) | The quality gate, plus Qwen's weaknesses rated minor / major / critical |
| HuggingFace Expert Model (Strong / Moderate / Weak) | Qwen's score mapped to the Rating Sheet's verdict bands |
| Weighted fusion of the models | Calibration (section 4.3), checked with the evaluation script |

The manuscript must be revised to describe this design (see `MANUSCRIPT_INCONSISTENCIES.md`).

**Fine-tuning was tried anyway (2026-10-30) and couldn't be trained on free hardware.** To test whether fine-tuning beats the trained calibration, Qwen 3.5 was to be fine-tuned on the 23 rated papers with QLoRA and compared with raw and calibrated Qwen on the same five folds, under a rule fixed in advance (`../../SPEC.md`, "Fine-tuned Qwen comparison"). On Colab's free T4 the training ran out of GPU memory on the first step, for the 9B and the 4B model, because the training library runs Qwen 3.5 in 32-bit precision on that GPU and the longest paper is about 9,700 tokens long. Chapter 4 reports it as not trainable on free hardware; the app is unchanged.

- **Dettmers, T., Pagnoni, A., Holtzman, A., & Zettlemoyer, L. (2023).** QLoRA: Efficient finetuning of quantized LLMs. *Advances in Neural Information Processing Systems 36* (NeurIPS 2023). https://proceedings.neurips.cc/paper_files/paper/2023/hash/1feb87871436031bdc0f2beaa62a049b-Abstract.html
  The base model is stored in 4 bits and frozen; only small adapter matrices are trained, which let the authors fine-tune a 65-billion-parameter model on one 48 GB GPU.
- **Hu, E. J., Shen, Y., Wallis, P., Allen-Zhu, Z., Li, Y., Wang, S., Wang, L., & Chen, W. (2022).** LoRA: Low-rank adaptation of large language models. *ICLR 2022*. https://arxiv.org/abs/2106.09685
  The adapter method QLoRA builds on: low-rank matrices added to each layer, with the original weights frozen.
- **Kohavi, R. (1995).** A study of cross-validation and bootstrap for accuracy estimation and model selection. *Proceedings of IJCAI 1995*, 1137–1145. https://mlanthology.org/ijcai/1995/kohavi1995ijcai-study
  Stratified k-fold cross-validation: each fold keeps the classes in the same proportion, as the comparison's folds keep passed and Disapproved papers spread evenly.

---

## 5a. Comparing papers instead of scoring them (pilot, 2026-10-22)

**What was observed.** Qwen 2.5 7B wrote the same score, 78, for papers the panel rated 90–97.5 and for papers it Disapproved. No formula applied afterwards can separate papers that received the same number, so calibration alone cannot fix this.

**What ESPA tests.** Instead of asking for a number, Qwen is shown two papers and asked which one the panel would rate higher. The pilot uses 10 pairs of already-rated papers, each asked twice with the order swapped, and passes only if Qwen picks the higher-rated paper in at least 15 of 20 answers and changes its answer in at most 3 of the 10 pairs. The rule was written down before running.

- **Liusie, A., Manakul, P., & Gales, M. (2024).** LLM comparative assessment: Zero-shot NLG evaluation through pairwise comparisons using large language models. *Proceedings of EACL 2024* (long papers), 139–151. https://aclanthology.org/2024.eacl-long.8/
  For moderately sized LLMs, comparing two texts worked better than asking for a score, including on inputs over 5,000 tokens.
- **Shibata & Miyamura (2025).** LCES: Zero-shot automated essay scoring via pairwise comparisons using large language models. *Proceedings of EMNLP 2025*, 29988–30001. https://aclanthology.org/2025.emnlp-main.1523/
  Pairwise comparison raised an 8-billion-parameter model's essay-scoring agreement (QWK) from 0.194 to 0.670. It also measured how often small models change their answer when the order is swapped (about 22% for Llama-3.1-8B, 43–51% for Mistral-7B), which sets the pilot's threshold.
- **Poudel, Gu, Lynch & Gao (2026).** Two uses of human-scored anchors: Few-shot direct scoring and anchor-based comparative grading. *Proceedings of AIME-Con 2026*, Vol. 1, 458–465. https://aclanthology.org/2026.aimecon-main.51/
  Comparing each essay with six human-scored reference essays raised QWK by 0.11–0.13 over direct scoring and made results more stable, though exact-score matches fell. This is the method ESPA would build if the pilot passes. Their model was much larger (35B), which is why the pilot is needed first.
- **Zheng et al. (2023)**, listed in section 1, and **Qin et al. (2024)**, *Findings of NAACL 2024* (https://aclanthology.org/2024.findings-naacl.97/): ask both orders, because LLM judges favour one position.

**Likely panel question:** "Why not just ask for a score?" ESPA did, in four versions, and the scores bunched at one or two values regardless of quality (section 4 and SPEC "Versions to compare").

---

## 6. What the thesis can claim

From the evaluation results, in this form: "On papers it was not tuned on, ESPA's scores agree with the panel to degree X (QWK, MAE, verdict agreement, with 95% confidence intervals), compared with panelist-to-panelist agreement of Y." Not "ESPA scores like the panel." With fewer than about 50 papers, the confidence intervals will be wide, and that must be reported.
