import { describe, it, expect, vi } from "vitest";
import { GeminiProvider, LLM_TIMEOUT_MS } from "./geminiProvider.js";
import { runWithUserKey } from "./requestKey.js";

// Interactions API response: a "thought" step followed by the model output.
const interaction = (body: object) => new Response(JSON.stringify(body), { status: 200 });
const ok = (text: string, status = "completed") =>
  interaction({
    status,
    steps: [
      { type: "thought", signature: "sig" },
      { type: "model_output", content: [{ type: "text", text }] },
    ],
  });

const req = {
  system: "sys",
  prompt: "p",
  jsonSchema: {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
  },
};

const make = (fetchMock: typeof fetch, timeoutMs?: number) =>
  new GeminiProvider({
    apiKey: "test-key",
    model: "gemini-test",
    fetch: fetchMock,
    ...(timeoutMs !== undefined && { timeoutMs }),
  });

describe("GeminiProvider", () => {
  it("sends the system, prompt, schema, and the key in the header", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok('{"a":1}'));
    await expect(make(fetchMock).complete(req)).resolves.toBe('{"a":1}');

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/v1beta\/interactions$/);
    expect(url).not.toContain("test-key");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "test-key",
    );
    expect(JSON.parse(init?.body as string)).toEqual({
      model: "gemini-test",
      system_instruction: "sys",
      input: "p",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: { type: "object" },
      },
      store: false,
    });
  });

  it("ignores thought steps and joins the text of the model output", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      interaction({
        status: "completed",
        steps: [
          { type: "thought", content: [{ type: "text", text: "thinking..." }] },
          {
            type: "model_output",
            content: [
              { type: "text", text: '{"a":' },
              { type: "text", text: "1}" },
            ],
          },
        ],
      }),
    );
    await expect(make(fetchMock).complete(req)).resolves.toBe('{"a":1}');
  });

  it("a response with no text is retryable", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(interaction({ status: "failed", steps: [] }));
    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({ retryable: true });
  });

  it.each([
    [429, false, "rate_limited"],
    [500, true, "unavailable"],
    [503, true, "unavailable"],
    [408, true, "unavailable"],
    [400, false, "unavailable"],
    [401, false, "unavailable"],
    [403, false, "unavailable"],
  ])("HTTP %i → retryable=%s, kind=%s (AC11.3)", async (status, retryable, kind) => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("x", { status }));
    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({
      retryable,
      kind,
    });
  });

  it("cancels the call upon timeout and marks it as retryable (AC1.6)", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init!.signal!.addEventListener("abort", () =>
            reject(init!.signal!.reason),
          );
        }),
    );
    await expect(make(fetchMock, 10).complete(req)).rejects.toMatchObject({
      retryable: true,
      message: expect.stringMatching(/timed out/),
    });
  });

  it("default timeout is 60s", () => {
    expect(LLM_TIMEOUT_MS).toBe(60_000);
  });

  it("network failure is retriable.", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("fetch failed"));
    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({
      retryable: true,
      kind: "unavailable",
    });
  });

  it("blocked response is not retryable.", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        interaction({ status: "failed", steps: [], errors: [{ code: "safety", message: "blocked" }] }),
      );
    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({
      retryable: false,
    });
  });

  it("truncated response (status incomplete) is retryable.", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(ok('{"a":', "incomplete"));
    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({
      retryable: true,
      kind: "invalid_response",
    });
  });
});

describe("user's own key", () => {
  const usedKey = (fetchMock: ReturnType<typeof vi.fn<typeof fetch>>) =>
    new Headers(fetchMock.mock.calls[0]![1]?.headers).get("x-goog-api-key");

  it("uses the shared key by default", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok("{}"));

    await make(fetchMock).complete(req);

    expect(usedKey(fetchMock)).toBe("test-key");
  });

  it("uses the user's key when there is one", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(ok("{}"));

    await runWithUserKey("user-key", () => make(fetchMock).complete(req));

    expect(usedKey(fetchMock)).toBe("user-key");
  });

  it.each([
    [401, "x", "invalid_key"],
    [403, "x", "invalid_key"],
    [400, '{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', "invalid_key"],
    [429, "x", "key_rate_limited"],
    [400, '{"error":{"message":"bad schema"}}', "unavailable"],
    [503, "x", "unavailable"],
  ])("HTTP %i with body %s → %s", async (status, body, kind) => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status }));

    await expect(
      runWithUserKey("user-key", () => make(fetchMock).complete(req)),
    ).rejects.toMatchObject({ kind });
  });

  it("does not blame the user for a problem with the shared key", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("API_KEY_INVALID", { status: 400 }));

    await expect(make(fetchMock).complete(req)).rejects.toMatchObject({ kind: "unavailable" });
  });
});

describe("checkKey", () => {
  it.each([
    [200, "valid"],
    [400, "invalid"],
    [401, "invalid"],
    [403, "invalid"],
    [429, "unavailable"],
    [500, "unavailable"],
  ])("HTTP %i → %s", async (status, expected) => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status }));

    await expect(make(fetchMock).checkKey("k")).resolves.toBe(expected);
  });

  it("sends the key in a header, never in the URL", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 200 }));

    await make(fetchMock).checkKey("secret-key");

    expect(String(fetchMock.mock.calls[0]![0])).not.toContain("secret-key");
    expect(new Headers(fetchMock.mock.calls[0]![1]?.headers).get("x-goog-api-key")).toBe("secret-key");
  });

  it("reports a network failure as unavailable", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));

    await expect(make(fetchMock).checkKey("k")).resolves.toBe("unavailable");
  });
});
