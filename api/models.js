const { BASE, cors, sendJson, accessOk, upstream, hintFor, configError } = require("../lib/proxy");

module.exports = async (req, res) => {
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); return res.end(); }
  if (req.method !== "GET") return sendJson(res, 405, { error: "GET chahiye." });
  if (!accessOk(req)) return sendJson(res, 401, { error: "Access token galat hai.", hint: "Settings me sahi CHAT_ACCESS_TOKEN dalo." });
  if (configError(res)) return;
  try {
    const r = await upstream("/models");
    const text = await r.text();
    if (!r.ok) return sendJson(res, r.status, { error: "Models fetch fail hua.", upstreamStatus: r.status, hint: hintFor(r.status, text), body: text.slice(0, 500) });
    cors(res);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(text);
  } catch (e) {
    sendJson(res, 502, { error: "API server tak request nahi gayi.", hint: "CLIProxyAPI aur tunnel chal rahe hain? BASE URL sahi hai? " + BASE, detail: String((e && e.message) || e) });
  }
};
