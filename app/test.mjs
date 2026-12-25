// Emulator par lagi app ko andar se check karta hai (WebView DevTools ke zariye)
import { execSync } from 'child_process'; import fs from 'fs';
const sh = c => execSync(c, { encoding: 'utf8' }).trim(), nap = t => new Promise(r => setTimeout(r, t)), ID = 'io.github.hamz4arif.littleworld';
fs.mkdirSync('shots', { recursive: true }); const shot = n => execSync(`adb exec-out screencap -p > shots/${n}.png`);
let pid = ''; for (let i = 0; i < 30 && !pid; i++) { try { pid = sh('adb shell pidof ' + ID); } catch { await nap(1000); } }
sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
let page; for (let i = 0; i < 40 && !page; i++) { try { page = (await (await fetch('http://localhost:9222/json')).json()).find(p => p.type == 'page'); } catch { } if (!page) await nap(1000); }
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const wait = {}, errs = []; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait[m.id]?.(m); else if (m.method == 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
const cdp = (method, params = {}) => new Promise((r, j) => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); setTimeout(() => j(Error('timeout ' + method)), 60000); });
const js = async x => { const r = (await cdp('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
await cdp('Runtime.enable'); const out = {};
for (let i = 0; i < 60; i++) { if (await js("return !document.getElementById('load')&&typeof LEARN!='undefined'")) break; await nap(1000); }
await nap(1500); shot('1-naam');
out.info = await js("return {ua:navigator.userAgent.match(/Chrome\\/\\d+/)[0],cheezein:LEARN.length,size:innerWidth+'x'+innerHeight,plugin:!!Capacitor.Plugins.LittleWorld,poocha:!naam.hidden}");
out.naamBola = await js("return await new Promise(r=>{const u=new SpeechSynthesisUtterance('Ayesha');u.onend=()=>r('bola');u.onerror=()=>r('awaaz nahi');speechSynthesis.speak(u);setTimeout(()=>r('timeout'),15000)})");
await js("naamRakho('Ayesha')"); await nap(1200); shot('2-khel');
out.salaam = await js('return msg');
out.clip = await js("return await new Promise(r=>{speak([[PRAISE[0],.9],[SP.car,.7]],()=>r('poora'));setTimeout(()=>r('timeout'),20000)})");
await js("setView('jungle')"); await nap(1500); shot('3-jungle'); await js("setView('sea')"); await nap(1500); shot('4-samundar'); await js("setView('road')");
await js("window.EV=[];Capacitor.Plugins.LittleWorld.addListener('sr',e=>EV.push(e.type+(e.error?':'+e.error:'')));document.getElementById('mic').click()"); await nap(9000);
out.mic = await js("return {ev:EV.slice(0,12),n:EV.length,micOn,likha:document.getElementById('heard').textContent}"); shot('5-mic');
await js("if(micOn)micOff();document.getElementById('learnB').click()"); await nap(900); shot('6-hisse'); await js("document.querySelector('#hg button').click()"); await nap(2500); shot('6-seekho'); out.seekho = await js("const r=document.getElementById('lc').textContent;learnEnd();if(micOn)micOff();return r");
// asli natija aaye to khel theek jawab deta hai?
out.bola = await js("const n=acts.length;respond(['elephant']);return {naye:acts.length-n,msg}");
await js("document.getElementById('setB').click()"); await nap(700); shot('7-settings'); await js("document.getElementById('setX').click()");
sh('adb shell input keyevent KEYCODE_HOME'); await nap(2000); out.zinda = sh('adb shell pidof ' + ID) == pid;
sh(`adb shell am start -n ${ID}/.MainActivity`); await nap(2500); shot('8-wapas');
out.errs = errs; console.log(JSON.stringify(out, null, 1)); fs.writeFileSync('shots/natija.json', JSON.stringify(out, null, 1));
if (out.info.cheezein != 250 || !out.info.plugin || errs.length || !out.zinda || out.clip != 'poora') process.exit(1); process.exit(0);
