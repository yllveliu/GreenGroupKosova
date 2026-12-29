// Faqja e vogël brenda ESP32: hapet në telefon në të njëjtin Wi-Fi ose hotspot, edhe pa internet.
// Vetëm lexon numrat. "Nise nga zero" ndryshon vetëm numrin në këtë faqe, jo paketimet e ruajtura.
#pragma once

const char FAQJA_HTML[] PROGMEM = R"HTML(<!doctype html>
<html lang="sq"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Numëruesi</title>
<style>
*{box-sizing:border-box;margin:0}
body{font-family:-apple-system,Roboto,Arial,sans-serif;background:#f3f7f1;color:#1c2b1a;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:28px 18px;text-align:center}
h1{font-size:20px;color:#2f6b2a}
#prova{display:none;margin-top:10px;background:#ffe9b8;color:#6b4a00;padding:6px 14px;border-radius:99px;font-size:14px}
#n{font-size:min(38vw,190px);line-height:1;font-weight:700;margin-top:22px;font-variant-numeric:tabular-nums}
#t{font-size:20px;margin-top:6px}
#s{margin-top:22px;font-size:18px;padding:10px 20px;border-radius:99px;background:#e2e8df}
#s.po{background:#2f8f2a;color:#fff}
table{margin-top:24px;width:100%;max-width:380px;border-collapse:collapse;font-size:17px}
td{padding:10px 4px;border-top:1px solid #d5ddd1;text-align:left}td+td{text-align:right;font-weight:600}
button{margin-top:26px;font-size:17px;padding:13px 24px;border:1px solid #2f6b2a;background:#fff;color:#2f6b2a;border-radius:12px}
#g{color:#b3261e;margin-top:14px;min-height:22px;font-size:16px}
</style></head><body>
<h1>Green Group Kosova</h1><div id="prova">Provë</div>
<div id="n">0</div><div id="t">paketime</div>
<div id="s">Sensori i lirë</div>
<table><tr><td>Paketimi i fundit</td><td id="f">asnjë</td></tr>
<tr><td>Gjithsej në pajisje</td><td id="gj">0</td></tr>
<tr><td>Presin internetin</td><td id="p">0</td></tr>
<tr><td>Zgjatja e fundit</td><td id="z">-</td></tr>
<tr><td>Sinjale shumë të shkurtra</td><td id="k">0</td></tr>
<tr><td>Wi-Fi</td><td id="w">-</td></tr></table>
<button onclick="zero()">Nise nga zero</button><div id="g"></div>
<script>
const $=i=>document.getElementById(i);
function koha(s){return s<0?'asnjë':s<60?'para '+s+' s':s<3600?'para '+Math.floor(s/60)+' min':'para '+Math.floor(s/3600)+' orë'}
async function lexo(){
 try{
  const c=new AbortController(),k=setTimeout(()=>c.abort(),4000);
  const d=await(await fetch('/te-dhena',{signal:c.signal,cache:'no-store'})).json();clearTimeout(k);
  $('n').textContent=d.n;$('t').textContent=d.n==1?'paketim':'paketime';
  $('gj').textContent=d.gjithsej;$('p').textContent=d.pritje;$('f').textContent=koha(d.fundit);
  $('z').textContent=d.zgjatja?(d.zgjatja/1000).toFixed(1)+' s':'-';$('k').textContent=d.shkurter;
  $('w').textContent=d.rssi>-67?'i mirë':d.rssi>-75?'mesatar':'i dobët';
  $('s').textContent=d.sheh?'Paketim para sensorit':'Sensori i lirë';$('s').className=d.sheh?'po':'';
  $('prova').style.display=d.prova?'block':'none';$('g').textContent='';
 }catch(e){$('g').textContent='S\'ka lidhje me numëruesin'}
 setTimeout(lexo,700);
}
async function zero(){if(confirm('Ta nis numrin nga zero? Paketimet e ruajtura nuk fshihen.'))await fetch('/zero',{method:'POST'}).catch(()=>{})}
lexo();
</script></body></html>)HTML";
