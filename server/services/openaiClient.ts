export interface OpenAIJsonOptions {
  systemInstruction?: string;
  prompt: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export function isUsableOpenAIApiKey(raw: string): boolean {
  if (!raw || raw.length < 20) return false;
  const lower = raw.toLowerCase();
  if (
    raw === "MY_OPENAI_API_KEY" ||
    lower === "undefined" ||
    lower === "null" ||
    lower.includes("placeholder") ||
    lower.includes("dummy") ||
    /^your[_-]/i.test(raw) ||
    /^replace[_-]/i.test(raw)
  ) {
    return false;
  }
  return true;
}

export function resolveOpenAIApiKey(): string {
  const candidates = [process.env.OPENAI_API_KEY]
    .map((v) => (v || "").trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  const apiKey = candidates.find(isUsableOpenAIApiKey) || "";
  if (!apiKey) {
    const err = new Error(
      "OPENAI_API_KEY is missing or still set to a placeholder. Please select or add a valid OPENAI_API_KEY in Settings > Secrets."
    );
    (err as any).statusCode = 503;
    throw err;
  }
  return apiKey;
}

export function hasOpenAIApiKey(): boolean {
  const raw = (process.env.OPENAI_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  return isUsableOpenAIApiKey(raw);
}

export function parseAiJsonResponse<T = any>(rawText: string): T {
  const stripped = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(stripped) as T;
}

async function callOpenAIChatCompletions(
  options: OpenAIJsonOptions & { expectJson: boolean }
): Promise<string> {
  const apiKey = resolveOpenAIApiKey();
  const model = options.model || "gpt-4o-mini";

  const messages: Array<{ role: "system" | "user"; content: string }> = [];
  if (options.systemInstruction && options.systemInstruction.trim()) {
    messages.push({ role: "system", content: options.systemInstruction.trim() });
  }
  messages.push({ role: "user", content: options.prompt });

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: options.temperature ?? 0.65,
    max_tokens: options.maxTokens ?? 4096
  };

  if (options.expectJson) {
    body.response_format = { type: "json_object" };
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
  });

  const rawBody = await response.text();
  let parsedBody: any = null;
  try {
    parsedBody = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    const errMessage =
      parsedBody?.error?.message ||
      rawBody.slice(0, 260) ||
      `OpenAI request failed (${response.status})`;
    const err = new Error(errMessage);
    (err as any).status = response.status;
    (err as any).code = parsedBody?.error?.code || "";
    throw err;
  }

  const content = String(parsedBody?.choices?.[0]?.message?.content || "").trim();
  if (!content) {
    const err = new Error("OpenAI returned an empty response.");
    (err as any).statusCode = 422;
    throw err;
  }

  return content;
}

export async function generateOpenAIJson<T = any>(options: OpenAIJsonOptions): Promise<T> {
  const raw = await callOpenAIChatCompletions({ ...options, expectJson: true });
  return parseAiJsonResponse<T>(raw);
}

export async function generateOpenAIText(options: OpenAIJsonOptions): Promise<string> {
  return callOpenAIChatCompletions({ ...options, expectJson: false });
}

export function mapOpenAIErrorStatus(
  err: unknown,
  scopeLabel = "OPENAI AI"
): { status: number; message: string; code: string } {
  const statusFromErr = typeof (err as any)?.statusCode === "number" ? (err as any).statusCode : 0;
  const sdkStatus = typeof (err as any)?.status === "number" ? (err as any).status : 0;
  const errCode = String((err as any)?.code || "").toLowerCase();
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  const isAuthOrConfigError =
    statusFromErr === 503 ||
    sdkStatus === 401 ||
    sdkStatus === 403 ||
    errCode === "invalid_api_key" ||
    lower.includes("not configured") ||
    lower.includes("placeholder") ||
    lower.includes("incorrect api key") ||
    lower.includes("invalid api key");

  if (isAuthOrConfigError) {
    console.warn(`[${scopeLabel} AUTH]`, {
      statusFromErr,
      sdkStatus,
      reason: "Missing or invalid OPENAI_API_KEY"
    });
  } else {
    console.error(`[${scopeLabel} ERROR]`, { statusFromErr, sdkStatus, message: msg });
  }

  // Always return 500/422/429 instead of 502/503/504 so Nginx proxy_intercept_errors
  // never converts JSON API errors into 200 HTML /warmup.html.
  if (statusFromErr === 503 || lower.includes("not configured") || lower.includes("placeholder")) {
    return {
      status: 500,
      code: "AI_PROVIDER_NOT_CONFIGURED",
      message:
        "OPENAI_API_KEY is not configured on the server. Please check or add a valid OPENAI_API_KEY in Settings > Secrets."
    };
  }
  if (
    sdkStatus === 429 ||
    errCode === "insufficient_quota" ||
    errCode === "rate_limit_exceeded" ||
    lower.includes("rate limit") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "OpenAI API rate limit or quota reached. Please check your OpenAI billing/usage and try again."
    };
  }
  if (
    sdkStatus === 401 ||
    sdkStatus === 403 ||
    errCode === "invalid_api_key" ||
    lower.includes("incorrect api key") ||
    lower.includes("invalid api key")
  ) {
    return {
      status: 500,
      code: "AI_PROVIDER_AUTH_ERROR",
      message:
        "OpenAI API credentials were rejected. Please check or update OPENAI_API_KEY in Settings > Secrets."
    };
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return {
      status: 500,
      code: "AI_PROVIDER_TIMEOUT",
      message: "OpenAI generation timed out. Please retry."
    };
  }
  if (err instanceof SyntaxError || lower.includes("json")) {
    return {
      status: 422,
      code: "MALFORMED_AI_JSON",
      message: "AI returned incomplete JSON output. Please retry."
    };
  }
  return {
    status: 500,
    code: "AI_PROVIDER_ERROR",
    message: msg.slice(0, 240) || "OpenAI generation failed."
  };
}
