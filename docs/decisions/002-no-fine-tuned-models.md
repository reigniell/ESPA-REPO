# 002. No fine-tuned models; one local LLM

Date: 2026-10-19 · Status: accepted

## Context

The manuscript describes three fine-tuned models (a CCS Contextual Model, a Statistical Scorer and a CPU Expert Model) served by a Python Flask service and fused with the LLM's score using fixed weights. The review of the old system found that the data those models were trained on was generated (template text with random scores), not real panel evaluations (`thesis/review/DATASET_RED_FLAGS.md`). A model trained on generated scores learns the generator, not the panel. There are no real rated concept papers yet.

## Decision

ESPA uses **one model, Qwen 2.5 7B through Ollama**, with a carefully written prompt and strict checks on its answer. No fine-tuned models, no Flask service, no score fusion.

## Consequences

- The system is much simpler to run and explain: one language (TypeScript), one AI runtime, no Python.
- Nothing is trained on fake data, so nothing ESPA reports rests on it.
- ESPA can't claim the manuscript's "ensemble" design or its reported accuracy. The manuscript's architecture sections need rewriting.
- When real rated concept papers exist, the options are, in order of cost: few-shot examples in the prompt, calibrating the score against panel ratings, then fine-tuning if enough data is collected (hundreds of rated papers, not 15).

**Update 2026-10-22:** the model is now Qwen 3.5 9B (`qwen3.5:9b`), the most capable model that fits the client's 16 GB laptop; Qwen 2.5 7B scored every full paper 72 or 78 and failed the comparison pilot (SPEC "Model change"). Everything else in this decision is unchanged.

**Update 2026-10-30:** the developer chose to test fine-tuning anyway (SPEC "Fine-tuned Qwen comparison"): supervised QLoRA of Qwen 3.5 9B on the 23 rated papers, 5-fold, pre-registered against the calibration. It could not be trained on the free Colab T4: Unsloth runs Qwen 3.5 in float32 on a T4, and both 9B and 4B (4-bit) ran out of GPU memory on the first step at the papers' length (about 9,700 tokens), after every memory-saving patch tried (SPEC "Result"). The decision stands: one local model, no fine-tuning, with the trained calibration after it.
