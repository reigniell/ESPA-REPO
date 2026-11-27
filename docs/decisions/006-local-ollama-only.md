# 006. Local Ollama only, CPU as the baseline

Date: 2026-10-19 · Status: accepted

## Context

Concept papers are student work and personal data under the Data Privacy Act of 2012. The manuscript specifies a locally hosted model (Qwen 2.5 7B through Ollama). The old system's chatbot called a cloud API (Gemini). ESPA will run on one laptop for the defense and expert consultation, not on a GPU server. The development PC has an AMD RX 6600, which ROCm (AMD's GPU computing platform, used by Ollama) does not support; it can be forced to work with an `HSA_OVERRIDE_GFX_VERSION` setting, but that is an unsupported workaround.

## Decision

All AI runs **through Ollama on the same computer**; ESPA never calls a cloud AI service. The system is designed and tested for the **CPU**. Ollama uses a supported GPU automatically when one is present, so no code handles GPUs. The unsupported AMD override is not used.

## Consequences

- No student text leaves the computer, and ESPA works without internet.
- On a CPU an evaluation takes about 1–3 minutes and a chat reply 20–60 seconds. ESPA is built around this: a 10-minute timeout, results saved even if the student closes the page, chat replies that stream word by word, and messages telling students to expect the wait.
- The manuscript's speed figures (2–4 s chat replies and 8–12 s evaluations at line 1059; at most 15 s with 5 concurrent users at line 1979) assume a GPU server and won't be met on the laptop.
- A computer with a supported NVIDIA or AMD GPU makes ESPA much faster with no changes. On unsupported AMD cards the override can be tried at your own risk; it isn't needed for ESPA to work.
- Any model Ollama can run can be swapped in with `OLLAMA_MODEL`; the scores would then need re-checking.

**Update 2026-10-22:** the model is now Qwen 3.5 9B (`qwen3.5:9b`), the most capable model that fits the client's 16 GB laptop; Qwen 2.5 7B scored every full paper 72 or 78 and failed the comparison pilot (SPEC "Model change"). Everything else in this decision is unchanged.
