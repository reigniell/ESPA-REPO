# Score compression in small open LLM graders, fixes that need no fine-tuning, and band classification vs numeric scoring

Scope note: every citation below was checked against the official ACL Anthology page or arXiv page, or against the paper's full text where it is stated. Preprints are labelled **[preprint, not peer-reviewed]**. As instructed, the "already known" items (Mathew et al. 2026, C&E:AI; G-Eval, Liu et al., EMNLP 2023) were not re-verified.

## What do studies report about score distributions of small open-model graders (central tendency, preferred numbers, compression)?

### Takeaway
When small open models score directly, their scores pile up on a few values ("heaping") and are skewed, not spread over the scale. On 0–100 scales they favour multiples of 5 and 10 and mostly use the upper range. The verified evidence names Qwen‑2.5‑7B and Llama‑3.1‑8B. The proposed causes are token-frequency biases from pre-training and post-training, plus probabilities that pile onto the most likely answer.

### Cited Findings
- Licht, Sarkar, Wu, Goel, Stoehr, Ash & Hoyle, "Measuring Scalar Constructs in Social Science with LLMs" (EMNLP 2025 main, pp. 32144–32171). Abstract: prompting an LLM to output scores directly "suffers from bunching around arbitrary numbers." — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)
- Same paper: on ordinal scales (e.g., 1–9), "Models tend to produce 'heaped' distributions … wherein probability mass is concentrated only on a few numeric tokens." The authors attribute this to "systematic biases favoring certain tokens induced during pre- or post-training." — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)
- Same paper, on small models specifically: "The responses of Qwen 2.5 models … tend to be right-skewed, especially for the smaller 7B variant." Llama‑3.3‑70B output 1 or 8 for most items on one dataset. Models tested include qwen‑2.5‑7B/32B/72B, llama‑3.1‑8B and llama‑3.3‑70B. Agreement between models, even within one family, was "at best moderate." — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)
- Same paper, footnote: "Heaping is especially likely when using fine-grained scales, such as 0–100, because models often choose scores divisible by 10 or 5." Round numbers dominate pretraining text: in Dolma, "25 percent" appears about 5M times versus about 1M for "24 percent" or "26 percent". Token confidences are "poorly calibrated and heavily concentrated on the modal response." — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)
- Stureborg, Alikaniotis & Suhara, "Large Language Models are Inconsistent and Biased Evaluators" (arXiv 2405.01724, 2024) **[preprint, not peer-reviewed]**. These results are for GPT‑3.5/GPT‑4, not small models. On a 1–100 scale, "Frequencies of some scores, such as 90 and 95, are far higher than 'odd' scores such as 92 or 19." Peaks fall at 60/70/80/90 and 75/85/95. "The full range is also not utilized, with predicted scores largely occurring between 70 and 100." The 1–10 range was also underused. The authors also report low agreement between repeated samples and sensitivity to trivial prompt changes. — [arXiv](https://arxiv.org/abs/2405.01724v1)
- Lee, Cai, Meng, Wang & Wu, "Unleashing Large Language Models' Proficiency in Zero-shot Essay Scoring" (Findings of EMNLP 2024, pp. 181–198; arXiv 2404.04941). **Venue verified: Findings of EMNLP 2024**, although the arXiv page lists no venue. In its scaling ablation: "The LLM displays a bias toward predicting within a specific and concentrated interval, as shown in fixed scaling" (Llama2‑7b‑chat). — [ACL Anthology](https://aclanthology.org/2024.findings-emnlp.10/); [arXiv HTML](https://arxiv.org/html/2404.04941v2)
- Mansour, Albatarni, Eltanbouly & Elsayed, "Can Large Language Models Automatically Score Proficiency of Written Essays?" (LREC‑COLING 2024, pp. 2777–2786; arXiv 2403.06149). **Verified.** Models were Llama‑2‑13b‑chat and gpt‑3.5‑turbo‑0301. Across prompts, Llama's scores for the same task were unstable: prompt-pair consistency averaged about 0.43/0.20/0.17 on ASAP tasks 1/5/7, versus about 0.62/0.58/0.64 for ChatGPT. The paper does not analyse score distributions. — [ACL Anthology](https://aclanthology.org/2024.lrec-main.247); [arXiv HTML](https://arxiv.org/html/2403.06149v1)
- Shibata & Miyamura, "LCES: Zero-shot Automated Essay Scoring via Pairwise Comparisons Using Large Language Models" (EMNLP 2025 main, pp. 29988–30001). Direct absolute scores "often diverge from human evaluations owing to model biases and inconsistent scoring." — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)

### Inferences
- The project's pattern matches the literature. Raw Qwen 2.5 7B scores bunch on 78 and 72, which is heaping on round-ish values, and sit about 15 points below the panel, which is compression plus a level offset. Both are known, documented behaviours of direct 0–100 scoring, not a bug in the pipeline.
- The panel's 85–98 range is narrow and high. That gives a model that heaps on a few values even less room to separate papers.

### Gaps
- I found no verified paper that reports score histograms for Qwen 2.5 7B, Llama 3 8B or Mistral 7B grading *essays* on a 0–100 scale. The small-model distribution evidence comes from social-science text scoring (Licht et al.) and from the Llama‑2‑7B ablation in Lee et al.
- Mathew et al. 2026 (C&E:AI, already known) remains the essay-specific source on compression.

## Which no-fine-tuning remedies have peer-reviewed evidence of improving agreement (QWK, correlation, MAE), and by how much?

### Takeaway
The strongest verified remedies, with numbers on 7–8B models, are four:
- **Trait decomposition with per-trait criteria plus min-max rescaling (MTS):** QWK rose by up to +0.44.
- **Pairwise comparison aggregated into scores (LCES):** Llama‑3.1‑8B went from QWK 0.194 to 0.670 on ASAP.
- **Probability-weighted scoring over score tokens:** Licht et al. found it the best prompted method.
- **Checklist decomposition (CheckEval):** agreement across evaluator models improved by 0.45.

Rationale-before-score helps somewhat. Scale choice matters, but no single scale wins everywhere.

### Cited Findings
**Rescaling / calibration of compressed outputs**
- MTS ablation (Lee et al., Findings EMNLP 2024): fixed scaling "mostly fails." Llama2‑7b‑chat averaged ASAP QWK 0.254 with fixed scaling, 0.477 with min-max scaling, and 0.484 with min-max plus outlier clipping (Q1/Q3 ± 1.5×IQR). "Min-max scaling effectively addresses the scoring bias by spreading its predictions across the target score range." The authors caution that clipping "may not make min-max scaling completely resistant to outliers." — [arXiv HTML](https://arxiv.org/html/2404.04941v2)

**Trait decomposition plus generated scoring criteria (MTS)**
- Average QWK, Vanilla → MTS (Lee et al., Findings EMNLP 2024):

  | Model | ASAP | TOEFL11 |
  |---|---|---|
  | Llama2‑7b‑chat | 0.181 → 0.483 | 0.025 → 0.462 |
  | Mistral‑7B‑Instruct‑v0.2 | 0.483 → 0.550 | 0.375 → 0.587 |
  | Llama2‑13b‑chat | 0.205 → 0.560 | 0.238 → 0.567 |
  | ChatGPT | 0.407 → 0.430 | 0.275 → 0.526 |

  The maximum gains were +0.355 on ASAP and +0.437 on TOEFL11. — [ACL Anthology](https://aclanthology.org/2024.findings-emnlp.10/); [arXiv HTML](https://arxiv.org/html/2404.04941v2)

**Pairwise comparison instead of absolute scores (LCES, EMNLP 2025)**
- Average QWK, Vanilla / MTS / LCES:

  | Model | ASAP | TOEFL11 |
  |---|---|---|
  | Llama‑3.1‑8B | 0.194 / 0.391 / 0.670 | 0.021 / 0.356 / 0.633 |
  | Mistral‑7B | 0.429 / 0.511 / 0.617 | 0.133 / 0.594 / 0.536 |
  | Llama‑3.2‑3B | 0.315 / 0.346 / 0.635 | 0.170 / 0.373 / 0.608 |

  MTS beat LCES only for Mistral‑7B on TOEFL11. LCES with Llama‑3.1‑8B (0.670) is close to supervised cross-prompt systems such as PAES (0.678). Position bias is large in small models: the share of verdicts that flip when the essay order is swapped was 42.8%/51.4% (ASAP/TOEFL11) for Mistral‑7B and 21.6%/23.8% for Llama‑3.1‑8B. Debiasing by querying both orders helps the high-inconsistency models most. The default setting used 5,000 sampled comparisons. — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)

**Probability-weighted scores (expected value over score tokens)**
- Licht et al. (EMNLP 2025): pairwise comparisons beat direct scoring, but "taking the weighted mean over the token probability of scores further improves the measurements over the two previous approaches." For in-context learning, direct scoring "can be just as (or more) effective than pairwise comparison … but only after computing a probability-weighted average over the ordinal tokens." Caveat: token confidences pile onto the modal answer, which can distort the weighted mean. — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)

**Rationale / explanation**
- Chiang & Lee, "A Closer Look into Using Large Language Models for Automatic Evaluation" (Findings of EMNLP 2023, pp. 8928–8942): "forcing the LLM to output only a numeric rating is suboptimal." Asking the LLM to explain its rating "consistently improves" correlation with humans (shown for ChatGPT). Auto-CoT as used in G-Eval "does not always" help. — [ACL Anthology](https://aclanthology.org/2023.findings-emnlp.599/)
- Stahl, Biermann, Nehring & Wachsmuth, "Exploring LLM Prompting Strategies for Joint Essay Scoring and Feedback Generation" (BEA 2024, pp. 283–298). The scoring model was Mistral‑7B‑Instruct‑v0.2; Llama‑2‑7b/13b‑chat scored worse in pilots and were dropped. Zero-shot mean QWK on ASAP:
  - Explanation→Scoring and Feedback_dCoT→Scoring: .533
  - Scoring only: .529
  - Scoring→Feedback: .517

  So the gain from a rationale first is small, about +0.004 over scoring only. One-shot Scoring→Feedback reached .540, slightly above few-shot at .538. Baselines were AES‑Prompt .639 and fine-tuned R2BERT .794. Note: the main text says ".553" but Table 6 says ".533". — [ACL Anthology](https://aclanthology.org/2024.bea-1.23); [arXiv HTML](https://arxiv.org/html/2404.15845v1)

**Checklists**
- Lee et al., "CheckEval: A reliable LLM-as-a-Judge framework for evaluating text generation using checklists" (EMNLP 2025 main). The paper blames low agreement on "subjective evaluation criteria combined with Likert scale scoring." It breaks each criterion into binary yes/no questions. Across 12 evaluator models, it "improves the average agreement across evaluator models by 0.45 and reduces the score variance," and keeps a strong correlation with humans. Page numbers differ between Anthology listings (15771–15798 vs 15782–15809), so check the PDF before citing pages. — [ACL Anthology](https://aclanthology.org/2025.emnlp-main.796); [arXiv](https://arxiv.org/abs/2403.18771)
- Cook, Rocktäschel, Foerster, Aumiller & Wang, "TICKing All the Boxes: Generated Checklists Improve LLM Evaluation and Generation" (arXiv 2410.03608, 2024) **[preprint, not peer-reviewed; no venue listed on arXiv]**. Exact agreement between LLM judgments and human preferences rose from 46.4% to 52.2% compared with direct scoring. — [arXiv](https://arxiv.org/abs/2410.03608)

**Scale design**
- Li et al., "Grading Scale Impact on LLM-as-a-Judge: Human-LLM Alignment Is Highest on 0-5 Grading Scale" (arXiv 2601.03444, Jan 2026) **[preprint, not peer-reviewed]**. Models included Mistral‑7B‑Instruct‑v0.3, Qwen3‑32B, Llama‑3.3‑70B, GPT‑4o and others. Pooled human–LLM agreement:

  | Scale | ICC | nMAE |
  |---|---|---|
  | 0–5 | 0.853 | 0.111 |
  | 0–10 | 0.805 | 0.122 |
  | 0–100 | 0.840 | 0.115 |

  Scale choice "substantially shifts" agreement, and LLM judgments are not fully consistent across scales. — [arXiv HTML](https://arxiv.org/html/2601.03444v1)
- Stureborg et al. (2024) **[preprint]**: for GPT‑4 on SummEval, 1–10 beat 1–5 stars (Kendall τ 0.428 vs 0.339). They recommend non-CoT, temperature 0, and one attribute per generation to avoid anchoring; if CoT is used, sample several times at higher temperature. — [arXiv](https://arxiv.org/abs/2405.01724v1)
- Licht et al.: fine-grained scales such as 0–100 invite heaping on multiples of 5 and 10 (see above). — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)

### Inferences
- For this project, the best-evidenced cheap levers are:
  - **Post-hoc rescaling**, min-max or the leave-one-out linear calibration already built as V3. The MTS ablation shows rescaling roughly doubles QWK for a 7B model whose outputs are compressed.
  - **Probability-weighted scoring on a coarse scale.** This is already V2; Licht et al. support it, and it fits with scoring on 0–5 or 1–10 and then mapping, rather than asking for 0–100 directly.
  - **Trait or checklist decomposition**, averaging trait scores before rescaling.
- Pairwise comparison (LCES) has the largest reported gain for 8B models, but it needs many comparisons (5,000 in the paper) and is debiased by querying both orders. On CPU with 2–8k-token papers, every comparison puts two papers in the context, so it is likely very slow. That is an inference about cost; the paper reports no CPU timings.
- Rationale-first gives only a small gain for Mistral‑7B on essays (+0.004 QWK) and should not be relied on alone.
- With only 16–26 rated papers, a fitted calibration (min-max or linear) can overfit. The Lee et al. min-max needs a batch of essays to get min and max, so it is transductive. LCES also reports an inductive variant: ASAP 0.629 vs 0.630 transductive with GPT‑4o‑mini.

### Gaps
- I found no verified paper that tests *multi-sample averaging* (self-consistency) for small-model essay scoring with numbers. Stureborg et al. only recommend multiple samples when using CoT.
- I found no verified peer-reviewed paper that isolates the effect of score-anchor descriptions per score level for a 7–8B grader. MTS's generated per-trait criteria are the closest evidence.
- Peer-reviewed status: the scale-design papers (Li et al. 2026, Stureborg et al. 2024) and TICK were preprints as of these checks.

## Is band classification (e.g., 3 verdict bands) reported as more reliable than numeric scoring for small LLMs?

### Takeaway
I found no verified peer-reviewed study that directly compares classifying essays into a few verdict bands against fine-grained 0–100 scoring with ≤8B models. The indirect evidence points one way: coarse or decomposed judgments are more stable than fine numeric scores. CheckEval's binary questions beat Likert scoring on agreement across evaluators, 0–5 beat 0–100 and 0–10 in a 2026 preprint, and 0–100 invites heaping. The same evidence also warns that the coarsest option is not always best.

### Cited Findings
- CheckEval (EMNLP 2025): binary decomposed questions instead of Likert scores improved agreement across evaluator models by 0.45 and reduced variance across 12 judges. — [ACL Anthology](https://aclanthology.org/2025.emnlp-main.796)
- Grading-scale preprint (arXiv 2601.03444) **[preprint]**: the middle-sized 0–5 scale had the best human–LLM ICC (0.853), above 0–100 (0.840) and 0–10 (0.805). Agreement does not rise steadily as the scale gets coarser. — [arXiv HTML](https://arxiv.org/html/2601.03444v1)
- Licht et al. (EMNLP 2025): heaping is "especially likely" on fine-grained scales such as 0–100. — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1635.pdf)
- The search also surfaced arXiv preprints that were **not verified** and are not relied on here: "When LLM Judges Inflate Scores" (arXiv 2602.17170; graded-label kappa below binary) and CQA‑Eval (arXiv 2510.10415; mixed effects of granularity by dimension). — [arXiv 2602.17170](https://arxiv.org/pdf/2602.17170); [arXiv 2510.10415](https://arxiv.org/pdf/2510.10415)

### Inferences
- In this project the pass threshold (75) sits *below* the panel's whole passing range (85–98). A 3-band classifier (e.g., fail / pass / strong pass) would probably meet the "same pass/fail band" target more easily than a 0–100 score. It would not meet the "within ~5 points" target unless each band maps to a point value and is calibrated. That point is an inference, not a published result.
- A hybrid has the best indirect support: score on a coarse ordinal scale (0–5), take the probability-weighted expected value, then map linearly to 0–100 using the rated papers. This combines the coarse-scale, probability-weighting and rescaling evidence.

### Gaps
- No direct evidence, peer-reviewed or verified, that compares band classification with numeric scoring for ≤8B models on essays, for agreement or for stability across reruns. Searches with several phrasings returned only practitioner blogs and unverified preprints.

## What results do ≤8B open models achieve on AES benchmarks (ASAP, TOEFL11) zero/few-shot?

### Takeaway
Plain zero-shot scoring with 7–8B models is weak. ASAP QWK runs from about 0.18 to 0.48, and Llama‑3.1‑8B scores near zero on TOEFL11. Structured prompting raises this to about 0.48–0.59 (MTS), and pairwise LCES reaches about 0.62–0.67. Fine-tuned systems are still higher, about 0.74–0.79.

### Cited Findings
- **Lee et al., Findings EMNLP 2024 (MTS)**, average QWK Vanilla → MTS: Llama2‑7b‑chat ASAP 0.181 → 0.483, TOEFL11 0.025 → 0.462; Mistral‑7B‑Instruct‑v0.2 ASAP 0.483 → 0.550, TOEFL11 0.375 → 0.587. — [arXiv HTML](https://arxiv.org/html/2404.04941v2)
- **Shibata & Miyamura, EMNLP 2025 (LCES)**, average QWK Vanilla / MTS / LCES: Llama‑3.1‑8B‑Instruct ASAP 0.194 / 0.391 / 0.670, TOEFL11 0.021 / 0.356 / 0.633; Mistral‑7B‑instruct‑v0.2 ASAP 0.429 / 0.511 / 0.617, TOEFL11 0.133 / 0.594 / 0.536. GPT‑4o's Vanilla ASAP result was 0.509, so small models trail mostly in direct scoring. Supervised reference points: fine-tuned BERT‑base 0.740 and PAES 0.678. — [ACL Anthology PDF](https://aclanthology.org/2025.emnlp-main.1523.pdf)
- **Stahl et al., BEA 2024**, Mistral‑7B‑Instruct‑v0.2 on ASAP: best zero-shot mean QWK .533, one-shot .540, few-shot .538. Fine-tuned R2BERT: .794. — [ACL Anthology](https://aclanthology.org/2024.bea-1.23); [arXiv HTML](https://arxiv.org/html/2404.15845v1)
- **Mansour et al., LREC‑COLING 2024**, Llama‑2‑**13B**‑chat, so above the ≤8B cut and included for context: holistic average QWK across all 8 ASAP prompts was 0.297 (ChatGPT 0.313). Peak was 0.562 on Task 2. The authors conclude LLMs struggle to tell good essays from bad ones. — [arXiv HTML](https://arxiv.org/html/2403.06149v1); [ACL Anthology](https://aclanthology.org/2024.lrec-main.247)

### Inferences
- Even the best zero-shot method with an 8B model (QWK of about 0.67) is moderate agreement, not near-human. A ±5-point target on a narrow 85–98 panel range is demanding. Pass/fail agreement is the more realistic headline metric.
- ASAP and TOEFL11 are short essays, mostly under about 600 words; 2–8k-token concept papers are longer and more technical. How well these results transfer is untested.

### Gaps
- I found no verified ASAP or TOEFL11 zero-shot result for **Qwen 2.5 7B** specifically. Licht et al. use Qwen‑2.5‑7B, but on social-science constructs, not AES.
- I found no verified AES study on long (2k+ token) academic documents with ≤8B models.
- The Mansour et al. Llama result is 13B, not ≤8B.
