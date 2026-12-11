// Single-page UI. Client JS deliberately avoids backticks so it can live inside this template string.
export function page() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Oga Check: know before you buy</title>
<style>
:root{--bg:#0b1410;--card:#13211a;--ink:#eaf4ee;--mut:#8fa89a;--g:#2fbf71;--y:#f2c14e;--r:#ef5350;--line:#22372c}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:20px 16px 60px}
h1{font-size:28px;margin:8px 0 2px}h1 span{color:var(--g)}
.sub{color:var(--mut);margin:0 0 18px}
.row{display:flex;gap:8px;flex-wrap:wrap}
input,select,button{font:inherit;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);padding:12px}
input{flex:1;min-width:0}button{cursor:pointer;background:var(--g);color:#06150d;border:0;font-weight:700}
button.ghost{background:var(--card);color:var(--ink);border:1px solid var(--line);font-weight:500;font-size:13px;padding:8px 10px}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-top:14px}
.verdict{font-size:26px;font-weight:800}.danger{color:var(--r)}.careful{color:var(--y)}.ok{color:var(--g)}.unknown{color:var(--mut)}
.item{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.item:first-of-type{border-top:0}
.dot{width:10px;height:10px;border-radius:50%;margin-top:8px;flex:none}.dot.bad{background:var(--r)}.dot.warn{background:var(--y)}.dot.ok{background:var(--g)}.dot.unknown{background:var(--mut)}
.t{font-weight:650}.s{font-size:12px;color:var(--mut)}
.banner{background:#2b2410;border:1px solid #5b4a14;color:var(--y);border-radius:10px;padding:8px 12px;font-size:13px;margin-top:12px}
.tabs{display:flex;gap:6px;margin-left:auto}.tabs button{padding:6px 12px;font-size:13px}.tabs .on{background:var(--g);color:#06150d}
details{margin-top:12px;color:var(--mut);font-size:13px}code{font-size:12px;word-break:break-all}
footer{margin-top:28px;color:var(--mut);font-size:13px}a{color:var(--g)}
</style></head><body><main>
<h1>Oga <span>Check</span></h1>
<p class="sub">Paste a Solana token. Find out, in plain words, if you can get your naira back out.</p>
<div class="row"><input id="mint" placeholder="Token mint address" autocomplete="off" spellcheck="false">
<input id="amt" type="number" min="1000" step="1000" value="50000" style="max-width:130px" aria-label="Amount in naira">
<button id="go">Check</button></div>
<div class="chips" id="chips"></div>
<div id="out"></div>
<footer>
<p><b>Powered by <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener">CoinGecko API</a></b>. On-chain data provided by <a href="https://www.geckoterminal.com" target="_blank" rel="noopener">GeckoTerminal</a> (prices, pools, holders, naira rate) and <b>Solana RPC</b> (mint &amp; freeze authority read straight from the chain).</p>
<p>Not financial advice. Built for the CoinGecko × Superteam Long Tail hackathon.</p></footer>
</main>
<script>
var lang="en",last=null,$=function(i){return document.getElementById(i)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function ngn(n){return n==null?"n/a":"\\u20a6"+Math.round(n).toLocaleString("en-NG")}
function render(){
  var r=last;if(!r)return;var v=r.view[lang],h="";
  if(r.mode==="mock")h+='<div class="banner">DEMO DATA. This is the built-in sample set, not live market data.</div>';
  (r.partial||[]).forEach(function(p){h+='<div class="banner">'+esc(p)+'</div>'});
  var name=(r.token.name?esc(r.token.name)+" ("+esc(r.token.symbol||"?")+")":"Unknown token");
  var price=r.token.priceNgn!=null?" &middot; "+(r.token.priceNgn<10?"\\u20a6"+r.token.priceNgn.toPrecision(3):ngn(r.token.priceNgn))+" each":"";
  h+='<div class="card"><div class="row" style="align-items:center"><div class="s">'+name+price+'</div>'+
     '<div class="tabs"><button class="ghost '+(lang==="en"?"on":"")+'" data-l="en">English</button><button class="ghost '+(lang==="pcm"?"on":"")+'" data-l="pcm">Pidgin</button></div></div>'+
     '<div class="verdict '+r.verdict+'">'+v.emoji+" "+esc(v.verdict)+'</div>'+
     '<div class="s">'+r.counts.bad+' red &middot; '+r.counts.warn+' amber &middot; '+r.counts.ok+' green &middot; naira rate '+(r.usdNgn?ngn(r.usdNgn)+"/$":"n/a")+'</div>';
  v.lines.forEach(function(l){
    h+='<div class="item"><div class="dot '+l.level+'"></div><div><div class="t">'+esc(l.title)+'</div><div>'+esc(l.text)+'</div><div class="s">source: '+esc(l.source)+'</div></div></div>'});
  h+='<div class="s" style="margin-top:10px">'+esc(v.disclaimer)+'</div>';
  h+='<details><summary>Where every number came from</summary>'+r.trace.map(function(t){return '<div><code>'+esc(t.source)+' '+esc(t.endpoint)+'</code> &mdash; '+esc(t.label)+' &mdash; '+(t.ok?"ok":esc(t.error||"failed"))+'</div>'}).join("")+'</details></div><div class="s" style="margin-top:8px">Powered by CoinGecko API &middot; On-chain data provided by GeckoTerminal</div>';
  $("out").innerHTML=h;
  Array.prototype.forEach.call(document.querySelectorAll("[data-l]"),function(b){b.onclick=function(){lang=b.getAttribute("data-l");render()}});
}
function run(){
  var m=$("mint").value.trim();if(!m)return;$("out").innerHTML='<div class="card s">Checking\\u2026</div>';
  fetch("/api/check?mint="+encodeURIComponent(m)+"&amount_ngn="+encodeURIComponent($("amt").value)).then(function(r){return r.json()}).then(function(j){
    if(j.error){$("out").innerHTML='<div class="card"><b>'+esc(j.message||j.error)+'</b></div>';return}
    last=j;render();
  }).catch(function(e){$("out").innerHTML='<div class="card">Network problem: '+esc(e.message)+'</div>'});
}
$("go").onclick=run;$("mint").onkeydown=function(e){if(e.key==="Enter")run()};
fetch("/api/samples").then(function(r){return r.json()}).then(function(j){
  $("chips").innerHTML=j.samples.map(function(s){return '<button class="ghost" data-m="'+esc(s.mint)+'">'+esc(s.label)+'</button>'}).join("")+(j.mode==="live"?'<button class="ghost" id="newtok">Check a brand-new token</button>':"");
  if($("newtok"))$("newtok").onclick=function(){$("out").innerHTML='<div class="card s">Finding a brand-new token\u2026</div>';
    fetch("/api/new").then(function(r){return r.json()}).then(function(n){if(n.error){$("out").innerHTML='<div class="card"><b>'+esc(n.message)+'</b></div>';return}$("mint").value=n.mint;$("amt").value=500000;run()})};
  Array.prototype.forEach.call(document.querySelectorAll("[data-m]"),function(b){b.onclick=function(){$("mint").value=b.getAttribute("data-m");run()}});
});
</script></body></html>`;
}
