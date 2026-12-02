import { LlmError } from "./errors.js";
import type { LlmProvider, LlmRequest } from "./provider.js";
import { currentUserKey } from "./requestKey.js";

export const LLM_TIMEOUT_MS = 60_000;
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export type KeyCheckResult = "valid" | "invalid" | "unavailable";

export interface GeminiProviderConfig {
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetch?: typeof fetch; // injectable, so tests never hit the real API
}

// Interactions API: the answer is in the "model_output" steps; "thought" steps are skipped.
interface InteractionResponse {
  status?: string;
  steps?: {
    type?: string;
    content?: { type?: string; text?: string }[];
  }[];
  errors?: { code?: string; message?: string }[];
}

// "incomplete" means the output was cut short (e.g. max tokens).
const TRUNCATED_STATUS = "incomplete";
// Generation-blocked codes: retrying returns the same block.
const BLOCKED_CODES = new Set([
  "safety",
  "recitation",
  "language",
  "prohibited_content",
  "spii",
  "blocklist",
  "content_blocked",
]);

// The provider makes exactly ONE call. Retries are handled by LlmService.
export class GeminiProvider implements LlmProvider {
  private readonly timeoutMs: number;
  private readonly fetch: typeof fetch;

  constructor(private readonly config: GeminiProviderConfig) {
    this.timeoutMs = config.timeoutMs ?? LLM_TIMEOUT_MS;
    this.fetch = config.fetch ?? globalThis.fetch;
  }

  /** Lists the models, which proves the key works without spending generation quota. */
  async checkKey(apiKey: string): Promise<KeyCheckResult> {
    try {
      const res = await this.fetch(`${BASE_URL}/models?pageSize=1`, {
        headers: { "x-goog-api-key": apiKey },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.ok) return "valid";
      return res.status === 400 || res.status === 401 || res.status === 403
        ? "invalid"
        : "unavailable";
    } catch {
      return "unavailable";
    }
  }

  async complete(req: LlmRequest): Promise<string> {
    const userKey = currentUserKey();
    // z.toJSONSchema() adds "$schema", which Gemini doesn't need
    const { $schema: _ignored, ...schema } = req.jsonSchema;
    let data: InteractionResponse;
    try {
      const res = await this.fetch(`${BASE_URL}/interactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": userKey ?? this.config.apiKey, // header, never a query string (avoids leaking it into logs)
        },
        body: JSON.stringify({
          model: this.config.model,
          system_instruction: req.system,
          input: req.prompt,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema, // structured output
          },
          store: false, // one-shot call: Google does not need to keep the interaction
        }),
        signal: AbortSignal.timeout(this.timeoutMs), // AC1.6: cancels after 60s
      });
      if (!res.ok) throw await httpError(res, userKey !== undefined);
      data = (await res.json()) as InteractionResponse;
    } catch (err) {
      throw err instanceof LlmError ? err : toNetworkError(err);
    }

    const blocked = data.errors?.find((e) => e.code && BLOCKED_CODES.has(e.code));
    if (blocked) {
      throw new LlmError(`Response blocked by Gemini (${blocked.code})`, false);
    }

    if (data.status === TRUNCATED_STATUS) {
      throw new LlmError("Gemini response was truncated", true, {
        kind: "invalid_response",
      });
    }

    const text = (data.steps ?? [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("");
    if (!text) {
      throw new LlmError(`Gemini returned no text (status: ${data.status ?? "unknown"})`, true);
    }
    return text;
  }
}

// Only the status goes into the message: the response body isn't logged or propagated
async function httpError(res: Response, usingUserKey: boolean): Promise<LlmError> {
  const { status } = res;
  if (usingUserKey) {
    if (status === 429) {
      return new LlmError("Gemini responded with HTTP 429", false, { kind: "key_rate_limited" });
    }
    // Gemini answers 400 for a malformed or revoked key.
    if (status === 401 || status === 403 || (status === 400 && (await isKeyRejection(res)))) {
      return new LlmError(`Gemini responded with HTTP ${status}`, false, { kind: "invalid_key" });
    }
  }
  // 429 is not retried: with a daily quota, new attempts only spend more requests (AC11.3).
  if (status === 429) {
    return new LlmError("Gemini responded with HTTP 429", false, { kind: "rate_limited" });
  }
  const retryable = status === 408 || status >= 500;
  return new LlmError(`Gemini responded with HTTP ${status}`, retryable);
}

async function isKeyRejection(res: Response): Promise<boolean> {
  return (await res.text().catch(() => "")).includes("API_KEY_INVALID");
}

function toNetworkError(err: unknown): LlmError {
  if (err instanceof DOMException && err.name === "TimeoutError") {
    return new LlmError("Gemini call timed out", true, { cause: err });
  }
  return new LlmError("Connection failure with Gemini", true, { cause: err });
}
