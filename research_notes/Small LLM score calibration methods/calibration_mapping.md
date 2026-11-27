# Post-hoc calibration / score mapping of LLM-judge scores with ~16–26 human-scored examples

Context: Qwen 2.5 7B (CPU, no fine-tuning) scores concept papers on 0–100. Raw scores bunch at 78/72 and sit about 15 points below raters. A linear fit on 6 papers, all scored 85–98, overfit and pushed failing papers above 75. Failing papers have only a verdict ("below 75").

Verification legend: **[V-full]** = I read the full text (PDF extracted locally) or the official abstract page. **[V-abs]** = official abstract or publisher page only. **[V-snip]** = search-result summary only; check before citing in the thesis. Preprints are labelled **(preprint, not peer-reviewed)**.

## Q1. Which mapping methods are used for LLM-as-judge / AES with small samples, and what results are reported?

### Takeaway
At n≈20 the psychometric small-sample equating literature points one way: low-parameter maps that are pinned at fixed points (mean equating, linear, and especially circle-arc equating) beat flexible maps such as smoothed equipercentile. In ML calibration, flexible isotonic regression loses to 2-parameter sigmoid/linear maps unless there are hundreds of examples. LLM-specific evidence (EMNLP 2026) says post-hoc affine rescaling on fewer than about 40 human anchors is unreliable and can hurt. Anchor-based comparative judgment, which ranks the target against scored anchors, is the main LLM-native alternative. It only works inside the score range the anchors cover.

### Cited Findings

**Test equating / linking (psychometrics): the closest analogue to "map scale X onto scale Y with few people"**
- The standard reference for mean, linear, and equipercentile equating (random-groups and nonequivalent-groups designs, smoothing, standard errors of equating) is Kolen, M. J., & Brennan, R. L. (2014). *Test Equating, Scaling, and Linking: Methods and Practices* (3rd ed.). Springer, Statistics for Social and Behavioral Sciences, ISBN 978-1-4939-0316-0 [V-abs] — [Springer](https://www.springer.com/gp/book/9781493903160); [Psychometrika review](https://www.cambridge.org/core/journals/psychometrika/article/abs/m-j-kolen-r-l-brennan-2014-test-equating-scaling-and-linking-methods-and-practices-third-edition-new-york-springer-566-pages-us14900-isbn-9781493903160/261F76DE49AFE7D679717251A31EB38A)
- **Circle-arc equating** (Livingston & Kim) is a nonlinear small-sample method. It forces the equating curve through 2 prespecified endpoints plus one middle point estimated from the data. Citation: Livingston, S. A., & Kim, S. (2009). "The circle-arc method for equating in small samples." *Journal of Educational Measurement*, 46(3), 330–343, doi:10.1111/j.1745-3984.2009.00084.x [V-snip for the JEM record; method description from the ETS 2008 report page] — [ETS RR (2008) "Small-Sample Equating by the Circle-Arc Method"](https://www.ets.org/research/policy_research_reports/publications/report/2008/hsqc.html)
- Livingston & Kim (2010), ETS RR-10-05, "An empirical comparison of methods for equating with randomly equivalent groups of 50 to 400 test takers." Resampling with 400/200/100/50 per form, 6 form pairs, 1,000 replications, RMSD against a full-group (9,000+) equipercentile criterion. Methods: smoothed equipercentile, linear, mean, circle-arc, and identity. **Circle-arc was most accurate at every sample size**, "particularly in the upper half of the score distribution" [V-abs] — [ETS](https://www.ets.org/research/policy_research_reports/publications/report/2010/ibno.html)
- Kim & Livingston (2009), ETS RR-09-38, "Methods of linking with small samples in a common-item design: An empirical comparison." New-form samples of **100, 50, 25, and 10**, reference samples 3× larger, 1,000 replications. Methods: chained equipercentile (smoothed), chained linear, chained mean, circle-arc. **Chained mean equating was most accurate for low scores. Circle-arc was most accurate overall, especially in the upper half** [V-abs] — [ETS](https://www.ets.org/research/policy_research_reports/publications/report/2009/hybc.html). The peer-reviewed version is Kim, S., & Livingston, S. A. (2010), "Comparisons among small sample equating methods in a common-item design," *JEM* 47(3), 286–298 [V-snip] — [ETS record](https://www.ets.org/research/policy_research_reports/publications/article/2010/ikyu.html)

**ML probability calibration (linear/sigmoid vs isotonic)**
- Niculescu-Mizil, A., & Caruana, R. (2005). "Predicting Good Probabilities With Supervised Learning." ICML 2005 [V-full]. Quoted from the paper: "Isotonic Regression is more prone to overfitting, and thus performs worse than Platt Scaling, when data is scarce", and "When the calibration set is small (less than about 200-1000 cases), Platt Scaling outperforms Isotonic Regression with all nine learning methods ... because Isotonic Regression is less constrained." Their main experiments calibrate on 1,000 cases — [PDF](https://www.cs.cornell.edu/~alexn/papers/calibration.icml05.crc.rev3.pdf)
- scikit-learn documentation (a library guideline, not a study): isotonic calibration is not advised "with too few calibration samples (<<1000) since it tends to overfit" [V-snip] — [scikit-learn docs](https://scikit-learn.org/0.18/modules/generated/sklearn.calibration.CalibratedClassifierCV.html)

**LLM-as-judge calibration with human anchors**
- Mukherjee, Hamna, Bali, Sitaram. "The Geometry of LLM-as-Judge: Why Inter-LLM Consensus Is Not Human Alignment." arXiv 2606.03043 (v2, 2 Sep 2026). The arXiv page lists it as accepted at EMNLP 2026 [V-full, PDF text extracted]. They fit **per-rubric affine maps** of a judge onto *n* human-anchored items (500 resamples) and measure held-out stacked Pearson r. Findings: "Rescaling improves monotonically with anchors but plateaus below the uncalibrated judge on gemma-3 ... and under ∼40 anchors its interval spans zero". Rescaling "hurts below ∼40–80 anchors", and fits were degenerate at n=5. In their setup, demonstration anchoring (human-rated examples in the prompt) gave gains that rescaling "never reproduces". Their recommended protocol says "On failure, anchor on human-rated demonstrations; rescaling does not help." Caveat: their metric is a stacked correlation across rubrics, not absolute-error agreement on one 0–100 scale — [arXiv](https://arxiv.org/abs/2606.03043)
- Hashemi, Eisner, Rosset, Van Durme, Kedzie (2024). "LLM-Rubric: A Multidimensional, Calibrated Approach to Automated Evaluation of Natural Language Texts." ACL 2024 (Long), pp. 13806–13834, doi:10.18653/v1/2024.acl-long.745 [V-snip/abs]. The LLM answers 9 rubric questions. Its probability distributions over the answers feed a small feed-forward network with judge-specific and judge-independent parameters, which predicts human overall satisfaction (1–4). Reported RMS error was <0.5, about a 2× improvement over the uncalibrated baseline — [ACL Anthology](https://aclanthology.org/2024.acl-long.745)
- Lee, Zeng, Jeong, Sohn, Lee. "How to Correctly Report LLM-as-a-Judge Evaluations." arXiv 2511.21140 (v4 May 2026; journal-ref ICML 2026) [V-abs]. They use a small human-labelled calibration set to estimate judge sensitivity and specificity, then bias-correct aggregate scores with confidence intervals that cover both test and calibration uncertainty. This applies to **binary** labels and to aggregate accuracy, not per-item numeric mapping — [arXiv](https://arxiv.org/abs/2511.21140)

**Rank-then-map / anchor-based comparative judgment**
- Poudel, Gu, Lynch, Gao (2026). "Two Uses of Human-scored Anchors: Few-shot Direct Scoring and Anchor-based Comparative Grading." AIME-Con 2026 (NCME), Vol. 1, pp. 458–465 [V-full]. Model: Qwen 3.6 35B on PERSUADE 2.0, 3 prompts, 1–6 holistic scale, **6 anchor essays (one per score level)**. Comparative grading compares the target with each anchor pairwise, then turns the outcomes into a score posterior through naive-Bayes aggregation fitted on a validation set. Summer Project: direct R²=0.1020 / QWK=0.5880 vs comparative R²=0.2701 / QWK=0.7157. Distance Learning: direct QWK 0.6640 vs comparative 0.7704. However, **direct scoring had higher exact-match accuracy** on all three prompts (e.g., 47.22% vs 39.70%), while its misses were larger. Comparative grading was more stable (pairwise pooled QWK across runs rose from 0.7990 to 0.9129). The authors flag the Bayesian aggregator as a weakness that produced outliers — [ACL Anthology PDF](https://aclanthology.org/2026.aimecon-main.51.pdf)
- Bezirhan & von Davier (2026). "Anchored Bradley-Terry Calibration Using LLM Comparative Judgments." AIME-Con 2026, Vol. 1, pp. 365–371 [V-full]. LLM judges compared new TIMSS items against anchors with **known difficulties entered as fixed offsets** in a Bradley-Terry model (BradleyTerry2). Overall r=.484 with operational difficulty. **Within the anchor range (n=69): r=.372. Below the anchor range (n=31): r=−.041 (ρ≈0)**. The authors conclude that anchor coverage at the extremes is critical — [ACL Anthology](https://aclanthology.org/2026.aimecon-main.40/)
- Liusie, Raina, Fathullah, Gales (2024). "Efficient LLM Comparative Assessment: A Product of Experts Framework for Pairwise Comparisons." EMNLP 2024 (main) [V-snip]. Turns pairwise LLM comparisons into scores and reports that "as few as 2% of comparisons" match the performance of using all comparisons. The savings are in comparisons, not labels — [ACL Anthology](https://aclanthology.org/2024.emnlp-main.389)

**Ordinal regression in AES (encoder-based, not post-hoc)**
- Search results show CORAL ordinal heads and few-shot ordinal prototypical networks for AES, but these require training an encoder and do not map an LLM's raw score post hoc [V-snip]. Not pursued further — [RGU repository](https://rgu-repository.worktribe.com/output/2973989/towards-ordinal-few-shot-learning-for-automated-essay-grading)

### Inferences
- The project's failure (6 papers, all 85–98, pushing failing papers above 75) is the "outside the anchor range" failure that Bezirhan & von Davier measured directly (r≈0 below the anchors). It is also the regime where Mukherjee et al. find affine rescaling unreliable (n<40). With no anchors below 75, no mapping method can be trusted in the fail region.
- Among numeric maps, the small-sample equating evidence ranks: mean shift (1 parameter) ≈ circle-arc (pinned endpoints plus 1 data point) > linear (2 parameters) > equipercentile/isotonic (many parameters). Circle-arc suits the stated problem well: pin 0→0 and 100→100, and let one estimated middle point carry the ~15-point offset. The slope cannot then explode the way a free linear fit did.
- Raw scores that bunch at 2 values (78/72) carry almost no rank information, so any monotone map (linear, isotonic, equipercentile) can only output about 2 distinct values. Calibration cannot fix low resolution. The problem's own repo notes that V2 already uses a probability-weighted score from digit probabilities, which is the G-Eval/LLM-Rubric approach to getting a continuous input before mapping.

### Gaps
- I found no study that runs equating/linking methods (circle-arc, mean equating) on **LLM-judge** scores specifically. The transfer from test equating is an analogy.
- I could not verify how many human-labelled dialogues LLM-Rubric's calibration network was trained on.
- The full text of the 2009 JEM circle-arc paper and the 2010 JEM paper was not accessed. Numbers above come from the ETS report abstracts.

## Q2. How can verdict-only (censored "below 75") cases be used in fitting?

### Takeaway
The standard tool is a censored-likelihood (Tobit / interval) regression: scored papers contribute a density term, and verdict-only papers contribute P(score < 75). Tobit is well established for ceiling and floor effects in education test scores. I found **no** applied example of mixing numeric scores with pass/fail verdicts to calibrate an AES or LLM judge.

### Cited Findings
- Tobit regression handles test scores censored at a bound. UCLA OARC's worked example uses GRE scores bounded at 200/800 and notes that two students at 800 can differ in true aptitude [V-snip] — [UCLA OARC](https://stats.oarc.ucla.edu/stata/output/tobit-regression/)
- Hujar (2022), UNC Charlotte dissertation, "Combatting Ceiling Effects: Modeling High-Ability Student Growth Using Multilevel Tobit Regression." Tobit models on artificially censored test data came close to replicating the uncensored growth estimates under certain conditions (not peer-reviewed; dissertation) [V-snip] — [Niner Commons](https://ninercommons.charlotte.edu/record/2225)
- A gifted-education methods brief (SAGE, doi:10.1177/0016986210379095) argues that ANOVA and linear regression give biased estimates under floor or ceiling effects and presents Tobit as the fix [V-snip; title and authors not verified] — [SAGE DOI](https://https-sage-cnpereading-com-443.webvpn1.xju.edu.cn/doi/10.1177/0016986210379095)
- Implementation: R `AER::tobit()` (or `survival::survreg` with interval censoring). Tobit assumes Gaussian homoscedastic errors, and violations bias estimates [V-snip] — [metricgate docs](https://metricgate.com/docs/tobit-regression/)

### Inferences
- For this project the likelihood is simple. Scored paper i contributes φ((y_i − a − b·x_i)/σ)/σ. A verdict-only failing paper j contributes Φ((75 − a − b·x_j)/σ). This uses every failing paper to stop the line from lifting failing papers over 75, which is exactly the observed failure. It is about 15 lines with `scipy.optimize.minimize`, and needs no new dependency.
- An even simpler use of verdicts: choose the pass cut on the *raw* LLM scale (a threshold τ) that best separates pass from fail verdicts, and map scores only within bands. This is the threshold-sweep idea that judge papers use for binary labels (not verified as an education source).
- With ~20 points, Tobit's σ and slope will be poorly identified. Fixing the slope (shift-only Tobit, i.e. mean equating with censoring) is the defensible fallback.

### Gaps
- No peer-reviewed applied example was found of censored or ordinal models that mix band labels with numeric scores in AES or LLM-judge calibration.
- An ordinal cumulative-link model that combines numeric bins with a "<75" band is theoretically straightforward (interval censoring) but has no applied citation here.

## Q3. What minimum sample sizes are reported or recommended?

### Takeaway
Reported thresholds: isotonic needs roughly 200–1,000+ cases. LLM affine rescaling was unreliable below about 40 anchors and hurt below about 40–80. Small-sample equating was studied down to n=10–25 per form, where 1-parameter (mean) and pinned (circle-arc) methods won.

### Cited Findings
- Isotonic vs Platt crossover: "less than about 200-1000 cases" — [Niculescu-Mizil & Caruana 2005](https://www.cs.cornell.edu/~alexn/papers/calibration.icml05.crc.rev3.pdf)
- scikit-learn: avoid isotonic with "<<1000" samples — [scikit-learn](https://scikit-learn.org/0.18/modules/generated/sklearn.calibration.CalibratedClassifierCV.html)
- Affine rescaling of LLM judges: CI spans zero under about 40 anchors, hurts below about 40–80, degenerate at n=5 — [Mukherjee et al., arXiv 2606.03043 (EMNLP 2026)](https://arxiv.org/abs/2606.03043)
- Equating studied at new-form n = 100/50/25/10 (common-item design) and 50–400 (random groups). Circle-arc was best overall, and chained mean was best at low scores — [ETS RR-09-38](https://www.ets.org/research/policy_research_reports/publications/report/2009/hybc.html); [ETS RR-10-05](https://www.ets.org/research/policy_research_reports/publications/report/2010/ibno.html)
- Comparative grading with only 6 anchors (one per score level) reached QWK 0.72–0.77 — [Poudel et al. 2026](https://aclanthology.org/2026.aimecon-main.51.pdf)
- Riley et al. 2020 (BMJ) is already known to the requester and was not re-verified.

### Inferences
- At ~20 scored papers, the evidence supports at most 1 free parameter (a shift), or a pinned nonlinear curve with 1 data-estimated point. A free 2-parameter linear fit sits at the edge, and isotonic or equipercentile maps are well below their reported minimums.

### Gaps
- No source gives a sample-size rule specifically for calibrating LLM scores onto a 0–100 human scale by absolute error (MAE) rather than correlation.

## Q4. What is the simplest defensible option for ~20 examples, and what does the evidence say about overfitting?

### Takeaway
The simplest defensible option is a **1-parameter mean shift**, or a circle-arc map pinned at 0 and 100, fitted on all scored papers, with the 75 cut checked against verdict-only fails (or a shift-only Tobit that uses them). Report it with leave-one-out error. The evidence says flexible maps overfit at this n, and that no map can be trusted outside the human-score range the examples cover. Getting at least a few scored low/failing papers matters more than the choice of method.

### Cited Findings
- Low-parameter / pinned methods win in small-sample equating (mean equating best at low scores; circle-arc best overall) — [ETS RR-09-38](https://www.ets.org/research/policy_research_reports/publications/report/2009/hybc.html); [ETS RR-10-05](https://www.ets.org/research/policy_research_reports/publications/report/2010/ibno.html)
- Flexible (isotonic) calibration overfits when data are scarce — [Niculescu-Mizil & Caruana 2005](https://www.cs.cornell.edu/~alexn/papers/calibration.icml05.crc.rev3.pdf)
- Post-hoc affine rescaling of LLM judges is unreliable under about 40 anchors. Human-rated demonstrations in the prompt helped where rescaling did not — [Mukherjee et al. 2026](https://arxiv.org/abs/2606.03043)
- Anchor coverage: no recovery for items outside the anchor range (r=−.041) — [Bezirhan & von Davier 2026](https://aclanthology.org/2026.aimecon-main.40/)
- Comparative grading against scored anchors beat direct scoring on QWK and stability with the same 6 anchors, but lost on exact match — [Poudel et al. 2026](https://aclanthology.org/2026.aimecon-main.51.pdf)

### Inferences
- Recommended order for the thesis (simplest first):
  1. **Shift-only map** y = x + c, with c estimated on scored papers. If verdict-only fails exist, estimate c by censored likelihood (shift-only Tobit) so the fails pull c down. One parameter, so it cannot invert the ordering or explode the slope. Defensible as "mean equating" (Kolen & Brennan).
  2. **Circle-arc** (pinned 0→0, 100→100, middle point from the data). It allows a curved correction while staying at 1 estimated point. Livingston & Kim is the citation.
  3. Avoid free linear fits, isotonic, and equipercentile at n≈20, and especially when scored examples cover only 85–98.
- The bunching at 72/78 is a resolution problem, not a calibration problem. A shift will put those two values about 15 points higher but cannot separate a 60 from a 74. Comparative or rank-based scoring against scored anchors (Poudel et al.; Bezirhan & von Davier) is the evidence-backed way to gain resolution with a small model. It needs anchors spanning the whole range, failing papers included.
- Overfitting check: report leave-one-out MAE and band agreement for each candidate map against the identity (no mapping) baseline. The equating studies include the identity as a baseline, and a map that cannot beat it at n≈20 should not be used.

### Gaps
- No direct empirical comparison of shift vs circle-arc vs linear for LLM-judge scores at n≈20 was found. The project's own LOO evaluation would be the evidence.
- Bayesian/hierarchical shrinkage for LLM-score calibration: no applied source found within budget. Ridge or a prior on the slope centred at 1 is the obvious analogue, but it is uncited.
