const MAX_TEXT_CHARS = 5000;
const AZURE_CODE_ALIASES = Object.freeze({
  "zh-CN": "zh-Hans",
  "zh": "zh-Hans",
  "zt": "zh-Hant",
  "zh-TW": "zh-Hant",
  "tl": "fil",
  "no": "nb",
  "sr": "sr-Latn",
  "mn": "mn-Cyrl"
});

const MYMEMORY_FALLBACK_CODES = new Set(["be", "jv", "lb", "tg"]);

export function createWorldservaTranslationHandler({
  apiKey = process.env.AZURE_TRANSLATOR_KEY,
  region = process.env.AZURE_TRANSLATOR_REGION,
  endpoint = process.env.AZURE_TRANSLATOR_ENDPOINT || "https://api.cognitive.microsofttranslator.com",
  fetchImpl = fetch
} = {}) {
  return async function handleWorldservaTranslation(req, res, readJson, send) {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname !== "/api/v1/worldserva/translate") return false;
    if (req.method !== "POST") return send(res, 405, { ok: false, error: "Method not allowed." });

    try {
      const body = await readJson(req, 12_000);
      const sourceText = typeof body.q === "string" ? body.q : "";
      const targetInput = typeof body.target === "string" ? body.target : "";
      if (!sourceText.trim() || sourceText.length > MAX_TEXT_CHARS) {
        return send(res, 400, { ok: false, error: "Text must contain 1–5000 characters." });
      }
      if (!/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(targetInput)) {
        return send(res, 400, { ok: false, error: "A valid target language code is required." });
      }

      if (MYMEMORY_FALLBACK_CODES.has(targetInput)) {
        const memoryUrl = new URL("/get", "https://api.mymemory.translated.net");
        memoryUrl.searchParams.set("q", sourceText);
        memoryUrl.searchParams.set("langpair", "en|" + targetInput);
        const memoryResponse = await fetchImpl(memoryUrl, {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(10_000)
        });
        const memoryPayload = await memoryResponse.json().catch(() => null);
        const memoryText = memoryPayload?.responseData?.translatedText;
        if (!memoryResponse.ok || memoryPayload?.responseStatus !== 200 || memoryPayload?.quotaFinished === true ||
            typeof memoryText !== "string" || !memoryText.trim() || memoryText.trim() === sourceText.trim()) {
          return send(res, 503, { ok: false, error: "This language's backup translation service is unavailable or has reached its daily free limit." });
        }
        return send(res, 200, { ok: true, translatedText: memoryText.trim() });
      }

      const safeKey = String(apiKey || "").trim();
      const safeRegion = String(region || "").trim();
      if (!safeKey || !safeRegion) {
        return send(res, 503, { ok: false, error: "The main translation service is not configured yet." });
      }

      const target = AZURE_CODE_ALIASES[targetInput] || targetInput;
      const apiUrl = new URL("/translate", endpoint);
      apiUrl.searchParams.set("api-version", "3.0");
      apiUrl.searchParams.set("from", "en");
      apiUrl.searchParams.set("to", target);

      const upstream = await fetchImpl(apiUrl, {
        method: "POST",
        headers: {
          "Ocp-Apim-Subscription-Key": safeKey,
          "Ocp-Apim-Subscription-Region": safeRegion,
          "Content-Type": "application/json"
        },
        body: JSON.stringify([{ Text: sourceText }]),
        signal: AbortSignal.timeout(12_000)
      });
      const payload = await upstream.json().catch(() => null);
      if (!upstream.ok) {
        const message = payload?.error?.message || "The translation provider rejected the request.";
        console.error("[WORLDSERVA translation] Provider error:", upstream.status, String(message).slice(0, 240));
        return send(res, upstream.status === 429 ? 429 : 502, {
          ok: false,
          error: upstream.status === 429 ? "The translation service is busy. Please retry shortly." : "The translation provider could not translate this text."
        });
      }

      const translatedText = payload?.[0]?.translations?.[0]?.text;
      if (typeof translatedText !== "string" || !translatedText.trim()) {
        return send(res, 502, { ok: false, error: "The translation provider returned an empty result." });
      }
      return send(res, 200, { ok: true, translatedText });
    } catch (error) {
      console.error("[WORLDSERVA translation] Request failed:", error?.name || "Error", error?.message || "Unknown error");
      return send(res, error.statusCode || (error.name === "TimeoutError" ? 504 : 502), {
        ok: false,
        error: error.name === "TimeoutError" ? "Translation timed out. Please retry." : "Unable to complete translation right now."
      });
    }
  };
}
