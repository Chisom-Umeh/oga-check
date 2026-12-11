import test from "node:test";
import assert from "node:assert/strict";
import { exitCost, analyze } from "../src/analyze.js";
import { check } from "../src/index.js";
import { FIXTURES } from "../src/fixtures.js";
import { isSolanaAddress } from "../src/solana.js";
import { page } from "../src/ui.js";

const env = { OGA_MODE: "mock" };

test("exit cost grows with size and shrinks with liquidity", () => {
  const small = exitCost(100, 1_000_000), big = exitCost(100_000, 1_000_000), thin = exitCost(100, 10_000);
  assert.ok(small.lossFrac < big.lossFrac);
  assert.ok(small.lossFrac < thin.lossFrac);
  assert.ok(Math.abs(exitCost(500, 1_000_000).impact - 500 / (500_000 + 500)) < 1e-12);
  assert.equal(exitCost(10, 0), null);
});

test("every fixture mint is a valid Solana-style address", () => {
  for (const m of Object.keys(FIXTURES)) assert.ok(isSolanaAddress(m), m);
});

test("verdicts for the sample tokens", async () => {
  const v = async (m) => (await check(env, m, 50000)).verdict;
  assert.equal(await v("DemoRugToken1111111111111111111111111111111"), "danger");
  assert.equal(await v("DemoGoodMeme1111111111111111111111111111111"), "ok");
  assert.equal(await v("So11111111111111111111111111111111111111112"), "ok");
  assert.notEqual(await v("DemoThinPond11111111111111111111111111111111"), "ok");
});

test("stablecoin issuer authorities are explained, not screamed", async () => {
  const r = await check(env, "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", 50000);
  assert.notEqual(r.verdict, "danger");
  assert.match(r.view.en.lines.find((l) => l.id === "mint").text, /issuer/);
});

test("naira exit loss is reported and scales with amount", async () => {
  const a = (await check(env, "DemoThinPond11111111111111111111111111111111", 50_000)).exit.lossNgn;
  const b = (await check(env, "DemoThinPond11111111111111111111111111111111", 500_000)).exit.lossNgn;
  assert.ok(b > a * 5);
});

test("Pidgin and English both render for every finding", async () => {
  const r = await check(env, "DemoRugToken1111111111111111111111111111111", 50000);
  for (const lang of ["en", "pcm"]) for (const l of r.view[lang].lines) assert.ok(l.text.length > 5, l.id);
});

test("RPC and CoinGecko authority disagreement is flagged", () => {
  const r = analyze({ mint: "x", usdNgn: 1000, info: { mint_authority: "no", freeze_authority: "no" },
    chain: { mintAuthority: "SomeDev", freezeAuthority: null }, pools: [] });
  assert.ok(r.findings.some((f) => f.id === "mismatch"));
});

test("too little data gives 'unknown', not a fake all-clear", () => {
  assert.equal(analyze({ mint: "x", usdNgn: 1000, info: null, chain: null, pools: null }).verdict, "unknown");
});

test("unknown mock token is rejected with the sample list", async () => {
  const r = await check(env, "SomeRealLookingMint111111111111111111111111", 50000);
  assert.equal(r.error, "mock_unknown");
});

test("client script in the page parses", async () => {
  const js = page().match(/<script>([\s\S]*)<\/script>/)[1];
  new Function(js);
});

test("no API key strings in source", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  for (const f of readdirSync("src")) assert.ok(!/CG-[A-Za-z0-9]{16,}/.test(readFileSync("src/" + f, "utf8")), f);
});
