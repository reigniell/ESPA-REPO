# Comparative (pairwise) and anchor-based LLM judging as an alternative to direct 0–100 scoring

Context: student concept papers of 2–8k tokens each, scored by local Qwen 2.5 7B on a CPU (1–4 min per call), with no fine-tuning and ~16–26 human-scored anchor papers. The target is within ~5 points of the panel average on a 0–100 scale. Direct scoring bunches at 78/72.

How the sources were checked: every source below was checked against its official page. For ACL Anthology, arXiv and Frontiers papers the full text was read (PDF to text). Pollitt 2012, Verhavert 2019 and Kim & Jo 2024 metadata were checked through Crossref. Preprints are labelled as such.

## Q1. Does pairwise/comparative LLM judging agree with humans better than direct (pointwise) scoring, especially for essays/long texts?

### Takeaway
Yes, consistently. Peer-reviewed work from 2024–2026 finds that pairwise comparison beats direct scoring for small and mid-size open models, both for essays (QWK gains of about 0.1–0.5) and for NLG evaluation, including inputs of more than 5k tokens. The one study closest to ESPA's setup compares the target essay against human-scored anchors one at a time. It found better QWK, R², adjacent agreement and run-to-run stability than few-shot direct scoring with the same anchors, but lower exact-match accuracy.

### Cited Findings
- **Poudel, Gu, Lynch & Gao (2026), "Two Uses of Human-scored Anchors: Few-shot Direct Scoring and Anchor-based Comparative Grading", Proc. AIME-Con 2026 (NCME), Vol. 1 Full Papers, pp. 458–465 (peer-reviewed).** This is the closest match to ESPA. Data: PERSUADE 2.0, three independent-writing prompts, n = 5,075, holistic 1–6 scale. Model: Qwen 3.6 35B. The direct condition puts 6 scored anchors (one per score level) in one prompt. The comparative condition compares the target with each of the 6 anchors separately ("which is better overall per rubric", JSON output). — [ACL Anthology](https://aclanthology.org/2026.aimecon-main.51/)
  - Summer Project: direct R² 0.1020, QWK 0.5880; comparative R² 0.2701, QWK 0.7157. Distance Learning: direct R² 0.3069, QWK 0.6640; comparative R² 0.4731, QWK 0.7704. — [same](https://aclanthology.org/2026.aimecon-main.51/)
  - Exact match was **higher for direct** scoring on all three prompts: Phones and Driving 47.22% vs 39.70%, Summer Project 43.20% vs 32.42%, Distance Learning 43.71% vs 40.22%. Adjacent (±1) agreement was 97.42–98.78% for comparative vs 89.99–93.04% for direct. — [same](https://aclanthology.org/2026.aimecon-main.51/)
  - Stability over repeated runs (Summer Project): perfect consistency rate was 28.46% for direct vs 67.03% for comparative. Avg SD fell from 0.3740 to 0.1648 and pairwise pooled QWK rose from 0.7990 to 0.9129. — [same](https://aclanthology.org/2026.aimecon-main.51/)
  - The LLM's individual pairwise judgments were "above 90% for all score levels" accurate. The authors blame the remaining error on the aggregation step: worst-case errors reached 3–4 points for comparative vs at most 2 for direct. — [same](https://aclanthology.org/2026.aimecon-main.51/)
- **Kim & Jo (2024), "Is GPT-4 Alone Sufficient for Automated Essay Scoring?: A Comparative Judgment Approach Based on Rater Cognition", Proc. 11th ACM Conference on Learning @ Scale (L@S '24), pp. 315–319, DOI 10.1145/3657604.3664703 (peer-reviewed short paper; also arXiv 2407.05733).** Data: ASAP sets 7 and 8 (essays of about 250 and 650 words), trait scoring, small test sets of 27–35 essays per trait. Method: zero-shot pairwise CJ with GPT-3.5 and GPT-4, scores from a Bradley–Terry fit (R `sirt::btm`), then linearly rescaled. — [arXiv](https://arxiv.org/abs/2407.05733); venue/pages checked through Crossref DOI 10.1145/3657604.3664703
  - Total QWK: rubric-based direct scoring 0.438 (GPT-3.5) and 0.567 (GPT-4); CJ 0.573 and 0.674; fine-grained CJ_F 0.641 and 0.776. Human–human QWK was 0.734. The paper reports CJ gains of about 30.8% (GPT-3.5) and 18.9% (GPT-4). — [arXiv HTML](https://arxiv.org/html/2407.05733)
  - The paper does not state how many comparisons were made per essay. The authors name adaptive CJ as future work. — [same](https://arxiv.org/html/2407.05733)
  - Small internal inconsistency: the text gives a GPT-4 Set 8 QWK range of 0.722–0.802, but the table shows 0.686–0.763. — [same](https://arxiv.org/html/2407.05733)
- **Shibata & Miyamura (2025), "LCES: Zero-shot Automated Essay Scoring via Pairwise Comparisons Using Large Language Models", EMNLP 2025 (main).** Method: the LLM judges which of two essays is better (chain-of-thought; ties allowed), and RankNet over essay embeddings turns the preferences into scalar scores. Data: ASAP and TOEFL11. — [ACL Anthology](https://aclanthology.org/2025.emnlp-main.1523/)
  - Llama-3.1-8B, average QWK on ASAP: Vanilla direct scoring 0.194, MTS (trait-rubric direct scoring) 0.391, LCES 0.670. — [PDF Table 2](https://aclanthology.org/2025.emnlp-main.1523.pdf)
  - LCES with Llama-3.1-8B (0.670) is about level with cross-prompt supervised models (PAES 0.678, PMAES 0.658) and below prompt-specific supervised models (0.740–0.792). — [PDF Table 3](https://aclanthology.org/2025.emnlp-main.1523.pdf)
  - Across backbones, LCES varies less than direct scoring: SD of average ASAP QWK across 5 LLMs is 0.021, vs 0.072 for MTS and 0.122 for Vanilla. — [PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)
  - Exception: on TOEFL11 with Mistral-7B, LCES was **worse** than MTS. The authors put this down to Mistral-7B's 51.4% order inconsistency. — [PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)
- **Liusie, Manakul & Gales (2024), "LLM Comparative Assessment: Zero-shot NLG Evaluation through Pairwise Comparisons using Large Language Models", EACL 2024 (long), pp. 139–151.** Models: FlanT5 (220M–11B) and Llama2-chat (7B, 13B). — [ACL Anthology](https://aclanthology.org/2024.eacl-long.8/)
  - "For moderately sized LLMs, comparative assessment outperforms absolute scoring". Moderate-size models were "ineffective in the prompt-scoring set-up", with Spearman correlations of only 10–20 on SummEval. Most 3B+ models reach 30–50 in the comparative setup. — [PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
  - Long inputs: Podcast summaries average more than 5k tokens of input (Llama2 only). The authors say comparative assessment "out-compet[es] all other baselines" there, and that prompt scoring had good system-level but poor summary-level correlation because of "the lack of granularity". — [PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
- **Zheng et al. (2023), "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena", NeurIPS 2023 Datasets & Benchmarks.** With GPT-4 as judge, agreement with human experts (non-tie) reached 85%, above human–human agreement (81%). Single-answer grading performed "slightly worse than pairwise comparison" but scales better. — [arXiv PDF](https://arxiv.org/pdf/2306.05685)
- **Liu et al. (2024), "Aligning with Human Judgement: The Role of Pairwise Preference in Large Language Model Evaluators" (PairS), COLM 2024 per its arXiv comments.** The abstract reports "significant improvements over direct scoring" using an uncertainty-guided, search-based (sorting-style) rank aggregation of local pairwise comparisons. Only the abstract was read, so no numbers are quoted here. — [arXiv](https://arxiv.org/abs/2403.16950)

### Inferences
- Poudel et al. 2026 is close to ESPA's exact design: human-scored anchors, target vs one anchor per call, then aggregation to a score. Its pattern (better ranking and stability, worse exact match, occasional outliers from aggregation) is the pattern ESPA should expect. Its model is much larger (35B) than Qwen 2.5 7B, so the >90% pairwise accuracy should not be assumed for 7B.
- Direct scoring that bunches at 78/72 is the "lack of granularity" failure Liusie et al. describe. Pairwise judgments sidestep it because the model never has to produce a number.

### Gaps
- No study found uses texts as long as 2–8k-token concept papers in a pairwise **essay-scoring** setting. Liusie's Podcast task (>5k tokens) is long but is summary evaluation, not student writing.
- No study found reports agreement on a 0–100 scale or "within N points" accuracy. All the essay work uses QWK on short ordinal scales (1–6, trait 0–3, etc.).

## Q2. How are comparisons against rated anchors turned into a numeric score? Any published procedure?

### Takeaway
Three published procedures fit ESPA's case.
1. **Threshold/Bayesian placement against one anchor per level** (Poudel et al. 2026). Each win or loss against an anchor scored k becomes a "score ≥ k" or "score ≤ k" observation. These are combined by naive Bayes, with per-anchor reliabilities learned on a validation set, and the posterior mean is the score.
2. **Bradley–Terry/Rasch with the anchor abilities held fixed**, choosing the next anchor adaptively, the way a computerized adaptive test does (Verhavert, Furlong & Bouwer 2022, human CJ).
3. **Win-ratio, Bradley–Terry or RankNet over many comparisons, then linear rescaling** (Liusie 2024; Kim & Jo 2024; LCES 2025). These rank a whole batch and are less suited to scoring one new paper.

### Cited Findings
- **Poudel et al. 2026, Bayesian aggregation.** For a target compared against anchors with score k = 1..6: a target win gives O_k = "score ≥ k" and an anchor win gives O_k = "score ≤ k". When i = k, both outcomes count as consistent. P(score = i | O) ∝ P(score = i) · Π_k P(O_k | score = i). The likelihood is p_k if consistent and 1 − p_k otherwise. Each p_k was estimated on a 200-essay validation set (1,200 comparisons, N_k = 100 per level), with Laplace smoothing (C_k + 1)/(N_k + 2). The final score is the posterior expected value Σ i·P(i | O), rounded to the scale. — [ACL Anthology](https://aclanthology.org/2026.aimecon-main.51/)
  - The authors' own judgement: "the Bayesian approach is not the best way to aggregate comparative judgments". It caused outliers of up to 4 points and an overall exact match of 37.44%, even though pairwise accuracy was above 90%. — [same](https://aclanthology.org/2026.aimecon-main.51/)
  - In every comparison the target was always shown as Essay A and the anchor as Essay B. No order swapping is described. — [same](https://aclanthology.org/2026.aimecon-main.51/)
- **Verhavert, Furlong & Bouwer (2022), "The Accuracy and Efficiency of a Reference-Based Adaptive Selection Algorithm for Comparative Judgment", Frontiers in Education 6, DOI 10.3389/feduc.2021.785919 (peer-reviewed; human judges, not LLMs).** — [Frontiers](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.785919/full)
  - A reference set is first calibrated by ordinary CJ, and its abilities are then **held fixed**, like pre-calibrated items in computerized adaptive testing. Each new work is first paired with a reference near the middle of the scale. Its ability is re-estimated after each judgment, and it is then paired with the reference that maximizes Fisher information, i.e. one of similar ability. Stopping is either at a fixed count or when the estimated reliability reaches a target (SSRi 0.70 or 0.90). — [same](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.785919/full)
  - Simulation: about 13 comparisons per work reached estimated SSRi 0.90. At 20 comparisons per work, mean SSRi was 0.93, vs 0.77 for semi-random pairing. Accuracy (RMSE) was better with more reliable reference sets, with gains flattening above a reference reliability of about 0.80. The simulation assumed perfectly consistent assessors (the authors' caveat). — [same](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.785919/full)
- **Pollitt (2012), "The method of Adaptive Comparative Judgement", Assessment in Education: Principles, Policy & Practice 19(3), 281–300, DOI 10.1080/0969594X.2012.665354.** This is the foundational ACJ paper: holistic pairwise judgments, scaled with a Rasch/Bradley–Terry-type model, with adaptive pairing. Metadata was checked through Crossref. The publisher page returned 403, so no numbers from the paper are quoted. — [Crossref DOI](https://doi.org/10.1080/0969594X.2012.665354)
- **Kim & Jo 2024.** Bradley–Terry latent estimates (R `sirt::btm`), linearly rescaled to the score range and rounded. — [arXiv HTML](https://arxiv.org/html/2407.05733)
- **Qin et al. 2024 (PRP-Allpair).** Score s_i = Σ_j 1·I(d_i > d_j) + 0.5·I(d_i = d_j). A pair counts as a win only if both orderings agree; otherwise it is a tie. — [Findings NAACL 2024 PDF](https://aclanthology.org/2024.findings-naacl.97.pdf)
- **Liusie et al. 2024.** Ranking by win ratio, ŝ_i = #wins / #comparisons involving i. — [EACL PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
- **LCES 2025.** RankNet beat both Bradley–Terry and Elo at every comparison budget tested (M = 50–10,000, GPT-4o), and stayed strong at M = 50–100 because it also uses essay embeddings. Latent scores were linearly mapped to the score range. Note: LCES used OpenAI text-embedding-3-large, so as published it relies on a cloud model. — [PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)

### Inferences
- For ESPA, the closest published fit is a hybrid: Verhavert's fixed-anchor Bradley–Terry with adaptive anchor choice, executed by an LLM judge as in Poudel 2026. With ~20 anchors on 0–100, the posterior mean (Poudel) or the BT ability estimate, mapped onto the anchors' panel scores, gives a continuous 0–100 value, not just a band. This combination is a design choice by inference; no paper publishes it with an LLM.
- Poudel's per-anchor reliability p_k needs a validation set (they used 200 essays). With only 16–26 papers, p_k would have to be one shared value, or estimated by leave-one-out among the anchors themselves (each anchor compared against the others).
- Turning a Bradley–Terry logit into 0–100 needs a mapping. With fixed anchors that carry panel scores, monotone interpolation between the scores of the anchors just below and above the estimate is a natural choice. This is inference, not published.

### Gaps
- No published LLM paper uses fixed-anchor Bradley–Terry or CAT-style adaptive anchor selection. Verhavert 2022 is human-only.
- None of these sources reports how to map a placement onto a fine 0–100 scale with many tied or close anchor scores.

## Q3. Known biases (position, length) and mitigations

### Takeaway
Position bias is large and gets worse as models get smaller. 7–8B models flip their verdict on 20–50% of swapped pairs. The standard fix is to ask both orders: a win counts only if both orders agree, otherwise it is a tie or the probabilities are averaged. It is consistently reported to help most for the most biased (smaller) models, and it doubles the number of calls. Verbosity/length bias is documented for LLM judges in general. Comparative designs are argued, but not shown, to reduce it in essay scoring.

### Cited Findings
- **Zheng et al. 2023 (NeurIPS D&B).** Consistency under swapping (default prompt): GPT-4 65.0%, GPT-3.5 46.2%, Claude-v1 23.8%. Claude-v1 favoured the first position in 75.0% of cases. "Only GPT-4 outputs consistent results in more than 60% of cases." Mitigation: "call a judge twice by swapping the order of two answers and only declare a win when an answer is preferred in both orders", and call inconsistent results a tie. Few-shot examples raised GPT-4's consistency from 65.0% to 77.5%. A "repetitive list" verbosity attack showed "all LLMs may be prone to verbosity bias". — [arXiv PDF](https://arxiv.org/pdf/2306.05685)
- **Wang et al. (2024), "Large Language Models are not Fair Evaluators", ACL 2024 (long), pp. 9440–9450.** With ChatGPT as evaluator, Vicuna-13B beat ChatGPT on 66 of 80 queries purely through order effects. Conflict rates on swapping: GPT-4 46.3% and 5.0%, ChatGPT 82.5% and 52.5% (on two model pairings); "stronger models being less influenced". — [ACL Anthology](https://aclanthology.org/2024.acl-long.511/)
  - Mitigations: (1) Multiple Evidence Calibration: write the explanation/evidence before the score, sampled k = 3 times. (2) Balanced Position Calibration: evaluate both orders and average. (3) Human-in-the-loop, using an entropy score to flag uncertain cases. MEC+BPC improved alignment with humans by 9.8% (GPT-4) and 14.3% (ChatGPT) accuracy. With 20% human annotation, both reached roughly average-human alignment. — [arXiv PDF 2305.17926](https://arxiv.org/pdf/2305.17926)
- **Liusie et al. 2024.** Some setups chose the first option "80% of the time". In their models, "larger systems appear to be more susceptible to bias than smaller systems" (note: the opposite direction from Wang/LCES). Their fix is a debiasing reweighting of comparison probabilities (prior-matching so P(A) = 0.5). They found it gives "larger benefits when the number of comparisons is small". — [EACL PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
- **LCES 2025, share of judgments that flip when essay order is reversed (ASAP / TOEFL11):** Mistral-7B 42.8% / 51.4%, Llama-3.2-3B 28.8% / 39.0%, Llama-3.1-8B 21.6% / 23.8%, GPT-4o-mini 13.8% / 10.5%, GPT-4o 10.4% / 17.0%. Swap correction helped the high-inconsistency models (Mistral-7B, Llama-3.2-3B) most. — [PDF Table 4–5](https://aclanthology.org/2025.emnlp-main.1523.pdf)
- **Qin et al. 2024 (PRP).** Each pair is queried in both orders. Inconsistent outputs become a tie (0.5 points). — [PDF](https://aclanthology.org/2024.findings-naacl.97.pdf)
- **Poudel et al. 2026** argue, citing Zheng et al., that comparative approaches "may also reduce biases found in direct scoring, such as the tendency to favor longer essays". This is stated, not measured. — [ACL Anthology](https://aclanthology.org/2026.aimecon-main.51/)

### Inferences
- When the target and anchor differ a lot in length (2k vs 8k tokens), length bias can push placement up. Choosing anchors that span the length range, or checking residuals against length, is a reasonable check. This is inference only; no source measures it for long essays.
- Expect Qwen 2.5 7B to flip on roughly 20–50% of swapped pairs (by analogy with Llama-3.1-8B and Mistral-7B). That makes swap-both-orders effectively mandatory, so plan on 2 calls per comparison.

### Gaps
- No source measured length bias specifically in pairwise **essay** comparison, or for texts of 2–8k tokens.
- Liusie (larger models more biased) and Wang/LCES (smaller models more biased) point in opposite directions. The bias seems model- and prompt-specific, so it should be measured on ESPA's own anchors.

## Q4. Do small (≤8B) open models do pairwise comparison reliably?

### Takeaway
Somewhat. Small models gain far more from pairwise than from direct scoring, because direct scoring is close to useless for them. But their order inconsistency is high and varies a lot between models. No source found tests Qwen 2.5 7B specifically.

### Cited Findings
- Liusie et al. 2024: comparative assessment "enables LLMs of under 1B to perform well" (FlanT5-770M moderate). The best comparative system, FlanT5-3B, was "competitive with … ChatGPT scoring (an LLM with two orders of magnitude more parameters)". Llama2-chat-7B and 13B were also tested. — [EACL PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
- Qin et al. 2024: PRP with FLAN-T5-XL (3B) and FLAN-T5-XXL (11B) results "are also competitive, showing that PRP generalizes to smaller LLMs due to the significant simplicity of the pairwise ranking comparisons". Only about 0.02% of outputs failed the required format. — [PDF](https://aclanthology.org/2024.findings-naacl.97.pdf)
- LCES 2025: Llama-3.1-8B reached ASAP QWK 0.670 with pairwise vs 0.194 with direct scoring. Llama-3.2-3B was also tested. Mistral-7B was unreliable (51.4% flips on TOEFL11) and LCES lost to direct trait scoring with that model on that dataset. — [PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)
- Note: LCES used **5,000 sampled comparisons per dataset** and Liusie used full N(N−1) matrices. Neither tests the few-calls-per-paper regime ESPA needs. — [LCES PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf); [Liusie PDF](https://aclanthology.org/2024.eacl-long.8.pdf)

### Inferences
- Reliability at 7B depends on the model, so it has to be checked before relying on it. Pairing the anchors among themselves gives direct evidence: compare anchors in both orders and measure (a) the swap-flip rate and (b) the share of pairs where the higher-panel-scored paper wins. This uses no extra data.
- The small-model evidence mostly comes from short texts. 2–8k-token papers put two documents (4–16k tokens) in one prompt, which is harder for a 7B model. No paper quantifies this.

### Gaps
- No study found evaluates Qwen 2.5 7B (or any Qwen ≤8B) as a pairwise essay judge.
- No study found evaluates pairwise judging by ≤8B models on documents longer than about 5k tokens.

## Q5. How many LLM calls per document? Is binary-search placement among ~20 sorted anchors (≈4–5 comparisons) published or justifiable?

### Takeaway
Published LLM methods use either all-pairs (O(N²)), sorting (O(N log N)) or a fixed small anchor set (6 comparisons per essay in Poudel 2026, 12 calls if both orders are asked). No LLM paper publishes binary-search placement among sorted anchors. Its nearest relatives are Heapsort-based PRP (pairwise comparisons inside a sorting algorithm) and adaptive CJ against fixed references (human CJ, about 13 comparisons per work to reach reliability 0.90). Binary search is justifiable as an efficient adaptive placement. However, it is fragile under the 20–50% flip rates expected at 7B, because one early wrong comparison sends the paper into the wrong half and nothing corrects it.

### Cited Findings
- **Qin et al. 2024:** PRP-Allpair needs O(N²) calls. PRP-Sorting uses Heapsort for "guaranteed O(N log N) computation complexity". PRP-Sliding-K needs O(N) per pass. Each pairwise unit is queried in both orders. — [PDF](https://aclanthology.org/2024.findings-naacl.97.pdf)
- **Liusie et al. 2024:** the full matrix is N(N−1) comparisons. In subset selection, "symmetric" selection (both orders, half as many pairs) was within about 1 Spearman point of "no-repeat". Debiasing helps most with few comparisons. Datasets had at most 16 candidates. The authors name sorting and Elo-style dynamic selection as future work. — [EACL PDF](https://aclanthology.org/2024.eacl-long.8.pdf)
- **Poudel et al. 2026:** 6 comparisons per target essay (one anchor per score level), fixed and not adaptive, plus a one-off 1,200-comparison validation run to estimate p_k. — [ACL Anthology](https://aclanthology.org/2026.aimecon-main.51/)
- **Verhavert, Furlong & Bouwer 2022 (human CJ, fixed reference set):** about 13 comparisons per work to estimated SSRi 0.90 in simulation, vs about 20 for semi-random pairing. Study 1 used 76–105 total comparisons for an SSRi 0.70 stopping rule. — [Frontiers](https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2021.785919/full)
- **Verhavert, Bouwer, Donche & De Maeyer (2019), "A meta-analysis on the reliability of comparative judgement", Assessment in Education 26(5), 541–562 (49 human CJ assessments):** reliability 0.70 needs about 10–14 comparisons per performance and 0.90 needs about 26–37. — [VU research portal](https://research.vu.nl/en/publications/a-meta-analysis-on-the-reliability-of-comparative-judgement/); metadata checked through Crossref DOI 10.1080/0969594X.2019.1602027
- **LCES 2025:** accuracy rose with the total number of comparisons M (50 → 10,000) for RankNet, BT and Elo alike. RankNet was strongest at small M. — [PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)

### Inferences
- **Call budget for ESPA (inference):** binary search over 20 anchors takes ⌈log₂ 21⌉ ≈ 4–5 comparisons. With both orders asked, that is 8–10 calls, and each call carries two papers (roughly double the prompt length of today's direct call). At 1–4 min per call, expect about 10–40+ min per paper. Poudel-style "compare with ~6 spread-out anchors in both orders" costs 12 calls but is fixed, can run in parallel, and does not depend on early answers being right.
- **A more robust middle ground (inference, by analogy with Verhavert 2022):** start at the middle anchor, then choose each next anchor nearest the current estimate, and update a fixed-anchor Bradley–Terry or Bayesian posterior (Poudel's threshold likelihood with a shared reliability p) instead of hard-halving. A noisy answer then shifts the estimate rather than discarding half the scale. The cost is the same 4–6 comparisons, or 8–12 calls with swapping. Stop early when the posterior interval is narrower than about ±5 points, or when the two orders disagree (treat as a tie, meaning "close to this anchor").
- Human CJ literature suggests about 10+ comparisons per item for reliable placement among peers. A budget of 4–6 comparisons will therefore likely give a coarse placement, not ±5-point precision. Pass/fail-band agreement is more realistic than ±5 points at this budget. This is inference; human-judge figures do not transfer directly to LLMs.

### Gaps
- No LLM paper found publishes or evaluates binary-search insertion against sorted human-scored anchors, or reports per-document call counts below 6.
- No source gives the number of comparisons needed for ±5-point accuracy on a 0–100 scale.
- Bramley's (2015) critique that adaptivity inflates ACJ reliability estimates was seen only second-hand (a reference in a [Springer article](https://link.springer.com/10.1007/s10798-021-09654-w)). It was not checked against the original and is not cited as a finding.
