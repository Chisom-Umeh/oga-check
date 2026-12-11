// CoinGecko API client. Core data source of Oga Check.
//  - pro mode  : https://pro-api.coingecko.com/api/v3  + x-cg-pro-api-key  (onchain endpoints need a key)
//  - public    : https://api.coingecko.com/api/v3       (keyless: only /simple/price etc. work)
// Every call is recorded in `trace` so each number on screen can be traced to an endpoint.

const BASES = { pro: "https://pro-api.coingecko.com/api/v3", public: "https://api.coingecko.com/api/v3" };

// CoinGecko's onchain pool list also contains look-alike pairs (a worthless token paired with
// a major one, showing billions in "reserves"). We only trust pools where the other side of
// the pair is a well-known quote asset, so liquidity and exit cost are not inflated by them.
export const QUOTES = new Set([
  "So11111111111111111111111111111111111111112",   // wSOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",  // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",  // USDT
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB",   // USD1
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",  // PYUSD
  "pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn",   // PUMP (quote of pump.fun launch pools)
]);
export function realPools(pools, mint) {
  const id = (p, side) => p.relationships?.[side]?.data?.id?.replace(/^solana_/, "");
  return (pools || []).filter((p) => {
    const b = id(p, "base_token"), q = id(p, "quote_token");
    const other = b === mint ? q : q === mint ? b : null;
    return other && other !== mint && QUOTES.has(other);
  });
}

export function makeCG(env, trace) {
  const key = env.COINGECKO_PRO_API_KEY || env.COINGECKO_API_KEY || "";
  const base = key && env.COINGECKO_BASE !== "public" ? BASES.pro : BASES.public;
  const headers = key ? { "x-cg-pro-api-key": key, accept: "application/json" } : { accept: "application/json" };

  async function get(path, label) {
    const t0 = Date.now();
    const rec = { source: "CoinGecko API", endpoint: path.split("?")[0], label, ok: false, ms: 0 };
    trace.push(rec);
    try {
      const r = await fetch(base + path, { headers, signal: AbortSignal.timeout(9000) });
      rec.status = r.status; rec.ms = Date.now() - t0;
      if (!r.ok) { rec.error = r.status === 401 ? "needs API key" : "HTTP " + r.status; return null; }
      rec.ok = true;
      return await r.json();
    } catch (e) { rec.error = String(e.message || e); rec.ms = Date.now() - t0; return null; }
  }

  return {
    hasKey: !!key,
    // USD -> NGN using USDC's NGN price (works keyless)
    async usdNgn() {
      const j = await get("/simple/price?ids=usd-coin&vs_currencies=ngn", "USD→NGN rate (USDC/NGN)");
      return j?.["usd-coin"]?.ngn ?? null;
    },
    async tokenInfo(mint) {
      const j = await get(`/onchain/networks/solana/tokens/${mint}/info`, "Token info, holders, authorities");
      return j?.data?.attributes ?? null;
    },
    async topPools(mint) {
      const j = await get(`/onchain/networks/solana/tokens/${mint}/pools?include=dex&page=1`, "Top pools: liquidity, volume, age");
      if (!j?.data) return null;
      return realPools(j.data, mint);
    },
    // Pools created in the last few minutes on Solana (for the "check a brand-new token" button)
    async newPools() {
      const j = await get("/onchain/networks/solana/new_pools?page=1", "Newest Solana pools");
      if (!j?.data) return null;
      return j.data.map((p) => {
        const b = p.relationships?.base_token?.data?.id?.replace(/^solana_/, ""), q = p.relationships?.quote_token?.data?.id?.replace(/^solana_/, "");
        return { mint: b, quote: q, name: p.attributes?.name, reserveUsd: Number(p.attributes?.reserve_in_usd) || 0, created: p.attributes?.pool_created_at };
      }).filter((x) => x.mint && QUOTES.has(x.quote) && x.reserveUsd > 0);
    },
    // keyless fallback: spot price + 24h volume for listed coins
    async coinByContract(mint) {
      const j = await get(`/coins/solana/contract/${mint}`, "Listed-coin market data (keyless fallback)");
      if (!j?.market_data) return null;
      return { name: j.name, symbol: (j.symbol || "").toUpperCase(), priceUsd: j.market_data.current_price?.usd,
        volume24hUsd: j.market_data.total_volume?.usd, marketCapUsd: j.market_data.market_cap?.usd };
    },
  };
}
