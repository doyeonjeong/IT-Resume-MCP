import llmConfig, { DEFAULT_CLOUD_MODELS } from './llm.config';

const ENV_KEYS = [
  'ANTHROPIC_MODEL',
  'OPENAI_MODEL',
  'GEMINI_MODEL',
  'GOOGLE_API_KEY',
  'GEMINI_API_KEY',
] as const;

describe('llm.config', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('uses current default models when no model env vars are set', () => {
    const config = llmConfig();
    expect(config.anthropicModel).toBe(DEFAULT_CLOUD_MODELS.anthropic);
    expect(config.openaiModel).toBe(DEFAULT_CLOUD_MODELS.openai);
    expect(config.geminiModel).toBe(DEFAULT_CLOUD_MODELS.gemini);
  });

  it('allows overriding each cloud model via environment variables', () => {
    process.env.ANTHROPIC_MODEL = 'claude-custom';
    process.env.OPENAI_MODEL = 'gpt-custom';
    process.env.GEMINI_MODEL = ' gemini-custom ';

    const config = llmConfig();
    expect(config.anthropicModel).toBe('claude-custom');
    expect(config.openaiModel).toBe('gpt-custom');
    // Surrounding whitespace (common in MCP client configs) is trimmed.
    expect(config.geminiModel).toBe('gemini-custom');
  });

  it('falls back to defaults when model env vars are blank', () => {
    process.env.GEMINI_MODEL = '   ';
    expect(llmConfig().geminiModel).toBe(DEFAULT_CLOUD_MODELS.gemini);
  });

  it('accepts GEMINI_API_KEY as an alias for GOOGLE_API_KEY', () => {
    process.env.GEMINI_API_KEY = 'gemini-key';
    expect(llmConfig().googleApiKey).toBe('gemini-key');

    process.env.GOOGLE_API_KEY = 'google-key';
    expect(llmConfig().googleApiKey).toBe('google-key');
  });
});
