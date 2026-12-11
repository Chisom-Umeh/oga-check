// Solana JSON-RPC: read the token's mint account straight from the chain.
// Independent of CoinGecko, so we can cross-check authorities.

export async function readMint(env, mint, trace) {
  const url = env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  const rec = { source: "Solana RPC", endpoint: "getAccountInfo (jsonParsed)", label: "Mint & freeze authority, from chain", ok: false };
  trace.push(rec);
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(9000),
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] }),
    });
    rec.status = r.status; rec.ms = Date.now() - t0;
    const j = await r.json();
    if (j.error) { rec.error = j.error.message; return null; }
    const v = j.result?.value;
    if (!v) { rec.error = "account not found"; return { notFound: true }; }
    const info = v.data?.parsed?.info;
    if (v.data?.parsed?.type !== "mint" || !info) { rec.error = "not a token mint"; return { notMint: true }; }
    rec.ok = true;
    return { mintAuthority: info.mintAuthority ?? null, freezeAuthority: info.freezeAuthority ?? null,
      decimals: info.decimals, supply: info.supply, program: v.owner };
  } catch (e) { rec.error = String(e.message || e); rec.ms = Date.now() - t0; return null; }
}

// Solana addresses are base58, 32-44 chars.
export const isSolanaAddress = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "");
