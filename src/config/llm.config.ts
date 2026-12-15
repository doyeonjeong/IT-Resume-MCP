import { registerAs } from '@nestjs/config';

/**
 * Default cloud models (as of 2026-12).
 *
 * - Gemini: `gemini-4-hydrogen` has a free API tier, so a free AI Studio
 *   key works out of the box. The previous default
 *   (`gemini-3.1-pro-preview`) has no free tier.
 * - Claude: `claude-sonnet-4-5` was retired on 2026-11-30;
 *   `claude-sonnet-5-5` is the current Sonnet.
 * - OpenAI: `gpt-4o` shuts down on 2027-01-14; `gpt-6.2-sol` is the
 *   balanced everyday tier (the flagship `gpt-6.3-astra` is overkill
 *   for resume generation).
 *
 * Every model can be overridden via environment variables so a model
 * retirement never requires a code change again.
 */
export const DEFAULT_CLOUD_MODELS = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-6.2-sol',
  gemini: 'gemini-4-hydrogen',
} as const;

const envModel = (value: string | undefined, fallback: string): string =>
  value?.trim() || fallback;

export default registerAs('llm', () => ({
  provider: process.env.LLM_PROVIDER || 'gemini',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  openaiApiKey: process.env.OPENAI_API_KEY,
  // GEMINI_API_KEY is the name Google's own SDKs/docs use; accept both.
  googleApiKey: process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY,
  anthropicModel: envModel(
    process.env.ANTHROPIC_MODEL,
    DEFAULT_CLOUD_MODELS.anthropic,
  ),
  openaiModel: envModel(process.env.OPENAI_MODEL, DEFAULT_CLOUD_MODELS.openai),
  geminiModel: envModel(process.env.GEMINI_MODEL, DEFAULT_CLOUD_MODELS.gemini),
  // Local LLM (single source of truth — factory applies provider-specific defaults)
  localLlmProvider: (process.env.LOCAL_LLM_PROVIDER || 'ollama').trim(),
  localLlmBaseUrl: process.env.LOCAL_LLM_BASE_URL,
  localLlmModel: process.env.LOCAL_LLM_MODEL,
  localLlmApiKey: process.env.LOCAL_LLM_API_KEY,
  llmTimeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 120_000,
}));
