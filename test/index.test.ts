import { describe, expect, it, vi } from "vitest";
import { createSparkRay, sparkray, SPARKRAY_DEFAULT_BASE_URL } from "../src/index.js";

describe("@sparkray/ai-sdk-provider", () => {
  it("exports a default provider instance and base URL", () => {
    expect(SPARKRAY_DEFAULT_BASE_URL).toBe("https://api.sparkray.ai/v1");
    expect(typeof sparkray).toBe("function");
    expect(typeof sparkray.languageModel).toBe("function");
    expect(typeof sparkray.imageModel).toBe("function");
    expect(typeof sparkray.embeddingModel).toBe("function");
    expect(typeof sparkray.quote).toBe("function");
  });

  it("creates chat and image models with provider metadata", () => {
    const provider = createSparkRay({ apiKey: "sk-sr-test-key" });
    const chat = provider("anthropic/claude-sonnet-5.6/chat");
    const image = provider.imageModel("alibaba/z-image-turbo/text-to-image");

    expect(chat.provider).toBe("sparkray.chat");
    expect(chat.modelId).toBe("anthropic/claude-sonnet-5.6/chat");
    expect(image.provider).toBe("sparkray.image");
    expect(image.modelId).toBe("alibaba/z-image-turbo/text-to-image");
  });

  it("forwards chat completion requests to SparkRay /v1/chat/completions with Bearer auth", async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: "chatcmpl-test",
          object: "chat.completion",
          created: 1766700000,
          model: "anthropic/claude-sonnet-5.6/chat",
          choices: [
            {
              index: 0,
              message: { role: "assistant", content: "Hello from SparkRay." },
              finish_reason: "stop",
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const provider = createSparkRay({
      apiKey: "sk-sr-test-key",
      baseURL: "https://api.sparkray.ai/v1/",
      fetch: mockFetch as unknown as typeof fetch,
    });

    const model = provider.chatModel("anthropic/claude-sonnet-5.6/chat");
    const res = await model.doGenerate({
      prompt: [{ role: "user", content: [{ type: "text", text: "Say hello" }] }],
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.sparkray.ai/v1/chat/completions");
    const headers = new Headers(init.headers);
    expect(headers.get("authorization")).toBe("Bearer sk-sr-test-key");
    expect(res.content).toEqual([{ type: "text", text: "Hello from SparkRay." }]);
  });

  it("quotes tasks via POST /v1/tasks/quote and parses USD estimate fields", async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          quoteId: "qt_123",
          currency: "USD",
          amountUsd: "0.004",
          estimatedCost: "0.004",
          maxCharge: "0.004",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const provider = createSparkRay({
      apiKey: "sk-sr-test-key",
      fetch: mockFetch as unknown as typeof fetch,
    });

    const quote = await provider.quote({
      model: "alibaba/z-image-turbo/text-to-image",
      input: { prompt: "A studio portrait" },
    });

    expect(quote.quoteId).toBe("qt_123");
    expect(quote.currency).toBe("USD");
    expect(quote.amountUsd).toBe("0.004");
    expect(quote.maxCharge).toBe("0.004");
    const [url, init] = mockFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.sparkray.ai/v1/tasks/quote");
    expect(init.method).toBe("POST");
  });

  it("throws a clear error on non-2xx quote responses", async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: { message: "model not found" } }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const provider = createSparkRay({
      apiKey: "sk-sr-test-key",
      fetch: mockFetch as unknown as typeof fetch,
    });

    await expect(
      provider.quote({ model: "unknown/model", input: {} }),
    ).rejects.toThrow("model not found");
  });
});
