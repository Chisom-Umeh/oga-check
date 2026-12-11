// Plain-English and Nigerian Pidgin copy. Templates only; numbers come from the data.
import { ngn } from "./analyze.js";

const m = (n) => (n >= 1e6 ? "$" + (n / 1e6).toFixed(1) + "m" : n >= 1e3 ? "$" + (n / 1e3).toFixed(0) + "k" : "$" + Math.round(n));

export const VERDICT = {
  danger:  { en: "Don't touch it", pcm: "No touch am", emoji: "🛑" },
  careful: { en: "Be careful", pcm: "Waka with care", emoji: "⚠️" },
  ok:      { en: "No big red flags", pcm: "E dey look okay", emoji: "✅" },
  unknown: { en: "Not enough data to judge", pcm: "Data no reach to judge am", emoji: "❔" },
};

export const TITLES = {
  mint: { en: "Can new tokens be printed?", pcm: "Dem fit print more?" },
  freeze: { en: "Can your wallet be frozen?", pcm: "Dem fit freeze your token?" },
  mismatch: { en: "Sources disagree", pcm: "Di two sources no agree" },
  liquidity: { en: "Can you get out? (liquidity)", pcm: "You fit comot? (liquidity)" },
  exit: { en: "Cost to exit", pcm: "Wetin e go cost make you sell" },
  age: { en: "How new is it?", pcm: "How old be am?" },
  sells: { en: "Buying vs selling today", pcm: "Who dey buy, who dey sell today" },
  holders: { en: "Who holds it?", pcm: "Who hold am?" },
  dev: { en: "Creator's bag", pcm: "Wetin creator hold" },
  honeypot: { en: "Honeypot check", pcm: "Honeypot check" },
  gt: { en: "GeckoTerminal trust score", pcm: "GeckoTerminal trust score" },
};

export function sentence(f, lang) {
  const pcm = lang === "pcm";
  const v = f.value;
  switch (f.id) {
    case "mint":
      if (f.level === "unknown") return pcm ? "We no fit confirm this one." : "We couldn't confirm this.";
      if (v === "issuer") return pcm ? "Di company wey issue am fit print more. Dat one normal for stablecoin; just trust di issuer." : "The issuer can mint more. That's normal for a regulated stablecoin; you are trusting the issuer.";
      return v === "open"
        ? (pcm ? "Di creator fit still print more of dis token. E fit crash wetin you hold." : "The creator can still print new tokens, which can crash the price of what you hold.")
        : (pcm ? "Nobody fit print more of dis token." : "Nobody can print more of this token.");
    case "freeze":
      if (v === "issuer") return pcm ? "Di issuer fit freeze accounts (normal for stablecoin)." : "The issuer can freeze accounts (normal for a stablecoin).";
      return v === "set"
        ? (pcm ? "Somebody get power to freeze token accounts. Normal for some stablecoins, wahala for random coins." : "Someone holds the power to freeze token accounts. Normal for some stablecoins, a worry for random coins.")
        : (pcm ? "Nobody fit freeze your tokens." : "Nobody can freeze your tokens.");
    case "mismatch":
      return pcm ? `Chain talk one thing, CoinGecko talk another (${v}). Wait small before you buy.` : `The chain and CoinGecko disagree (${v}). Wait and re-check before buying.`;
    case "liquidity":
      return v === "unavailable"
        ? (pcm ? "We no see liquidity data." : "No liquidity data available.")
        : (pcm ? `Money inside di pools na ${m(v)} (about ${ngn(f.valueNgn)}). ${f.level === "ok" ? "E deep reasonably." : "E thin; your sell go move di price."}`
               : `Pools hold about ${m(v)} (${ngn(f.valueNgn)}). ${f.level === "ok" ? "Reasonably deep." : "Thin: your own sale will move the price."}`);
    case "exit":
      return pcm
        ? `If you put ${ngn(v.amountNgn)} come sell am back for ${v.pool}, you go lose about ${ngn(v.lossNgn)} (${v.lossPct.toFixed(1)}%) for slippage and fees.`
        : `Put in ${ngn(v.amountNgn)} and sell straight back in ${v.pool}: expect to lose about ${ngn(v.lossNgn)} (${v.lossPct.toFixed(1)}%) to slippage and fees.`;
    case "age": {
      const unit = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
      const d = v < 1 / 24 ? unit(Math.max(1, Math.round(v * 1440)), "minute") : v < 1 ? unit(Math.max(1, Math.round(v * 24)), "hour") : unit(Math.round(v), "day");
      return pcm ? `Di oldest pool dey ${d} old. ${f.level === "ok" ? "" : "Too new; plenty rug-pulls happen for first days."}`
                 : `The oldest pool is ${d} old. ${f.level === "ok" ? "" : "Very new: most rug-pulls happen in the first days."}`;
    }
    case "sells":
      return pcm ? `Last 24h: ${v.buys} buys vs ${v.sells} sells. ${f.level === "warn" ? "Pipo dey run comot." : "Normal."}`
                 : `Last 24h: ${v.buys} buys vs ${v.sells} sells. ${f.level === "warn" ? "Sellers dominate." : "Looks balanced."}`;
    case "holders":
      return pcm ? `Top 10 wallets hold ${v.top10.toFixed(0)}% (${v.count.toLocaleString("en-NG")} holders). Dis number include exchange and treasury wallets.`
                 : `The top 10 wallets hold ${v.top10.toFixed(0)}% of supply across ${v.count.toLocaleString("en-NG")} holders. This includes exchange and treasury wallets.`;
    case "dev":
      return pcm ? `Creator wallet hold ${v}% of di supply.` : `The creator's wallet holds ${v}% of supply.`;
    case "honeypot":
      return pcm ? "Dem flag am as honeypot: you fit buy but no fit sell." : "Flagged as a honeypot: you may be able to buy but not sell.";
    case "gt":
      return pcm ? `GeckoTerminal trust score na ${Math.round(v)}/100.` : `GeckoTerminal trust score is ${Math.round(v)}/100.`;
  }
  return "";
}

export const DISCLAIMER = {
  en: "Not financial advice. A clean result is not a guarantee. Exit cost is an estimate from pool size.",
  pcm: "No be financial advice. Clean result no mean say e safe 100%. Exit cost na estimate from pool size.",
};
