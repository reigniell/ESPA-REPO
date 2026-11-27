/** One request to the language model: a prompt and the JSON schema its answer must follow. */
export type LlmRequest = {
  prompt: string;
  schema: object;
  /** If given, the answer's per-token probabilities are requested and passed here (SPEC version V2). */
  onLogprobs?: (tokens: TokenLogprob[]) => void;
  /** Aborting it stops the request (and Ollama stops generating); the call rejects with an AbortError. */
  signal?: AbortSignal;
};

/** One generated token with its log probability and the most likely alternatives, as Ollama reports them. */
export type TokenLogprob = { token: string; logprob: number; top_logprobs?: { token: string; logprob: number }[] };

/** Sends a request to the language model and returns its raw text answer. Tests pass a fake. */
export type LlmClient = (request: LlmRequest) => Promise<string>;

/** Long enough for slow CPU-only machines (the spike measured up to ~2.5 minutes per paper). */
export const LLM_TIMEOUT_MS = 10 * 60 * 1000;
/**
 * Ollama's default of 4,096 tokens silently cut off 6 of the 15 sample papers. The longest rated paper's prompt
 * is ~7,400 tokens, plus the answer and, when used, rated example papers (measured 2026-10-20). Chat uses the
 * same value so Ollama doesn't reload the model when switching.
 */
export const CONTEXT_TOKENS = 12288;

/**
 * Calls Ollama's chat endpoint with streaming on, calling `onToken` with each piece of the reply, and resolves with
 * the whole reply. Always streamed: Node's fetch gives up when response headers take over 5 minutes (undici's
 * headersTimeout, which the AbortSignal doesn't extend), and an unstreamed answer on a CPU can take longer.
 */
async function streamChat(baseUrl: string, body: object, onToken: (token: string) => void = () => {}, onLogprobs?: (tokens: TokenLogprob[]) => void, contextTokens = CONTEXT_TOKENS, signal?: AbortSignal): Promise<string> {
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // 20 alternatives (Ollama's maximum) so all ten digits are among them.
    // think: false turns off Qwen 3.5's hidden reasoning, which would multiply CPU time; models without it ignore the flag.
    body: JSON.stringify({ ...body, stream: true, think: false, ...(onLogprobs && { logprobs: true, top_logprobs: 20 }) }),
    signal: signal ? AbortSignal.any([AbortSignal.timeout(LLM_TIMEOUT_MS), signal]) : AbortSignal.timeout(LLM_TIMEOUT_MS),
  });
  if (!res.ok || !res.body) throw new Error(`Ollama returned ${res.status}: ${await res.text()}`);

  // Ollama streams one JSON object per line: { message: { content }, done }; the last one carries the token counts.
  let reply = '';
  let buffered = '';
  const logprobs: TokenLogprob[] = [];
  for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
    buffered += chunk;
    const lines = buffered.split('\n');
    buffered = lines.pop()!;
    for (const line of lines.filter(Boolean)) {
      const data = JSON.parse(line) as { message?: { content?: string }; done?: boolean; prompt_eval_count?: number; eval_count?: number; logprobs?: TokenLogprob[] };
      if (data.logprobs) logprobs.push(...data.logprobs);
      const token = data.message?.content ?? '';
      reply += token;
      if (token) onToken(token);
      // Ollama silently drops the start of a prompt (the instructions) that doesn't fit; make it visible.
      const used = (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0);
      if (data.done && used >= contextTokens * 0.95) console.warn(`Model context nearly full (${used} of ${contextTokens} tokens); the prompt may have been cut off.`);
    }
  }
  onLogprobs?.(logprobs);
  return reply;
}

/** Creates an `LlmClient` that calls a local Ollama server. A larger `contextTokens` fits two papers in one prompt (the comparison pilot). */
export function createOllamaClient(baseUrl: string, model: string, contextTokens = CONTEXT_TOKENS): LlmClient {
  return ({ prompt, schema, onLogprobs, signal }) =>
    streamChat(baseUrl, { model, format: schema, options: { temperature: 0, num_ctx: contextTokens }, messages: [{ role: 'user', content: prompt }] }, undefined, onLogprobs, contextTokens, signal);
}

/** One message in a conversation sent to the model. */
export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

/**
 * Sends a conversation to the language model, calling `onToken` with each piece of the reply as it is generated.
 * Resolves with the whole reply. Tests pass a fake.
 */
export type ChatClient = (messages: ChatMessage[], onToken: (token: string) => void) => Promise<string>;

/** Some variety helps brainstorming; chat replies, unlike scores, don't need to be reproducible. */
export const CHAT_TEMPERATURE = 0.3;

/** Creates a `ChatClient` that streams replies from a local Ollama server. */
export function createOllamaChat(baseUrl: string, model: string): ChatClient {
  return (messages, onToken) => streamChat(baseUrl, { model, options: { temperature: CHAT_TEMPERATURE, num_ctx: CONTEXT_TOKENS }, messages }, onToken);
}

/** Whether evaluations and the chat can work right now. */
export type AiStatus = 'ready' | 'model-missing' | 'unreachable';

/** Creates a quick check (2 s at most) that Ollama is running and has `model` pulled. Used by /api/health. */
export function createOllamaStatus(baseUrl: string, model: string): () => Promise<AiStatus> {
  return async () => {
    try {
      const res = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
      const { models = [] } = (await res.json()) as { models?: { name: string }[] };
      return models.some((m) => m.name === model) ? 'ready' : 'model-missing';
    } catch {
      return 'unreachable';
    }
  };
}
