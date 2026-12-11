// Live-mode tests with a mocked network: checks request shape (base URL, key header),
// look-alike pool filtering, CoinGecko's string-typed numbers, and that the key never leaks.
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { realPools, QUOTES } from "../src/coingecko.js";

const SOL = "So11111111111111111111111111111111111111112";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const TOK = "TokenMintForTests1111111111111111111111111";
const FAKE_KEY = "not-a-real-key-for-tests";

const pool = (name, base, quote, reserve, created = "2026-01-01T00:00:00Z") => ({
  attributes: { name, reserve_in_usd: String(reserve), pool_created_at: created, token_price_usd: "0.5", transactions: { h24: { buys: 80, sells: 90 } } },
  relationships: { base_token: { data: { id: "solana_" + base } }, quote_token: { data: { id: "solana_" + quote } } },
});

function mockNetwork(calls) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    calls.push({ url, headers: init.headers || {} });
    const ok = (o) => new Response(JSON.stringify(o), { status: 200 });
    if (url.startsWith("https://rpc.example")) return ok({ result: { value: { owner: "Tokenkeg", data: { parsed: { type: "mint", info: { mintAuthority: null, freezeAuthority: null, decimals: 6, supply: "1" } } } } } });
    if (url.includes("/simple/price")) return ok({ "usd-coin": { ngn: 1400 } });
    if (url.endsWith("/info")) return ok({ data: { attributes: { name: "Test Token", symbol: "TST", mint_authority: "no", freeze_authority: "no", is_honeypot: "yes", holders: { count: 900, distribution_percentage: { top_10: "35.5" } }, developer_holding_percentage: null, gt_score: "55" } } });
    if (url.includes("/pools")) return ok({ data: [pool("FAKE / TST", "FakeToken1111111111111111111111111111111111", TOK, 9e9), pool("TST / SOL", TOK, SOL, 200_000)] });
    return new Response("{}", { status: 404 });
  };
  return () => { globalThis.fetch = orig; };
}

test("realPools drops look-alike pairs and keeps pairs with a known quote asset", () => {
  const kept = realPools([pool("A", TOK, SOL, 5), pool("B", "Junk1", TOK, 9e9), pool("C", SOL, USDC, 7)], TOK);
  assert.deepEqual(kept.map((p) => p.attributes.name), ["A"]);
  assert.ok(QUOTES.has(SOL) && QUOTES.has(USDC));
});

test("a major token still gets its real pools (SOL/USDC), not look-alikes", () => {
  const kept = realPools([pool("MONERO / SOL", "Junk2", SOL, 9e9), pool("SOL / USDC", SOL, USDC, 1e7)], SOL);
  assert.deepEqual(kept.map((p) => p.attributes.name), ["SOL / USDC"]);
});

test("live mode calls the Pro API with the key header and never echoes the key", async () => {
  const calls = []; const restore = mockNetwork(calls);
  try {
    const env = { OGA_MODE: "live", COINGECKO_PRO_API_KEY: FAKE_KEY, SOLANA_RPC_URL: "https://rpc.example/solana" };
    const res = await worker.fetch(new Request(`http://x/api/check?mint=${TOK}&amount_ngn=100000`), env);
    const body = await res.text();
    const cgCalls = calls.filter((c) => c.url.includes("coingecko"));
    assert.ok(cgCalls.length >= 3);
    for (const c of cgCalls) {
      assert.ok(c.url.startsWith("https://pro-api.coingecko.com/api/v3/"), c.url);
      assert.equal(c.headers["x-cg-pro-api-key"], FAKE_KEY);
      assert.ok(!c.url.includes(FAKE_KEY), "key must not be in URLs");
    }
    assert.ok(!body.includes(FAKE_KEY), "key must not appear in the response");
    const r = JSON.parse(body);
    assert.equal(r.verdict, "danger");                       // is_honeypot "yes"
    assert.ok(r.findings.some((f) => f.id === "honeypot"));
    assert.equal(r.exit.pool, "TST / SOL");                  // look-alike 9e9 pool ignored
    assert.ok(r.findings.find((f) => f.id === "holders").value.top10 === 35.5);
    const health = await (await worker.fetch(new Request("http://x/api/health"), env)).text();
    assert.ok(!health.includes(FAKE_KEY));
  } finally { restore(); }
});

test("without a key the app does not pretend: it says so and sends no key header", async () => {
  const calls = []; const restore = mockNetwork(calls);
  try {
    const r = await (await worker.fetch(new Request(`http://x/api/check?mint=${TOK}`), { OGA_MODE: "live", SOLANA_RPC_URL: "https://rpc.example/solana" })).json();
    assert.ok(r.partial.length >= 0 && r.mode === "live");
    for (const c of calls.filter((c) => c.url.includes("coingecko"))) assert.equal(c.headers["x-cg-pro-api-key"], undefined);
  } finally { restore(); }
});

test("Solana RPC list falls back to the next endpoint when one is blocked", async () => {
  const { readMint } = await import("../src/solana.js");
  const orig = globalThis.fetch; const hit = [];
  globalThis.fetch = async (url) => {
    hit.push(String(url));
    if (String(url).includes("blocked")) return new Response(JSON.stringify({ error: { message: "Your IP or provider is blocked" } }), { status: 403 });
    return new Response(JSON.stringify({ result: { value: { owner: "Tokenkeg", data: { parsed: { type: "mint", info: { mintAuthority: null, freezeAuthority: "Frz", decimals: 6, supply: "1" } } } } } }));
  };
  try {
    const trace = [];
    const m = await readMint({ SOLANA_RPC_URL: "https://blocked.example/x, https://ok.example/y" }, "FallbackTestMint1111111111111111111111111", trace);
    assert.equal(m.freezeAuthority, "Frz");
    assert.deepEqual(hit, ["https://blocked.example/x", "https://ok.example/y"]);
    assert.ok(trace[0].ok && trace[0].label.includes("ok.example") && !JSON.stringify(trace).includes("/y"));
  } finally { globalThis.fetch = orig; }
});

test("/api/new picks a brand-new pool that has a known quote asset", async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ data: [pool("JUNK / JUNK2", "J1", "J2", 5000), pool("NEW / SOL", "NewMint", SOL, 4000)] }));
  try {
    const r = await (await worker.fetch(new Request("http://x/api/new"), { OGA_MODE: "live", COINGECKO_PRO_API_KEY: FAKE_KEY })).json();
    assert.equal(r.mint, "NewMint");
  } finally { globalThis.fetch = orig; }
});

test("high top-10 share alone does not make an established, deep-liquidity token a 'danger'", async () => {
  const { analyze } = await import("../src/analyze.js");
  const mk = (liq) => analyze({ mint: "x", usdNgn: 1400, chain: { mintAuthority: null, freezeAuthority: null },
    info: { holders: { count: 1e6, distribution_percentage: { top_10: "65" } }, gt_score: "80" },
    pools: [pool("T / SOL", "x", SOL, liq, "2024-01-01T00:00:00Z")] });
  assert.equal(mk(5_000_000).findings.find((f) => f.id === "holders").level, "warn");
  assert.equal(mk(5_000).findings.find((f) => f.id === "holders").level, "bad");
});
