# @sparkray/ai-sdk-provider

Official [SparkRay](https://sparkray.ai) provider for the [Vercel AI SDK](https://ai-sdk.dev).

Connect to SparkRay's OpenAI-compatible chat, embeddings, and image generation endpoints—plus free pre-flight USD quotes—from one pay-as-you-go USD balance with no subscription.

## Installation

```bash
npm install @sparkray/ai-sdk-provider ai
```

Create an API key (`sk-sr-...`) in the [SparkRay console](https://sparkray.ai/console/keys) and export it:

```bash
export SPARKRAY_API_KEY="sk-sr-..."
```

## Usage

### Chat & Reasoning (`generateText` / `streamText`)

```ts
import { sparkray } from "@sparkray/ai-sdk-provider";
import { generateText } from "ai";

const { text } = await generateText({
  model: sparkray("anthropic/claude-sonnet-5.6/chat"),
  prompt: "Explain prompt caching in two sentences.",
});
```

### Custom Provider Instance

```ts
import { createSparkRay } from "@sparkray/ai-sdk-provider";

const client = createSparkRay({
  apiKey: process.env.SPARKRAY_API_KEY,
  baseURL: "https://api.sparkray.ai/v1",
});

const model = client.chatModel("openai/gpt-6.2-sol/chat");
```

### Image Generation (`generateImage`)

```ts
import { sparkray } from "@sparkray/ai-sdk-provider";
import { generateImage } from "ai";

const { image } = await generateImage({
  model: sparkray.imageModel("alibaba/z-image-turbo/text-to-image"),
  prompt: "A minimalist studio lamp on brushed aluminum",
});
```

### Free Pre-Flight USD Quote

```ts
import { sparkray } from "@sparkray/ai-sdk-provider";

const quote = await sparkray.quote({
  model: "alibaba/z-image-turbo/text-to-image",
  input: { prompt: "A minimalist studio lamp on brushed aluminum" },
});
console.log(quote.currency, quote.estimatedCost, quote.maxCharge);
```

## Documentation

- Live model catalog & USD pricing: [sparkray.ai/models](https://sparkray.ai/models)
- OpenAI-compatible API guide: [sparkray.ai/docs/openai-compatible](https://sparkray.ai/docs/openai-compatible)
- Full multimodal SDK (`@sparkray/sdk` for video, audio, 3D, webhooks): [github.com/sparkray-ai/sparkray-sdk](https://github.com/sparkray-ai/sparkray-sdk)

## License

MIT
