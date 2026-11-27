# chat

The persona chat: students brainstorm a topic or title with three personas that mirror the thesis roles in the Undergraduate Thesis course.

## The personas are prompts, not models

Every reply comes from the same model (`qwen3.5:9b` through Ollama). A persona is only the instructions placed before the conversation; nothing is trained per persona.

| Persona (id) | Course role | Focus |
|---|---|---|
| Research Adviser (`adviser`) | Thesis adviser | Direction, researchability, gap, novelty, title framing, objectives |
| ML/Systems Expert, Systems Architect (BSIT), Enterprise Systems Expert (MIT) (`systems_expert`) | Technical critic | Feasibility, data, evaluation; architecture and stack for BSIT, frameworks for MIT |
| Academic Editor (`editor`) | English and format critic | Wording, LSPU format, SMART objectives, RRL synthesis |

Each persona has a variant per program, taken from the student's account. The labels and blurbs the student sees are in `types.ts` (`PERSONAS`, shared with the frontend); the prompts are only on the server, worded in `prompts/chat.md` and `prompts/focus.md` and assembled by `prompt.ts`, and the browser sends only the persona id.

## How a reply is built (`prompt.ts`)

1. **System prompt:** the persona's role and focus for the program, then the rules every persona follows: use only the student's text and the context, never invent citations, datasets or results, don't write the proposal for the student, stay in role, keep replies under ~150 words.
2. **Context**, gathered fresh for each message (`service.ts`): the linked proposal's current sections (cut at 12,000 characters) and its latest ESPA evaluation; titles similar to the topic (≥ 40%, from `similarity`); up to 3 related past studies, with their abstracts cut at 600 characters. Without a proposal, the topic is the student's first message.
3. **History:** the last 10 messages, up to 8,000 characters, always keeping the newest. This is what makes follow-up questions work.

Temperature is 0.3 (some variety helps brainstorming); the context window is the same 12,288 tokens as evaluation.

## Behaviour

- Chats are **private to the student**: faculty and admins get 403; another student gets 404.
- A chat is either a free brainstorm (titled from its first message) or **the** chat of one of the student's proposals: asking for a proposal's chat again returns the same one.
- The student's message is saved before the model is called, so it survives a failure. The reply streams to the browser as plain text and is saved when complete, even if the student left the page. If the model can't be reached before the first word: 503. If the stream breaks midway, the partial reply is saved with "[The reply was cut off.]".
- Each reply records the persona that wrote it, so switching personas mid-conversation stays readable.

## Known limits (from a real run, 2026-10-19, CPU)

- **Speed:** first word after 8–25 s, full reply 26–53 s.
- **It can still invent things:** in testing, the ML/Systems Expert named a dataset ("Phytodata") that doesn't appear to exist, despite the rule against it. The chat screen tells students to check any study, dataset, tool or statistic the AI names.
- **Markdown:** the model uses bold and headings despite being asked for plain text; the frontend drops those markers from prose. Code is asked for in ``` fenced blocks, which the frontend shows as code (no syntax colouring), along with `inline code`; code is never touched by the marker stripping.
- Replies sometimes run past 150 words when the student asks a broad question.

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `createChat(db, student, proposalId)` | Start a free brainstorm, or open (create once) a proposal's chat |
| `listChats(db, student)` | The student's chats, most recently active first |
| `getChat(db, student, id)` | One chat with its messages |
| `deleteChat(db, student, id)` | Delete a chat and its messages |
| `sendMessage(db, chatClient, student, id, persona, content, onToken)` | Save the message, stream and save the reply |
| `isPersona(value)` | Whether a value is one of the three persona ids |

## Routes

| Route | Who | Does |
|---|---|---|
| `GET /api/chats` | Student | List own chats |
| `POST /api/chats` | Student | `{ proposalId? }`: 201 new chat, or 200 with the proposal's existing chat |
| `GET /api/chats/:id` | Owner | The chat with its messages |
| `DELETE /api/chats/:id` | Owner | Delete |
| `POST /api/chats/:id/messages` | Owner | `{ persona, content }`: streams the reply as `text/plain`, then saves it |

## Depends on

`proposals` (`getProposal`, `listEvaluations`), `similarity` (`findSimilarTitles`, `findKnowledgeBaseCandidates`), `shared/ollama.ts` (`ChatClient`, `createOllamaChat`), `auth` (middleware, types), `db.ts`, `shared/http.ts`.

Owns the `chats` and `chat_messages` tables.
