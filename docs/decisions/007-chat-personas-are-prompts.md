# 007. Chat personas are prompts, not separate models

Date: 2026-10-19 · Status: accepted

## Context

The client wants students to brainstorm their title with three personas that mirror the real roles in the Undergraduate Thesis course: the Research Adviser, the technical critic (ML/Systems Expert) and the Academic Editor. Asking the AI should feel like asking the thesis advisers. The old system had these personas, but built their prompts in the browser and sent only the first 150 characters of each section with no conversation history.

## Decision

The three personas are **one model (Qwen 2.5 7B) with three sets of instructions**, adjusted for the student's program. The instructions live only on the server (`backend/modules/chat/prompt.ts`); the browser sends just the persona's id. Every message also carries the linked paper (if any), its latest evaluation, similar titles, related past research and the last 10 messages.

## Consequences

- No training data is needed (there is none for adviser conversations), and only one 4.7 GB model has to fit in memory. Switching personas mid-conversation is instant.
- A persona changes what the model pays attention to and how it answers, **not what it knows**. The "expert" doesn't know more than the "editor". This should be said plainly to the panel and experts.
- Students can't rewrite a persona's instructions from the browser.
- The model can still break its rules (in testing it named a dataset that doesn't appear to exist), so the chat screen tells students to verify anything it names.
- If real adviser feedback is ever collected, it could become few-shot examples in each persona's instructions.

**Update 2026-10-22:** the model is now Qwen 3.5 9B (`qwen3.5:9b`), the most capable model that fits the client's 16 GB laptop; Qwen 2.5 7B scored every full paper 72 or 78 and failed the comparison pilot (SPEC "Model change"). Everything else in this decision is unchanged.
