// Android WebView mein browser wali speech recognition aur speech synthesis nahi hoti: dono phone ki apni service se chalti hain
(() => {
  const P = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LittleWorld; if (!P) return;
  const set = (o, k, v) => Object.defineProperty(o, k, { value: v, configurable: true, writable: true });
  let cur = null, lastEnd = 0;
  P.addListener('sr', e => {
    const r = cur; if (!r) return;
    if (e.type == 'start') r.onstart && r.onstart();
    else if (e.type == 'speechstart') r.onspeechstart && r.onspeechstart();
    else if (e.type == 'speechend') r.onspeechend && r.onspeechend();
    else if (e.type == 'result') {
      const x = (e.alts || []).map(t => ({ transcript: t })); x.isFinal = !!e.final;
      if (x.length && r.onresult) r.onresult({ resultIndex: 0, results: [x] });
    } else if (e.type == 'error') {
      if (e.error == 'language') return micOff('Is phone mein yeh zaban nahi. Settings mein doosri chunein');
      if (e.error == 'missing') return micOff('Is phone mein awaaz pehchanne wali service nahi');
      r.onerror && r.onerror({ error: e.error });
    } else if (e.type == 'end') { cur = null; lastEnd = performance.now(); r.onend && r.onend(); }
  });
  set(window, 'SpeechRecognition', class {
    start() { // service ko do dafa ke darmiyan thora waqfa chahiye
      if (this.w || cur == this) return;
      this.w = setTimeout(() => { this.w = 0; cur = this; P.start({ lang: this.lang }); }, Math.max(0, lastEnd + 350 - performance.now()));
    }
    stop() { if (this.w) { clearTimeout(this.w); this.w = 0; const f = this.onend; if (f) setTimeout(f, 0); } else if (cur == this) P.stop(); }
    abort() { this.stop(); }
  });
  set(navigator, 'mediaDevices', { getUserMedia: async () => { if (!(await P.mic()).ok) throw new Error('not-allowed'); return { getTracks: () => [] }; } });
  // sirf bachay ka naam bolne ke liye
  set(window, 'SpeechSynthesisUtterance', class { constructor(t) { this.text = t; } });
  let n = 0;
  set(window, 'speechSynthesis', {
    getVoices: () => [{ lang: 'en-IN', name: 'phone', localService: true }],
    cancel() { n++; P.chup(); },
    speak(u) { const me = n; P.say({ text: u.text, rate: u.rate || 1 }).then(() => { if (me == n && u.onend) u.onend(); }, () => { if (me == n && u.onerror) u.onerror(); }); }
  });
})();
