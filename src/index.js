// Oga Check: Cloudflare Worker entry (also run by dev-server.mjs on plain Node).
import { makeCG } from "./coingecko.js";
import { readMint, isSolanaAddress } from "./solana.js";
import { analyze } from "./analyze.js";
import { VERDICT, TITLES, sentence, DISCLAIMER } from "./copy.js";
import { FIXTURES, SAMPLES, MOCK_USD_NGN } from "./fixtures.js";
import { page } from "./ui.js";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj, null, 2), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=30" } });

// Real, long-lived Solana tokens judges can try right away (live mode).
const LIVE_SAMPLES = [
  { mint: "So11111111111111111111111111111111111111112", label: "Wrapped SOL" },
  { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", label: "USDC (stablecoin)" },
  { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", label: "Bonk (memecoin)" },
];

const cache = new Map(); // tiny per-isolate cache so the demo does not hammer rate limits
const TTL = 60_000;

export async function check(env, mint, amountNgn) {
  const mode = (env.OGA_MODE || "mock") === "live" ? "live" : "mock";
  const trace = [];
  let info, pools, chain, usdNgn, listed = null, partial = [];

  if (mode === "mock") {
    const fx = FIXTURES[mint];
    if (!fx) return { error: "mock_unknown", message: "Mock mode only knows the sample tokens. Set OGA_MODE=live to check any Solana token.", samples: SAMPLES };
    info = fx.info; pools = fx.pools; chain = fx.mint; usdNgn = MOCK_USD_NGN;
    trace.push({ source: "MOCK", endpoint: "built-in fixtures", label: "Demo data, not live", ok: true });
  } else {
    const cg = makeCG(env, trace);
    [chain, usdNgn, info, pools] = await Promise.all([readMint(env, mint, trace), cg.usdNgn(), cg.tokenInfo(mint), cg.topPools(mint)]);
    if (chain?.notFound) return { error: "not_found", message: "That address does not exist on Solana mainnet." };
    if (chain?.notMint) return { error: "not_a_mint", message: "That address is not a token mint. Paste the token's mint address, not a wallet." };
    if (!info || !pools) {
      partial.push(cg.hasKey ? "CoinGecko onchain data was unavailable for this token." : "No CoinGecko API key set: onchain endpoints (holders, pools) are skipped. Add COINGECKO_PRO_API_KEY for the full check.");
      listed = await cg.coinByContract(mint);
    }
  }
  const result = analyze({ mint, info, pools, chain, usdNgn, amountNgn, listed });
  result.mode = mode; result.partial = partial; result.trace = trace;
  result.view = {};
  for (const lang of ["en", "pcm"]) {
    result.view[lang] = {
      verdict: VERDICT[result.verdict][lang], emoji: VERDICT[result.verdict].emoji, disclaimer: DISCLAIMER[lang],
      lines: result.findings.map((f) => ({ id: f.id, level: f.level, title: TITLES[f.id]?.[lang] ?? f.id, text: sentence(f, lang), source: f.source })),
    };
  }
  return result;
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (url.pathname === "/") return new Response(page(), { headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/api/health") return json({ ok: true, mode: env.OGA_MODE || "mock", coingeckoKey: !!(env.COINGECKO_PRO_API_KEY || env.COINGECKO_PRO_API_KEY) });
    if (url.pathname === "/api/samples") return json({ mode: env.OGA_MODE || "mock", samples: (env.OGA_MODE || "mock") === "live" ? LIVE_SAMPLES : SAMPLES });
    if (url.pathname === "/api/new") {
      if ((env.OGA_MODE || "mock") !== "live") return json({ error: "live_only", message: "Needs live mode." }, 404);
      const trace = [];
      const list = await makeCG(env, trace).newPools();
      if (!list?.length) return json({ error: "unavailable", message: "Could not load new pools right now." }, 502);
      const pick = list.find((x) => x.reserveUsd >= 1000) || list[0];
      return new Response(JSON.stringify(pick), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    if (url.pathname === "/api/check") {
      const mint = (url.searchParams.get("mint") || "").trim();
      const amount = Math.min(Math.max(Number(url.searchParams.get("amount_ngn")) || 50000, 1000), 100_000_000);
      if (!isSolanaAddress(mint)) return json({ error: "bad_address", message: "That does not look like a Solana token address (32-44 base58 characters)." }, 400);
      const k = `${mint}:${amount}:${env.OGA_MODE}`;
      const hit = cache.get(k);
      if (hit && Date.now() - hit.t < TTL) return json(hit.v);
      const r = await check(env, mint, amount);
      if (r.error) return json(r, r.error === "mock_unknown" ? 404 : 422);
      cache.set(k, { t: Date.now(), v: r });
      return json(r);
    }
    return json({ error: "not_found" }, 404);
  },
};
