/**
 * NovaContentAI — Phase 3 Centralized AI Model Configuration & Fail-Closed Gemini Gateway
 *
 * ISOLATED PREPARATION MODULE — NOT MOUNTED IN server.ts WHILE READINESS IS PREPARATION MODE ONLY.
 *
 * Enforces:
 * 1. Supported `@google/genai` model IDs only (rejects unsupported/deprecated names like
 *    `gemini-3.8-flash`, `gemini-1.5-*`, `gemini-2.0-*`, `imagen-3.0-generate-002`, `gpt-4o-mini`).
 * 2. Server-only API key resolution via `process.env.GEMINI_API_KEY` (never client-exposed).
 * 3. Bounded timeouts, exponential backoff retries on transient errors, empty/malformed output guards.
 * 4. Strictly fail-closed: never masks provider outages or missing keys with simulated/mock outputs.
 */

import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export const ALLOWED_GEMINI_TEXT_MODELS = Object.freeze({
  STANDARD_TEXT: 'gemini-4-hydrogen',
  LITE_TEXT: 'gemini-3.1-flash-lite',
  COMPLEX_TEXT: 'gemini-4-neon',
} as const);

export const ALLOWED_GEMINI_IMAGE_MODELS = Object.freeze({
  STANDARD_IMAGE: 'gemini-3.1-flash-lite-image',
  HIGH_QUALITY_IMAGE: 'gemini-nano-banana-2.1',
} as const);

export type SupportedTextModel =
  (typeof ALLOWED_GEMINI_TEXT_MODELS)[keyof typeof ALLOWED_GEMINI_TEXT_MODELS];
export type SupportedImageModel =
  (typeof ALLOWED_GEMINI_IMAGE_MODELS)[keyof typeof ALLOWED_GEMINI_IMAGE_MODELS];

const SUPPORTED_MODEL_SET = new Set<string>([
  ...Object.values(ALLOWED_GEMINI_TEXT_MODELS),
  ...Object.values(ALLOWED_GEMINI_IMAGE_MODELS),
]);

const PROHIBITED_OR_UNSUPPORTED_MODELS = new Set<string>([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
  'gemini-3.6-flash',
  'gemini-3.8-flash',
  'gemini-3.1-pro-preview',
  'gemini-3.1-flash-image',
  'imagen-3.0-generate-002',
  'gpt-4o-mini',
]);

export class AiProviderError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly retryable: boolean;

  constructor(
    message: string,
    errorCode = 'AI_PROVIDER_ERROR',
    statusCode = 502,
    retryable = false
  ) {
    super(message);
    this.name = 'AiProviderError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export interface GeminiGatewayAdapter {
  getEnv?: () => NodeJS.ProcessEnv;
  generateTextOrJson?: (params: {
    apiKey: string;
    model: SupportedTextModel;
    contents: string;
    systemInstruction?: string;
    responseMimeType?: 'application/json' | 'text/plain';
    responseSchema?: Record<string, unknown>;
    thinkingLevel?: ThinkingLevel;
    signal?: AbortSignal;
  }) => Promise<{ text?: string }>;
  generateImage?: (params: {
    apiKey: string;
    model: SupportedImageModel;
    prompt: string;
    aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
    signal?: AbortSignal;
  }) => Promise<{ mimeType?: string; base64Data?: string }>;
}

const DEFAULT_TIMEOUT_MS = 35_000;
const DEFAULT_MAX_RETRIES = 2;

export function assertSupportedTextModel(requestedModel?: unknown): SupportedTextModel {
  if (requestedModel === undefined || requestedModel === null || requestedModel === '') {
    return ALLOWED_GEMINI_TEXT_MODELS.STANDARD_TEXT;
  }
  const normalized = String(requestedModel).trim();
  if (PROHIBITED_OR_UNSUPPORTED_MODELS.has(normalized)) {
    throw new AiProviderError(
      `Model "${normalized}" is deprecated or unsupported. Use an approved Gemini 4 / 3.1 model.`,
      'UNSUPPORTED_AI_MODEL',
      400,
      false
    );
  }
  if (!SUPPORTED_MODEL_SET.has(normalized) || normalized.includes('image') || normalized.includes('banana')) {
    throw new AiProviderError(
      `Invalid text model "${normalized}".`,
      'INVALID_AI_MODEL',
      400,
      false
    );
  }
  return normalized as SupportedTextModel;
}

export function assertSupportedImageModel(requestedModel?: unknown): SupportedImageModel {
  if (requestedModel === undefined || requestedModel === null || requestedModel === '') {
    return ALLOWED_GEMINI_IMAGE_MODELS.STANDARD_IMAGE;
  }
  const normalized = String(requestedModel).trim();
  if (PROHIBITED_OR_UNSUPPORTED_MODELS.has(normalized)) {
    throw new AiProviderError(
      `Image model "${normalized}" is unsupported. Use "${ALLOWED_GEMINI_IMAGE_MODELS.STANDARD_IMAGE}" or "${ALLOWED_GEMINI_IMAGE_MODELS.HIGH_QUALITY_IMAGE}".`,
      'UNSUPPORTED_AI_MODEL',
      400,
      false
    );
  }
  if (
    normalized !== ALLOWED_GEMINI_IMAGE_MODELS.STANDARD_IMAGE &&
    normalized !== ALLOWED_GEMINI_IMAGE_MODELS.HIGH_QUALITY_IMAGE
  ) {
    throw new AiProviderError(
      `Invalid image generation model "${normalized}".`,
      'INVALID_AI_MODEL',
      400,
      false
    );
  }
  return normalized;
}

export function resolveServerGeminiApiKey(adapter?: GeminiGatewayAdapter): string {
  const env = adapter?.getEnv ? adapter.getEnv() : process.env;
  const rawKey = (env.GEMINI_API_KEY || '').trim();
  if (
    !rawKey ||
    rawKey.length < 12 ||
    rawKey.includes('placeholder') ||
    rawKey.includes('dummy') ||
    rawKey === 'undefined' ||
    rawKey === 'null'
  ) {
    throw new AiProviderError(
      'GEMINI_API_KEY is not configured on the server.',
      'AI_PROVIDER_NOT_CONFIGURED',
      503,
      false
    );
  }
  return rawKey;
}

function classifySdkError(err: unknown): AiProviderError {
  if (err instanceof AiProviderError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  const status = typeof (err as any)?.status === 'number' ? (err as any).status : undefined;

  if (lower.includes('aborted') || lower.includes('timeout') || lower.includes('timed out')) {
    return new AiProviderError(
      'AI generation timed out before completion.',
      'AI_PROVIDER_TIMEOUT',
      504,
      true
    );
  }
  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return new AiProviderError(
      'AI provider rate limit exceeded. Please try again shortly.',
      'AI_RATE_LIMITED',
      429,
      true
    );
  }
  if (status === 404 || lower.includes('not_found')) {
    return new AiProviderError(
      'Requested AI model is unavailable in this environment.',
      'AI_MODEL_NOT_FOUND',
      400,
      false
    );
  }
  if (status === 403 || status === 401 || lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
    return new AiProviderError(
      'AI provider credentials rejected or insufficient quota tier.',
      'AI_PROVIDER_AUTH_ERROR',
      503,
      false
    );
  }
  if (status === 503 || status === 502 || lower.includes('unavailable') || lower.includes('econnreset')) {
    return new AiProviderError(
      'AI provider temporarily unavailable.',
      'AI_PROVIDER_UNAVAILABLE',
      503,
      true
    );
  }
  return new AiProviderError(
    `AI provider request failed: ${msg.slice(0, 180)}`,
    'AI_PROVIDER_ERROR',
    502,
    false
  );
}

async function withTimeoutAndRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  opts: { timeoutMs?: number; maxRetries?: number }
): Promise<T> {
  const timeoutMs = Math.max(50, Math.min(120_000, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS));
  const maxRetries = Math.max(0, Math.min(3, opts.maxRetries ?? DEFAULT_MAX_RETRIES));

  let lastErr: AiProviderError | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('AI_REQUEST_TIMEOUT')), timeoutMs);
    try {
      const result = await Promise.race([
        fn(controller.signal),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            'abort',
            () => reject(new Error('AI request timeout exceeded')),
            { once: true }
          );
        }),
      ]);
      clearTimeout(timer);
      return result;
    } catch (err) {
      clearTimeout(timer);
      const classified = classifySdkError(err);
      lastErr = classified;
      if (!classified.retryable || attempt === maxRetries) {
        throw classified;
      }
      const backoffMs = Math.min(1500, 150 * Math.pow(2, attempt));
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastErr || new AiProviderError('AI request failed.', 'AI_PROVIDER_ERROR', 502, false);
}

export async function generateStructuredJsonWithGemini<T = Record<string, any>>(params: {
  prompt: string;
  systemInstruction: string;
  responseSchema?: Record<string, unknown>;
  model?: SupportedTextModel;
  thinkingLevel?: ThinkingLevel;
  validateParsed?: (parsed: unknown) => T;
  timeoutMs?: number;
  maxRetries?: number;
  adapter?: GeminiGatewayAdapter;
}): Promise<{ data: T; model: SupportedTextModel; traceId: string }> {
  const model = assertSupportedTextModel(params.model);
  const apiKey = resolveServerGeminiApiKey(params.adapter);
  const traceId = `gem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const rawText = await withTimeoutAndRetry(
    async (signal) => {
      if (params.adapter?.generateTextOrJson) {
        const res = await params.adapter.generateTextOrJson({
          apiKey,
          model,
          contents: params.prompt,
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          thinkingLevel: params.thinkingLevel,
          signal,
        });
        return res.text || '';
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          ...(params.responseSchema ? { responseSchema: params.responseSchema as any } : {}),
          ...(params.thinkingLevel ? { thinkingConfig: { thinkingLevel: params.thinkingLevel } } : {}),
          abortSignal: signal,
        },
      });
      return response.text || '';
    },
    { timeoutMs: params.timeoutMs, maxRetries: params.maxRetries }
  );

  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new AiProviderError(
      'AI provider returned an empty response.',
      'AI_EMPTY_RESPONSE',
      422,
      false
    );
  }

  const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/```+$/g, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AiProviderError(
      'AI provider returned malformed JSON output.',
      'AI_MALFORMED_OUTPUT',
      422,
      false
    );
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new AiProviderError(
      'AI provider returned invalid structured payload.',
      'AI_INVALID_SCHEMA',
      422,
      false
    );
  }

  const validated = params.validateParsed ? params.validateParsed(parsed) : (parsed as T);
  return { data: validated, model, traceId };
}

export async function generateImageAssetWithGemini(params: {
  prompt: string;
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  model?: SupportedImageModel;
  timeoutMs?: number;
  maxRetries?: number;
  adapter?: GeminiGatewayAdapter;
}): Promise<{ imageDataUrl: string; mimeType: string; model: SupportedImageModel; traceId: string }> {
  const model = assertSupportedImageModel(params.model);
  const apiKey = resolveServerGeminiApiKey(params.adapter);
  const traceId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const aspectRatio =
    params.aspectRatio === '16:9' ||
    params.aspectRatio === '9:16' ||
    params.aspectRatio === '4:3' ||
    params.aspectRatio === '3:4'
      ? params.aspectRatio
      : '1:1';

  const result = await withTimeoutAndRetry(
    async (signal) => {
      if (params.adapter?.generateImage) {
        return params.adapter.generateImage({
          apiKey,
          model,
          prompt: params.prompt,
          aspectRatio,
          signal,
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          responseModalities: ['IMAGE'],
          imageConfig: { aspectRatio },
          abortSignal: signal,
        },
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data && String(part.inlineData.mimeType || '').startsWith('image/')) {
          return {
            mimeType: part.inlineData.mimeType || 'image/png',
            base64Data: part.inlineData.data,
          };
        }
      }
      return { mimeType: undefined, base64Data: undefined };
    },
    { timeoutMs: params.timeoutMs, maxRetries: params.maxRetries }
  );

  if (!result?.base64Data || !result.mimeType || !result.mimeType.startsWith('image/')) {
    throw new AiProviderError(
      'AI image provider did not return an image asset.',
      'AI_IMAGE_EMPTY',
      422,
      false
    );
  }

  return {
    imageDataUrl: `data:${result.mimeType};base64,${result.base64Data}`,
    mimeType: result.mimeType,
    model,
    traceId,
  };
}

export { ThinkingLevel, Type };
