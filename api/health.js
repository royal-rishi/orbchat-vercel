const { BASE, API_KEY, ACCESS_TOKEN, PUBLIC_MODE, RATE_LIMIT_PER_MIN, MAX_CONCURRENT, cors, sendJson } = require("../lib/proxy");

module.exports = (req, res) => {
  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); return res.end(); }
  return sendJson(res, 200, {
    ok: true,
    baseConfigured: Boolean(BASE),
    keyConfigured: Boolean(API_KEY),
    accessTokenRequired: Boolean(ACCESS_TOKEN),
    publicMode: PUBLIC_MODE,
    rateLimitPerMin: RATE_LIMIT_PER_MIN,
    maxConcurrent: MAX_CONCURRENT,
    runtime: "vercel",
  });
};
