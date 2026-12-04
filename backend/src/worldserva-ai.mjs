const MAX_MESSAGE_CHARS = 3000;
const MAX_HISTORY_ITEMS = 12;
const MAX_HISTORY_CHARS = 3000;
const MAX_ATTACHMENTS_PER_MESSAGE = 5;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg','image/png','image/webp','image/gif']);
const ALLOWED_TEXT_TYPES = new Set(['text/plain','text/markdown','text/csv','application/json']);

// Environment variables can accidentally contain invisible direction marks
// when copied from formatted text. Fetch headers must contain ByteString data.
function cleanHeaderValue(value) {
  return String(value ?? "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "")
    .trim();
}

function extractOutputText(payload) {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) return payload.output_text.trim();
  const chunks = [];
  for (const item of payload?.output || []) {
    if (item?.type !== "message") continue;
    for (const content of item.content || []) {
      if (content?.type === "output_text" && typeof content.text === "string") chunks.push(content.text);
    }
  }
  return chunks.join("\n").trim();
}

export function createWorldservaAIHandler({
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || "gpt-6.2-astra",
  fetchImpl = fetch
} = {}) {
  return async function handleWorldservaAI(req, res, readJson, send) {
    if (req.method !== "POST" || new URL(req.url, "http://localhost").pathname !== "/api/v1/worldserva/ai/chat") return false;
    const safeApiKey = cleanHeaderValue(apiKey);
    if (!safeApiKey) {
      console.error("[WORLDSERVA AI] OPENAI_API_KEY is missing from the backend environment.");
      return send(res, 503, { ok: false, error: "WORLDSERVA AI is not configured on its server yet." });
    }

    try {
      const body = await readJson(req);
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!message || message.length > MAX_MESSAGE_CHARS) {
        return send(res, 400, { ok: false, error: `Message must contain 1–${MAX_MESSAGE_CHARS} characters.` });
      }

      const attachments = Array.isArray(body.attachments) ? body.attachments : [];
      if (attachments.length > MAX_ATTACHMENTS_PER_MESSAGE) return send(res, 400, { ok: false, error: "Attach no more than 5 files per message." });
      let totalAttachmentBytes = 0;
      const content = [{ type: "input_text", text: message }];
      for (const file of attachments) {
        if (!file || typeof file.name !== "string" || typeof file.type !== "string" || typeof file.data !== "string") return send(res, 400, { ok: false, error: "One of the uploaded files is invalid." });
        const match = file.data.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
        if (!match || match[1] !== file.type) return send(res, 400, { ok: false, error: "An uploaded file has an invalid data format." });
        const bytes = Buffer.from(match[2], "base64");
        if (!bytes.length || bytes.length > MAX_ATTACHMENT_BYTES) return send(res, 413, { ok: false, error: "Each file must be 8 MB or smaller." });
        totalAttachmentBytes += bytes.length;
        if (totalAttachmentBytes > MAX_TOTAL_ATTACHMENT_BYTES) return send(res, 413, { ok: false, error: "The combined upload must be 12 MB or smaller." });
        const safeName = file.name.replace(/[^A-Za-z0-9._ -]/g, "_").slice(0, 120) || "upload";
        if (ALLOWED_IMAGE_TYPES.has(file.type)) {
          content.push({ type: "input_image", image_url: file.data, detail: "auto" });
        } else if (file.type === "application/pdf" && safeName.toLowerCase().endsWith(".pdf")) {
          content.push({ type: "input_file", filename: safeName, file_data: file.data });
        } else if (ALLOWED_TEXT_TYPES.has(file.type)) {
          const textContent = bytes.toString("utf8");
          content.push({ type: "input_text", text: "\n\nUploaded file: " + safeName + "\n" + textContent.slice(0, 100000) });
        } else {
          return send(res, 415, { ok: false, error: "Unsupported file type. Upload JPG, PNG, WEBP, GIF, PDF, TXT, MD, CSV or JSON." });
        }
      }

      const history = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY_ITEMS) : [];
      let historyChars = 0;
      const input = [];
      for (const item of history) {
        if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") continue;
        const content = item.content.trim();
        if (!content || content.length > MAX_MESSAGE_CHARS || historyChars + content.length > MAX_HISTORY_CHARS) continue;
        historyChars += content.length;
        input.push({ role: item.role, content });
      }
      input.push({ role: "user", content });

      const upstream = await fetchImpl("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${safeApiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          instructions: "You are the helpful, respectful assistant for the WORLDSERVA global services and opportunities marketplace. Answer the user directly and naturally. Do not begin replies with a greeting, self-introduction, your name, or phrases such as I am WORLDSERVA AI or WORLDSERVA AI says. Do not repeat the question. Give clear, practical answers. Only identify yourself if the user explicitly asks who you are. Do not claim a marketplace service is available unless confirmed. Do not request passwords, API keys, or payment card secrets.",
          input,
          max_output_tokens: 700
        }),
        signal: AbortSignal.timeout(30_000)
      });
      const result = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const providerError = result?.error || {};
        console.error("[WORLDSERVA AI] Provider request failed:", JSON.stringify({ status: upstream.status, type: providerError.type || null, code: providerError.code || null, message: providerError.message || null }));
        const status = upstream.status === 429 ? 429 : upstream.status >= 500 ? 502 : 502;
        const quotaExhausted = providerError.code === "insufficient_quota" || providerError.code === "credit_balance_exhausted" || /quota|credit balance|billing/i.test(providerError.message || "");\n        const message = upstream.status === 429 ? (quotaExhausted ? "WORLDSERVA AI is unavailable because the OpenAI API account has exhausted its credits. The owner must add API credits to restore AI responses." : "WORLDSERVA AI is receiving too many requests right now. Please wait and try again.") : "The AI provider could not complete the request.";\n        return send(res, status, { ok: false, error: message });
      }
      const reply = extractOutputText(result);
      if (!reply) return send(res, 502, { ok: false, error: "The AI provider returned an empty answer." });
      return send(res, 200, { ok: true, reply, uploadsRemaining: Number.isInteger(body.uploadUsage?.remaining) ? body.uploadUsage.remaining : null });
    } catch (error) {
      console.error("[WORLDSERVA AI] Request failed:", error?.name || "Error", error?.message || "Unknown error");
      return send(res, error.statusCode || 502, { ok: false, error: error.name === "TimeoutError" ? "The AI request timed out. Please try again." : "Unable to reach WORLDSERVA AI right now." });
    }
  };
}
