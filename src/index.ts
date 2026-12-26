import {
  createOpenAICompatible,
  type OpenAICompatibleProvider,
} from "@ai-sdk/openai-compatible";
import { loadApiKey, withoutTrailingSlash, type FetchFunction } from "@ai-sdk/provider-utils";

export const SPARKRAY_DEFAULT_BASE_URL = "https://api.sparkray.ai/v1";

/**
 * Known SparkRay chat model IDs with full autocomplete while accepting any live catalog ID.
 */
export type SparkRayChatModelId =
  | "anthropic/claude-opus-5.6/chat"
  | "anthropic/claude-sonnet-5.6/chat"
  | "anthropic/claude-haiku-5.5/chat"
  | "openai/gpt-6.3-astra/chat"
  | "openai/gpt-6.2-sol/chat"
  | "openai/gpt-6-luna/chat"
  | "google/gemini-helium/chat"
  | "google/gemini-4-argon/chat"
  | "google/gemini-3.8-flash/chat"
  | "deepseek/v4.1-flash/chat"
  | "deepseek/v4-pro/chat"
  | "xai/grok-4.7/chat"
  | "zai/glm-5.4/chat"
  | "moonshot/kimi-k3.1-pro/chat"
  | "alibaba/qwen-4-max/chat"
  | (string & {});

/**
 * Known SparkRay image model IDs with full autocomplete while accepting any live catalog ID.
 */
export type SparkRayImageModelId =
  | "alibaba/z-image-turbo/text-to-image"
  | "black-forest-labs/flux-2-pro/text-to-image"
  | "google/nano-banana-2/text-to-image"
  | "bytedance/seedream-5.0/text-to-image"
  | (string & {});

export type SparkRayEmbeddingModelId = string & {};

export interface SparkRayProviderSettings {
  /**
   * SparkRay API key (`sk-sr-...`).
   * Defaults to reading `process.env.SPARKRAY_API_KEY` lazily when a request is sent.
   */
  apiKey?: string;

  /**
   * Base URL for SparkRay OpenAI-compatible API calls.
   * Defaults to `https://api.sparkray.ai/v1`.
   */
  baseURL?: string;

  /**
   * Optional custom headers included on every request.
   */
  headers?: Record<string, string>;

  /**
   * Optional custom query parameters appended to request URLs.
   */
  queryParams?: Record<string, string>;

  /**
   * Optional custom `fetch` implementation for testing or middleware.
   */
  fetch?: FetchFunction;

  /**
   * Include usage metadata on streaming responses. Defaults to `true`.
   */
  includeUsage?: boolean;
}

export interface SparkRayQuoteRequest {
  model: string;
  input: Record<string, unknown>;
}

export interface SparkRayQuoteResponse {
  quoteId?: string;
  currency: string;
  amountUsd?: string;
  estimatedCost?: string;
  maxCharge?: string;
  raw: unknown;
}

export interface SparkRayProvider
  extends OpenAICompatibleProvider<
    SparkRayChatModelId,
    SparkRayChatModelId,
    SparkRayEmbeddingModelId,
    SparkRayImageModelId,
    "sparkray"
  > {
  /**
   * Request a free USD price quote from `POST /v1/tasks/quote` before submitting a paid media task.
   */
  quote(request: SparkRayQuoteRequest, options?: { signal?: AbortSignal }): Promise<SparkRayQuoteResponse>;
}

function resolveKey(explicitApiKey?: string): string {
  return loadApiKey({
    apiKey: explicitApiKey,
    environmentVariableName: "SPARKRAY_API_KEY",
    description: "SparkRay",
  });
}

/**
 * Create a SparkRay AI SDK provider instance.
 */
export function createSparkRay(options: SparkRayProviderSettings = {}): SparkRayProvider {
  const baseURL = withoutTrailingSlash(options.baseURL ?? SPARKRAY_DEFAULT_BASE_URL) ?? SPARKRAY_DEFAULT_BASE_URL;
  const fetchImpl = options.fetch ?? globalThis.fetch;

  const baseProvider = createOpenAICompatible<
    SparkRayChatModelId,
    SparkRayChatModelId,
    SparkRayEmbeddingModelId,
    SparkRayImageModelId,
    "sparkray"
  >({
    name: "sparkray",
    baseURL,
    apiKey: () => resolveKey(options.apiKey),
    headers: options.headers,
    queryParams: options.queryParams,
    fetch: options.fetch,
    includeUsage: options.includeUsage ?? true,
  });

  const quote = async (
    request: SparkRayQuoteRequest,
    callOptions?: { signal?: AbortSignal },
  ): Promise<SparkRayQuoteResponse> => {
    const apiKey = resolveKey(options.apiKey);
    const response = await fetchImpl(`${baseURL}/tasks/quote`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
      body: JSON.stringify({ model: request.model, input: request.input }),
      signal: callOptions?.signal,
    });

    const raw = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      const errObj = raw.error as Record<string, unknown> | undefined;
      const msg =
        (typeof errObj?.message === "string" && errObj.message) ||
        (typeof raw.message === "string" && raw.message) ||
        `SparkRay quote failed with HTTP ${response.status}`;
      throw new Error(msg);
    }

    const data = (raw.data && typeof raw.data === "object" ? raw.data : raw) as Record<string, unknown>;
    return {
      quoteId: typeof data.quoteId === "string" ? data.quoteId : undefined,
      currency: typeof data.currency === "string" ? data.currency : "USD",
      amountUsd: typeof data.amountUsd === "string" ? data.amountUsd : undefined,
      estimatedCost: typeof data.estimatedCost === "string" ? data.estimatedCost : undefined,
      maxCharge: typeof data.maxCharge === "string" ? data.maxCharge : undefined,
      raw,
    };
  };

  return Object.assign(baseProvider, { quote });
}

/**
 * Default SparkRay AI SDK provider instance (reads `SPARKRAY_API_KEY` lazily at call time).
 */
export const sparkray: SparkRayProvider = createSparkRay();
