# Oga Check: 3-minute demo script (target 2:30)

Record in YouTube (unlisted is fine, must be viewable by link) or Loom. Show screen + voice-over. Keep under 3:00.

**0:00 – 0:20  The problem**
"In Nigeria, a lot of first-time crypto buyers lose money on tokens they cannot sell. The scanners show dollars and jargon. I built Oga Check: paste a Solana token, get a verdict in plain English or Pidgin, and see what exit would cost you in naira."

**0:20 – 0:50  A bad token**
Open the app. Click the "DemoRug" sample (or, once live, a real new low-liquidity token). Point at: red verdict "Don't touch it"; "creator can still print new tokens"; pools only a few thousand dollars; 20 hours old; top 10 wallets hold 79%.
Say: "Each line says where it came from: Solana RPC reads the mint straight from the chain, CoinGecko supplies pools, holders and the naira rate."

**0:50 – 1:25  Toggle to Pidgin**
Click "Pidgin". Read one line aloud: "Di creator fit still print more of dis token."
"Same facts, same numbers, written the way my readers talk. No AI makes anything up; every sentence is a template filled from data."

**1:25 – 2:00  The naira number**
Switch to the thin-liquidity sample. Change the amount from ₦50,000 to ₦500,000. The exit loss jumps. "Put in half a million and sell back, you lose this much. That's the number I wanted."

**2:00 – 2:25  A good token and a stablecoin**
Check wSOL (or a real established token): green. Then USDC: the app explains the issuer can freeze and mint, "normal for a stablecoin", instead of screaming scam.

**2:25 – 2:50  How it is built**
Open "Where every number came from". "Cloudflare Worker, zero dependencies. CoinGecko API: naira rate, token info, pools. Solana RPC: mint and freeze authority. If the chain and CoinGecko disagree, it warns. Repo is public, README has the setup."

**2:50 – 3:00  Close**
"Oga Check: know before you buy. Data by CoinGecko API."

**Before recording (live version):** set `OGA_MODE=live` with the hackathon key, pick 2 real tokens you have verified yourself (one very new/thin, one established) and say only what the screen shows. Do not show the API key or .env.
