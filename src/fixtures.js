// MOCK DATA ONLY. Shapes follow the CoinGecko onchain docs (token info + top pools) and Solana
// getAccountInfo(jsonParsed). Values are invented for demo; addresses of the "demo" tokens are fake.
// In the UI, mock results are always labelled DEMO DATA.

export const MOCK_USD_NGN = 1365; // roughly USDC/NGN on 9 Dec 2026 (public CoinGecko simple/price)

const pool = (name, reserve, vol24, created, buys, sells, price, ch24) => ({
  id: "solana_" + name.replace(/\W/g, ""),
  type: "pool",
  attributes: {
    name, address: "MockPool" + name.replace(/\W/g, ""), pool_created_at: created,
    token_price_usd: String(price), reserve_in_usd: String(reserve),
    volume_usd: { h24: String(vol24) }, price_change_percentage: { h24: String(ch24) },
    transactions: { h24: { buys, sells, buyers: Math.round(buys * .6), sellers: Math.round(sells * .6) } },
  },
  relationships: { dex: { data: { id: "raydium" } } },
});

export const FIXTURES = {
  So11111111111111111111111111111111111111112: {
    label: "Wrapped SOL (sample)",
    info: { name: "Wrapped SOL", symbol: "SOL", decimals: 9, gt_score: 96, gt_verified: true,
      holders: { count: 2300000, distribution_percentage: { top_10: "21.4", "11_20": "6.1", "21_40": "7.2", rest: "65.3" } },
      mint_authority: "no", freeze_authority: "no", is_honeypot: false, developer_holding_percentage: null },
    pools: [pool("SOL / USDC", 41_000_000, 310_000_000, "2022-03-01T00:00:00Z", 52000, 50000, 62.4, 2.8)],
    mint: { mintAuthority: null, freezeAuthority: null, decimals: 9, supply: "0" },
  },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    label: "USDC (sample)",
    info: { name: "USD Coin", symbol: "USDC", decimals: 6, gt_score: 97, gt_verified: true,
      categories: ["Stablecoins"], holders: { count: 4800000, distribution_percentage: { top_10: "38.0", "11_20": "6.0", "21_40": "7.0", rest: "49.0" } },
      mint_authority: "yes", freeze_authority: "yes", is_honeypot: false, developer_holding_percentage: null },
    pools: [pool("USDC / SOL", 41_000_000, 310_000_000, "2022-03-01T00:00:00Z", 52000, 50000, 1.0, 0.0)],
    mint: { mintAuthority: "MockIssuerAuthority111111111111111111111111", freezeAuthority: "MockIssuerFreeze1111111111111111111111111", decimals: 6, supply: "0" },
    note: "Regulated stablecoins keep mint/freeze authority on purpose; Oga Check explains that instead of screaming.",
    stablecoin: true,
  },
  DemoGoodMeme1111111111111111111111111111111: {
    label: "DemoCat (mock memecoin, authorities renounced)",
    info: { name: "Demo Cat", symbol: "DCAT", decimals: 6, gt_score: 71, gt_verified: true,
      holders: { count: 19800, distribution_percentage: { top_10: "29.5", "11_20": "7.0", "21_40": "9.1", rest: "54.4" } },
      mint_authority: "no", freeze_authority: "no", is_honeypot: false, developer_holding_percentage: "4.2" },
    pools: [pool("DCAT / SOL", 2_400_000, 3_900_000, "2026-08-14T10:00:00Z", 8200, 7600, 0.0123, -4.1)],
    mint: { mintAuthority: null, freezeAuthority: null, decimals: 6, supply: "0" },
  },
  DemoRugToken1111111111111111111111111111111: {
    label: "DemoRug (mock: new, thin, dev can mint, whales)",
    info: { name: "Demo Rug", symbol: "RUG", decimals: 6, gt_score: 18, gt_verified: false,
      holders: { count: 212, distribution_percentage: { top_10: "78.6", "11_20": "8.0", "21_40": "6.0", rest: "7.4" } },
      mint_authority: "yes", freeze_authority: "yes", is_honeypot: "unknown", developer_holding_percentage: "31.0" },
    pools: [pool("RUG / SOL", 6_800, 41_000, new Date(Date.now() - 20 * 3600e3).toISOString(), 410, 90, 0.00042, 380)],
    mint: { mintAuthority: "DemoDevWallet11111111111111111111111111111111", freezeAuthority: "DemoDevWallet11111111111111111111111111111111", decimals: 6, supply: "0" },
  },
  DemoThinPond11111111111111111111111111111111: {
    label: "DemoThin (mock: renounced but shallow liquidity)",
    info: { name: "Demo Thin", symbol: "THIN", decimals: 6, gt_score: 44, gt_verified: false,
      holders: { count: 3100, distribution_percentage: { top_10: "41.0", "11_20": "9.0", "21_40": "10.0", rest: "40.0" } },
      mint_authority: "no", freeze_authority: "no", is_honeypot: false, developer_holding_percentage: "6.0" },
    pools: [pool("THIN / USDC", 38_000, 12_000, "2026-10-02T08:00:00Z", 140, 310, 0.0071, -12.5)],
    mint: { mintAuthority: null, freezeAuthority: null, decimals: 6, supply: "0" },
  },
};

export const SAMPLES = Object.entries(FIXTURES).map(([mint, f]) => ({ mint, label: f.label }));
