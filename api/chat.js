const { BASE, MAX_TOKENS_CAP, cors, sendJson, accessOk, rateOk, chatStarted, chatEnded, upstream, hintFor, readJsonBody, configError } = require("../lib/proxy");

module.exports = async (req, res) => {
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); return res.end(); }
  if (req.method !== "POST") return sendJson(res, 405, { error: "POST chahiye." });
  if (!accessOk(req)) return sendJson(res, 401, { error: "Access token galat hai.", hint: "Settings me sahi CHAT_ACCESS_TOKEN dalo." });
  if (!rateOk(req)) return sendJson(res, 429, { error: "Bahut zyada requests ho gayi hain.", hint: "Ek minute ruk kar dobara try karo. Ye public fair-use limit hai taaki sabko mauka mile." });
  if (configError(res)) return;

  const body = await readJsonBody(req);
  if (!body) return sendJson(res, 400, { error: "Body JSON nahi hai, ya 4.5 MB se badi hai." });
  if (!body.model || !Array.isArray(body.messages) || body.messages.length === 0)
    return sendJson(res, 400, { error: "model aur messages[] dono chahiye." });

  if (!chatStarted()) return sendJson(res, 429, { error: "Abhi server busy hai.", hint: "Kuch seconds ruk kar dobara bhejo." });

  const payload = {
    model: body.model,
    messages: body.messages,
    temperature: typeof body.temperature === "number" ? body.temperature : 0.7,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (typeof body.max_tokens === "number" && body.max_tokens > 0) payload.max_tokens = Math.min(body.max_tokens, MAX_TOKENS_CAP);

  try {
    const r = await upstream("/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!r.ok) {
      const text = await r.text();
      return sendJson(res, r.status, { error: "Chat request fail hua.", upstreamStatus: r.status, hint: hintFor(r.status, text), body: text.slice(0, 800) });
    }
    cors(res);
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    const reader = r.body.getReader();
    req.on("close", () => { try { reader.cancel(); } catch (_) {} });
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (e) {
    if (!res.headersSent) sendJson(res, 502, { error: "API server tak request nahi gayi.", hint: "AI server tak connection nahi ban paya. Thodi der baad dobara try karo.", detail: String((e && e.message) || e) });
    else res.end();
  } finally {
    chatEnded();
  }
};
