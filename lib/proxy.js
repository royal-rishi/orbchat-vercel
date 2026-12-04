// Shared helpers for the Vercel API routes (OrbChat / CLI Proxy Chat v2.1 port).
// The API key lives ONLY in Vercel environment variables (server-side).
// It is never sent to the browser.
//
// Required env vars (Vercel → Project → Settings → Environment Variables):
//   CLI_PROXY_BASE_URL   e.g. https://api-tunnel.example.com/v1  (your CLIProxyAPI public URL)
//   CLI_PROXY_API_KEY    your rotated CLIProxyAPI key
// Optional:
//   CHAT_ACCESS_TOKEN    lock /api/* behind a token (leave empty for public mode)
//   PUBLIC_MODE          "1" for public launch
//   RATE_LIMIT_PER_MIN   default 20 (best-effort per instance on Vercel)
//   MAX_CONCURRENT       default 5  (best-effort per instance on Vercel)
//   MAX_TOKENS_CAP       default 8192 (use 2048 for public launch)

const BASE = (process.env.CLI_PROXY_BASE_URL || "").replace(/\/+$/, "");
const API_KEY = process.env.CLI_PROXY_API_KEY || "";
const ACCESS_TOKEN = process.env.CHAT_ACCESS_TOKEN || "";
const PUBLIC_MODE = /^(1|true|yes)$/i.test(process.env.PUBLIC_MODE || "");
const RATE_LIMIT_PER_MIN = Math.max(1, Number(process.env.RATE_LIMIT_PER_MIN || 20));
const MAX_CONCURRENT = Math.max(1, Number(process.env.MAX_CONCURRENT || 5));
const MAX_TOKENS_CAP = Math.max(64, Number(process.env.MAX_TOKENS_CAP || 8192));

function upstreamMessage(bodyText) {
  const body = (bodyText || "").trim();
  if (!body) return "";
  try {
    const j = JSON.parse(body);
    const m = (j && j.error && (j.error.message || j.error)) || j.message || "";
    if (typeof m === "string" && m.trim()) return m.trim().slice(0, 300);
  } catch (_) {}
  return body.slice(0, 200);
}

function hintFor(status, bodyText) {
  const body = (bodyText || "").trim();
  const up = upstreamMessage(bodyText);
  const tail = up ? " Upstream bola: " + up : "";
  if (status === 403 && body === "Your request was blocked.")
    return "Cloudflare edge block: request upstream server tak pahuncha hi nahi." + tail;
  if (status === 401 || status === 403)
    return "Auth reject hua: API key galat ya expired ho sakti hai." + tail;
  if (status === 404)
    return "Endpoint ya model nahi mila. Base URL ke end me /v1 aur model id check karo." + tail;
  if (status === 429)
    return "Upstream rate/quota limit lagi hai. Thodi der ruk kar dobara try karo." + tail;
  if ([502, 503, 504, 530].includes(status))
    return "AI server abhi jawab nahi de pa raha (server-side account/quota ya provider issue ho sakta hai). Thodi der baad dobara try karo." + tail;
  return "Upstream se unexpected response aaya." + tail;
}

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-access-token");
}

function sendJson(res, status, obj) {
  const data = JSON.stringify(obj);
  cors(res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(data) });
  res.end(data);
}

function accessOk(req) {
  if (!ACCESS_TOKEN) return true;
  const given = req.headers["x-access-token"] || "";
  return given.length === ACCESS_TOKEN.length && given === ACCESS_TOKEN;
}

// Best-effort in-memory guards. On Vercel each function instance has its own
// memory, so these limits are approximate. For strict limits add Upstash Redis.
const hits = new Map();
let activeChats = 0;

function clientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (xff) return String(xff).split(",")[0].trim();
  const real = req.headers["x-real-ip"];
  if (real) return String(real).trim();
  return "unknown";
}

function rateOk(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= RATE_LIMIT_PER_MIN) { hits.set(ip, arr); return false; }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] >= 60000) hits.delete(k);
  }
  return true;
}

function chatStarted() {
  if (activeChats >= MAX_CONCURRENT) return false;
  activeChats++;
  return true;
}

function chatEnded() {
  activeChats = Math.max(0, activeChats - 1);
}

async function upstream(pathname, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 280000);
  try {
    return await fetch(BASE + pathname, {
      ...options,
      signal: ctrl.signal,
      headers: {
        Authorization: "Bearer " + API_KEY,
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) {
    try { return JSON.parse(req.body); } catch (_) { return null; }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4_400_000) return null; // Vercel request body limit is 4.5 MB
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (_) { return null; }
}

function configError(res) {
  if (!BASE) return sendJson(res, 500, { error: "CLI_PROXY_BASE_URL set nahi hai.", hint: "Vercel env vars me upstream URL dalo, jaise https://tumhara-tunnel/v1" }), true;
  if (!API_KEY) return sendJson(res, 500, { error: "CLI_PROXY_API_KEY set nahi hai.", hint: "Vercel env vars me nayi rotated key dalo." }), true;
  return false;
}

module.exports = {
  BASE, API_KEY, ACCESS_TOKEN, PUBLIC_MODE, RATE_LIMIT_PER_MIN, MAX_CONCURRENT, MAX_TOKENS_CAP,
  hintFor, cors, sendJson, accessOk, rateOk, chatStarted, chatEnded, upstream, readJsonBody, configError,
};
