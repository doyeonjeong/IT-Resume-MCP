import { Test, TestingModule } from '@nestjs/testing';
import { LlmService } from './llm.service';
import llmConfig, { DEFAULT_CLOUD_MODELS } from '../config/llm.config';
import { ConfigType } from '@nestjs/config';

const makeConfig = (
  overrides: Partial<ConfigType<typeof llmConfig>> = {},
): ConfigType<typeof llmConfig> => ({
  provider: 'gemini',
  anthropicApiKey: undefined,
  openaiApiKey: undefined,
  googleApiKey: undefined,
  anthropicModel: DEFAULT_CLOUD_MODELS.anthropic,
  openaiModel: DEFAULT_CLOUD_MODELS.openai,
  geminiModel: DEFAULT_CLOUD_MODELS.gemini,
  localLlmProvider: 'ollama',
  localLlmBaseUrl: undefined,
  localLlmModel: undefined,
  localLlmApiKey: undefined,
  llmTimeoutMs: 120000,
  ...overrides,
});

async function buildService(
  config: ConfigType<typeof llmConfig>,
): Promise<LlmService> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [LlmService, { provide: llmConfig.KEY, useValue: config }],
  }).compile();
  return module.get<LlmService>(LlmService);
}

describe('LlmService', () => {
  describe('initialization', () => {
    it('initializes Anthropic when ANTHROPIC_API_KEY is set', async () => {
      const svc = await buildService(
        makeConfig({ anthropicApiKey: 'test-anthropic-key' }),
      );
      expect((svc as any).anthropic).not.toBeNull();
    });

    it('initializes OpenAI when OPENAI_API_KEY is set', async () => {
      const svc = await buildService(
        makeConfig({ openaiApiKey: 'test-openai-key' }),
      );
      expect((svc as any).openai).not.toBeNull();
    });

    it('initializes Gemini when GOOGLE_API_KEY is set', async () => {
      const svc = await buildService(
        makeConfig({ googleApiKey: 'test-google-key' }),
      );
      expect((svc as any).gemini).not.toBeNull();
    });

    it('all providers null when no keys configured', async () => {
      const svc = await buildService(makeConfig());
      expect((svc as any).anthropic).toBeNull();
      expect((svc as any).openai).toBeNull();
      expect((svc as any).gemini).toBeNull();
    });
  });

  describe('fallback behavior', () => {
    it('returns error message when no provider is available', async () => {
      const svc = await buildService(makeConfig());
      const result = await svc.generateText('system', 'user');
      expect(result).toContain('LLM API가 없습니다');
    });

    it('falls back to next provider when primary fails', async () => {
      const svc = await buildService(
        makeConfig({
          provider: 'claude',
          anthropicApiKey: 'bad-key',
          googleApiKey: 'also-bad',
        }),
      );

      // Mock callClaude to fail, callGemini to succeed
      (svc as any).callClaude = jest
        .fn()
        .mockRejectedValue(new Error('Claude quota exceeded'));
      (svc as any).callOpenAI = jest
        .fn()
        .mockRejectedValue(new Error('OpenAI not available'));
      (svc as any).callGemini = jest.fn().mockResolvedValue('Gemini response');

      const result = await svc.generateText('system', 'user');
      expect(result).toBe('Gemini response');
      expect((svc as any).callClaude).toHaveBeenCalledTimes(1);
      expect((svc as any).callGemini).toHaveBeenCalledTimes(1);
    });

    it('uses claude first when provider=claude and anthropicApiKey is set', async () => {
      const svc = await buildService(
        makeConfig({
          provider: 'claude',
          anthropicApiKey: 'key',
        }),
      );

      (svc as any).callClaude = jest.fn().mockResolvedValue('Claude OK');
      (svc as any).callOpenAI = jest.fn().mockResolvedValue('OpenAI OK');
      (svc as any).callGemini = jest.fn().mockResolvedValue('Gemini OK');

      const result = await svc.generateText('sys', 'usr');
      expect(result).toBe('Claude OK');
      expect((svc as any).callOpenAI).not.toHaveBeenCalled();
    });

    it('uses openai first when provider=openai and openaiApiKey is set', async () => {
      const svc = await buildService(
        makeConfig({
          provider: 'openai',
          openaiApiKey: 'key',
        }),
      );

      (svc as any).callClaude = jest.fn().mockResolvedValue('Claude OK');
      (svc as any).callOpenAI = jest.fn().mockResolvedValue('OpenAI OK');
      (svc as any).callGemini = jest.fn().mockResolvedValue('Gemini OK');

      const result = await svc.generateText('sys', 'usr');
      expect(result).toBe('OpenAI OK');
      expect((svc as any).callClaude).not.toHaveBeenCalled();
    });
  });

  describe('model selection', () => {
    it('passes the configured Claude model to the Anthropic API', async () => {
      const svc = await buildService(
        makeConfig({
          anthropicApiKey: 'key',
          anthropicModel: 'claude-custom-model',
        }),
      );
      const create = jest.fn().mockResolvedValue({
        content: [
          { type: 'thinking', thinking: '...' },
          { type: 'text', text: 'Claude OK' },
        ],
      });
      (svc as any).anthropic = { messages: { create } };

      const result = await (svc as any).callClaude('sys', 'usr', 100);

      expect(result).toBe('Claude OK');
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ model: 'claude-custom-model' }),
      );
    });

    it('passes the configured OpenAI model with max_completion_tokens', async () => {
      const svc = await buildService(
        makeConfig({ openaiApiKey: 'key', openaiModel: 'gpt-custom-model' }),
      );
      const create = jest.fn().mockResolvedValue({
        choices: [{ message: { content: 'OpenAI OK' } }],
      });
      (svc as any).openai = { chat: { completions: { create } } };

      const result = await (svc as any).callOpenAI('sys', 'usr', 100);

      expect(result).toBe('OpenAI OK');
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-custom-model',
          max_completion_tokens: 100,
        }),
      );
    });

    it('passes the configured Gemini model and system instruction', async () => {
      const svc = await buildService(
        makeConfig({ googleApiKey: 'key', geminiModel: 'gemini-custom-model' }),
      );
      const generateContent = jest
        .fn()
        .mockResolvedValue({ text: 'Gemini OK' });
      (svc as any).gemini = { models: { generateContent } };

      const result = await (svc as any).callGemini('sys', 'usr', 100);

      expect(result).toBe('Gemini OK');
      expect(generateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gemini-custom-model',
          config: expect.objectContaining({ systemInstruction: 'sys' }),
        }),
      );
    });

    it('defaults to current models (no retired model IDs)', () => {
      expect(DEFAULT_CLOUD_MODELS.anthropic).toBe('claude-sonnet-5-5');
      expect(DEFAULT_CLOUD_MODELS.openai).toBe('gpt-6.2-sol');
      expect(DEFAULT_CLOUD_MODELS.gemini).toBe('gemini-4-hydrogen');
    });
  });

  describe('delegate methods', () => {
    let svc: LlmService;

    beforeEach(async () => {
      svc = await buildService(makeConfig({ googleApiKey: 'key' }));
      (svc as any).generateText = jest.fn().mockResolvedValue('generated');
    });

    it('generateResume delegates to generateText with 4096 tokens', async () => {
      await svc.generateResume('sys', 'usr');
      expect((svc as any).generateText).toHaveBeenCalledWith(
        'sys',
        'usr',
        4096,
      );
    });

    it('generatePortfolio delegates to generateText with 3000 tokens', async () => {
      await svc.generatePortfolio('sys', 'usr');
      expect((svc as any).generateText).toHaveBeenCalledWith(
        'sys',
        'usr',
        3000,
      );
    });

    it('generateCoverLetter delegates to generateText with 2000 tokens', async () => {
      await svc.generateCoverLetter('sys', 'usr');
      expect((svc as any).generateText).toHaveBeenCalledWith(
        'sys',
        'usr',
        2000,
      );
    });
  });
});
