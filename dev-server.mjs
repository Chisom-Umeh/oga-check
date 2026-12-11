// Local runner: wraps the Worker's fetch handler in a Node HTTP server. No dependencies.
// Reads .env (simple KEY=VALUE) so the CoinGecko key never touches the repo.
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import worker from "./src/index.js";

const env = { ...process.env };
if (existsSync(".env")) for (const l of readFileSync(".env", "utf8").split("\n")) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !l.trim().startsWith("#") && env[m[1]] === undefined) env[m[1]] = m[2];
}
const port = Number(env.PORT) || 8787;
http.createServer(async (req, res) => {
  const r = await worker.fetch(new Request(`http://localhost:${port}${req.url}`, { method: req.method }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log(`Oga Check on http://localhost:${port}  (mode=${env.OGA_MODE || "mock"}, key=${(env.COINGECKO_PRO_API_KEY || env.COINGECKO_API_KEY) ? "set" : "none"})`));
