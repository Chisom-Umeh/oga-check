// Solana JSON-RPC: read the token's mint account straight from the chain.
// Independent of CoinGecko, so we can cross-check authorities.

// SOLANA_RPC_URL may hold several endpoints separated by commas; they are tried in order, because
// free public endpoints sometimes rate-limit or block cloud IPs. Only the host name is ever shown.
export const DEFAULT_RPCS = "https://solana-rpc.publicnode.com,https://solana.api.pocket.network,https://api.mainnet.solana.com,https://api.mainnet-beta.solana.com";

const mintCache = new Map(); // mint authority rarely changes; cache 10 min per isolate to spare the free RPCs
export async function readMint(env, mint, trace) {
  const hit = mintCache.get(mint);
  if (hit && Date.now() - hit.t < 600_000) {
    trace.push({ source: "Solana RPC", endpoint: "getAccountInfo (jsonParsed)", label: "Mint & freeze authority, from chain (cached under 10 min)", ok: true });
    return hit.v;
  }
  const v = await readMintFresh(env, mint, trace);
  if (v && !v.notFound) mintCache.set(mint, { t: Date.now(), v });
  return v;
}

async function readMintFresh(env, mint, trace) {
  const urls = (env.SOLANA_RPC_URL || DEFAULT_RPCS).split(",").map((u) => u.trim()).filter(Boolean);
  const rec = { source: "Solana RPC", endpoint: "getAccountInfo (jsonParsed)", label: "Mint & freeze authority, from chain", ok: false };
  trace.push(rec);
  const t0 = Date.now();
  const errs = [];
  for (const url of urls) {
    let host = "rpc"; try { host = new URL(url).hostname; } catch {}
    try {
      const r = await fetch(url, {
        method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(7000),
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] }),
      });
      rec.status = r.status; rec.ms = Date.now() - t0;
      const j = await r.json();
      if (j.error) { errs.push(host + ": " + j.error.message); rec.error = errs.join(" | "); continue; }
      const v = j.result?.value;
      if (!v) { rec.error = "account not found"; return { notFound: true }; }
      const info = v.data?.parsed?.info;
      if (v.data?.parsed?.type !== "mint" || !info) { rec.error = "not a token mint"; return { notMint: true }; }
      rec.ok = true; delete rec.error; if (errs.length) rec.label += " [fallback after: " + errs.length + " failed]"; rec.label += " (via " + host + ")";
      return { mintAuthority: info.mintAuthority ?? null, freezeAuthority: info.freezeAuthority ?? null,
        decimals: info.decimals, supply: info.supply, program: v.owner };
    } catch (e) { errs.push(host + ": HTTP " + (rec.status || "?") + " " + String(e.message || e)); rec.error = errs.join(" | "); rec.ms = Date.now() - t0; }
  }
  return null;
}

// Solana addresses are base58, 32-44 chars.
export const isSolanaAddress = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "");
