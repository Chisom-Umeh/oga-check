# Oga Check: know before you buy

**Paste a Solana token. Find out, in plain English or Nigerian Pidgin, whether you can get your naira back out.**

Built for the **CoinGecko API × Superteam "Long Tail" Solana hackathon** (Consumer Apps track).

Retail buyers in Nigeria lose money to tokens they cannot sell: new pools, thin liquidity, creators who can still mint, wallets that hold most of the supply. Existing scanners show a wall of numbers in dollars. Oga Check gives one verdict, a short reason for each flag, and the one number a Nigerian buyer actually cares about: **"If I put in ₦50,000 and sell straight back, how much do I lose?"**

> Status: working, deployed at https://oga-check.pulcher.workers.dev. Everything in this repo was written from 1 Dec 2026 onward for this hackathon (no earlier code).

## Run it locally (no key needed)

```bash
git clone <this repo> && cd oga-check
npm test                # 18 tests, no network
npm run dev             # http://localhost:8787 with built-in DEMO data (clearly labelled)
```

Requires Node 20+. There are no npm dependencies.

### Live mode

```bash
cp .env.example .env    # then edit
# COINGECKO_PRO_API_KEY=<your key>   (never commit .env)
# OGA_MODE=live
npm run dev
```

- **With a CoinGecko Analyst/Pro key:** full check (holders, pools, liquidity, age, creator share, trust score).
- **Without a key:** the app still reads the mint from Solana and gets the naira rate from CoinGecko, and tells you plainly that holder/pool data is skipped. It never fakes an all-clear; with too little data the verdict is "Not enough data to judge".

Set `SOLANA_RPC_URL` to one or more comma-separated Solana RPC endpoints (tried in order). Free public endpoints rate-limit, so the app caches mint reads for 10 minutes and falls back to the next endpoint.

### Deploy on Cloudflare Workers

```bash
npx wrangler secret put COINGECKO_PRO_API_KEY   # paste the key when asked; it is never in the repo
npx wrangler deploy
```

Live demo: https://oga-check.pulcher.workers.dev

The Worker (`src/index.js`) is the same code the local server runs.

## How CoinGecko API is used

CoinGecko data is the core of every verdict:

| Part of the screen | Endpoint |
|---|---|
| Naira rate used for every ₦ figure | `GET /simple/price?ids=usd-coin&vs_currencies=ngn` |
| Holders, top-10 concentration, creator share, mint/freeze flags, honeypot flag, GT trust score | `GET /onchain/networks/solana/tokens/{mint}/info` |
| Liquidity, pool age, 24h buys vs sells, token price | `GET /onchain/networks/solana/tokens/{mint}/pools` (look-alike pairs with no known quote asset are ignored, because CoinGecko lists some with inflated reserves) |
| "Check a brand-new token" button | `GET /onchain/networks/solana/new_pools` |
| Fallback spot price for listed coins when no key is set | `GET /coins/solana/contract/{mint}` |

The pool reserves feed a constant-product estimate of the **exit cost in naira** for the amount the user types. Every result includes a "Where every number came from" list showing each call made. No LLM writes the text: each sentence is a template filled with numbers from the data, so nothing is invented.

"Powered by CoinGecko API" and "On-chain data provided by GeckoTerminal" (per CoinGecko's attribution guide) are shown under every result and in the footer.

## How Solana is used

- The token's **mint account is read straight from Solana** with `getAccountInfo` (jsonParsed): mint authority and freeze authority. That is the on-chain source of truth, and it is cross-checked against CoinGecko's flags. If they disagree, the app warns.
- All token, pool and holder data is for **Solana mainnet** (`network = solana`) DEX pools.
- Regulated stablecoins (USDC and similar) keep issuer authorities by design, so the app explains that instead of flagging them as a scam.

## API

- `GET /api/check?mint=<mint>&amount_ngn=50000` returns JSON with the verdict, findings, English and Pidgin text, and the call trace.
- `GET /api/samples`, `GET /api/new` (a freshly created pool to try), `GET /api/health`

## What it does not do

- It is not financial advice and cannot prove a token is safe.
- Exit cost is an estimate (constant-product maths on the biggest pool, with an assumed 0.25% fee).
- Top-10 holder share includes exchange and treasury wallets, and says so.

## Screenshots

| Established token (Wrapped SOL) | Brand-new thin token |
|---|---|
| ![Wrapped SOL check](docs/1-established-token.png) | ![Brand-new token check](docs/2-brand-new-token.png) |

| Same result in Pidgin | Exit cost for a large amount |
|---|---|
| ![Pidgin view](docs/3-pidgin.png) | ![Exit cost](docs/4-exit-cost-large-amount.png) |

## Layout

```
src/index.js       Worker entry + routes
src/coingecko.js   CoinGecko client (Pro key header, pool filtering)
src/solana.js      Solana RPC mint reader
src/analyze.js     scoring + exit cost (pure, tested)
src/copy.js        English / Pidgin templates
src/ui.js          single-page UI
src/fixtures.js    DEMO data for offline use
test/              node:test suite
```

Powered by CoinGecko API. Licence: MIT.
