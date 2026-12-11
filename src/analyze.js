// Pure scoring logic: no network, fully unit-tested.
// Input: normalised facts. Output: findings (each with its data source) + verdict + exit cost in naira.
// No LLM is involved: every sentence is a template filled with numbers from the data.

const AMM_FEE = 0.0025; // assumed 0.25% swap fee when the pool's real fee is unknown. Shown in the UI.

export function ngn(n) {
  if (n == null || !isFinite(n)) return "n/a";
  return "₦" + Math.round(n).toLocaleString("en-NG");
}
const pct = (n, d = 1) => (n == null ? "n/a" : n.toFixed(d) + "%");
const num = (x) => (x == null || x === "" ? null : Number(x));

/** Constant-product approximation of the cost to sell `usd` worth into a pool with `reserveUsd` total liquidity. */
export function exitCost(usd, reserveUsd) {
  if (!reserveUsd || reserveUsd <= 0) return null;
  const side = reserveUsd / 2;                // token side of a 50/50 pool, in USD
  const impact = usd / (side + usd);          // price impact of selling `usd` into the token side
  const lossFrac = 1 - (1 - impact) * (1 - AMM_FEE);
  return { impact, lossFrac, lossUsd: usd * lossFrac };
}

export function analyze({ mint, info, pools, chain, usdNgn, amountNgn = 50000, now = Date.now(), listed = null }) {
  const findings = [];
  const add = (f) => findings.push(f);
  const amountUsd = usdNgn ? amountNgn / usdNgn : null;

  // --- Authorities: chain is the source of truth, CoinGecko is the cross-check
  const STABLE_MINTS = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB"]); // USDC, USDT, PYUSD, USD1
  const stable = STABLE_MINTS.has(mint) || (info?.categories || []).some((c) => /stablecoin/i.test(c));
  if (chain && !chain.notFound && !chain.notMint && chain.mintAuthority !== undefined) {
    const open = chain.mintAuthority !== null;
    add({ id: "mint", source: "Solana RPC", level: open ? (stable ? "ok" : "bad") : "ok", value: open ? (stable ? "issuer" : "open") : "renounced" });
    const fz = chain.freezeAuthority !== null;
    add({ id: "freeze", source: "Solana RPC", level: fz ? (stable ? "ok" : "warn") : "ok", value: fz ? (stable ? "issuer" : "set") : "none" });
    if (info?.mint_authority) {
      const cgOpen = info.mint_authority === "yes";
      if (cgOpen !== open) add({ id: "mismatch", source: "Solana RPC vs CoinGecko", level: "warn", value: `${open ? "open" : "renounced"} on-chain vs ${info.mint_authority} on CoinGecko` });
    }
  } else if (info?.mint_authority) {
    add({ id: "mint", source: "CoinGecko API", level: info.mint_authority === "yes" ? "bad" : "ok", value: info.mint_authority === "yes" ? "open" : "renounced" });
    add({ id: "freeze", source: "CoinGecko API", level: info.freeze_authority === "yes" ? "warn" : "ok", value: info.freeze_authority === "yes" ? "set" : "none" });
  } else add({ id: "mint", source: "none", level: "unknown", value: "unavailable" });

  // --- Liquidity & exit cost (CoinGecko pools)
  const ps = (pools || []).map((p) => p.attributes).filter(Boolean);
  const totalLiq = ps.reduce((s, p) => s + (num(p.reserve_in_usd) || 0), 0);
  const topPool = ps.slice().sort((a, b) => num(b.reserve_in_usd) - num(a.reserve_in_usd))[0];
  let exit = null;
  if (ps.length) {
    add({ id: "liquidity", source: "CoinGecko API", level: totalLiq < 25_000 ? "bad" : totalLiq < 250_000 ? "warn" : "ok", value: totalLiq, valueNgn: usdNgn ? totalLiq * usdNgn : null });
    if (amountUsd != null && topPool) {
      const e = exitCost(amountUsd, num(topPool.reserve_in_usd));
      if (e) {
        exit = { amountNgn, lossNgn: usdNgn ? e.lossUsd * usdNgn : null, lossPct: e.lossFrac * 100, impactPct: e.impact * 100, pool: topPool.name, assumedFeePct: AMM_FEE * 100 };
        add({ id: "exit", source: "CoinGecko API (pool reserves) + estimate", level: e.lossFrac > 0.10 ? "bad" : e.lossFrac > 0.03 ? "warn" : "ok", value: exit });
      }
    }
    // age of oldest pool
    const created = ps.map((p) => Date.parse(p.pool_created_at)).filter(Boolean);
    if (created.length) {
      const ageDays = (now - Math.min(...created)) / 86400e3;
      add({ id: "age", source: "CoinGecko API", level: ageDays < 3 ? "bad" : ageDays < 14 ? "warn" : "ok", value: ageDays });
    }
    // 24h buys vs sells on top pool
    const t = topPool?.transactions?.h24;
    if (t && t.buys + t.sells >= 50 && !stable) {
      const sellShare = t.sells / (t.buys + t.sells);
      add({ id: "sells", source: "CoinGecko API", level: sellShare > 0.7 ? "warn" : "ok", value: { buys: t.buys, sells: t.sells, sellShare } });
    }
  } else add({ id: "liquidity", source: "none", level: "unknown", value: "unavailable" });

  // --- Holders (CoinGecko token info)
  const top10 = num(info?.holders?.distribution_percentage?.top_10);
  // An established token with deep liquidity can have a high top-10 share (exchange and treasury wallets), so that alone is amber, not red.
  const established = findings.some((f) => f.id === "liquidity" && f.level === "ok") && findings.some((f) => f.id === "age" && f.level === "ok");
  if (top10 != null) add({ id: "holders", source: "CoinGecko API", level: top10 > 60 ? (established ? "warn" : "bad") : top10 > 40 ? "warn" : "ok", value: { top10, count: info.holders.count } });
  const dev = num(info?.developer_holding_percentage);
  if (dev != null) add({ id: "dev", source: "CoinGecko API", level: dev > 20 ? "bad" : dev > 10 ? "warn" : "ok", value: dev });
  if (info?.is_honeypot === true || info?.is_honeypot === "yes") add({ id: "honeypot", source: "CoinGecko API", level: "bad", value: true });
  if (info?.gt_score != null) add({ id: "gt", source: "CoinGecko API", level: info.gt_score < 30 ? "bad" : info.gt_score < 50 ? "warn" : "ok", value: info.gt_score });

  const bad = findings.filter((f) => f.level === "bad").length;
  const warn = findings.filter((f) => f.level === "warn").length;
  const known = findings.filter((f) => f.level !== "unknown").length;
  let verdict = bad ? "danger" : warn >= 2 ? "careful" : "ok";
  if (known < 3) verdict = "unknown";

  const priceUsd = num(topPool?.token_price_usd) ?? listed?.priceUsd ?? null;
  return {
    mint, verdict, counts: { bad, warn, ok: findings.filter((f) => f.level === "ok").length },
    token: { name: info?.name ?? listed?.name ?? null, symbol: info?.symbol ?? listed?.symbol ?? null,
      priceUsd, priceNgn: priceUsd && usdNgn ? priceUsd * usdNgn : null, gtVerified: info?.gt_verified ?? null },
    usdNgn, amountNgn, exit, findings,
  };
}
