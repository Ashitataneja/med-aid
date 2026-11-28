// Voice in and voice out, using only what the browser provides
// (Web Speech API). No API keys, no servers.

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export const canListen = Boolean(Recognition);
export const canSpeak = 'speechSynthesis' in window;

const LOCALES = { hi: 'hi-IN', en: 'en-IN' };
export const locale = (lang) => LOCALES[lang] || 'hi-IN';

// ---------- speaking ----------

let voices = [];
function loadVoices() { voices = canSpeak ? speechSynthesis.getVoices() : []; }
if (canSpeak) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

function pickVoice(loc, preferMale = false) {
  const exact = voices.filter((v) => v.lang.replace('_', '-') === loc);
  const pool = exact.length ? exact : voices.filter((v) => v.lang.startsWith(loc.slice(0, 2)));
  if (!pool.length) return null;
  const male = pool.find((v) => /male|ravi|hemant|prabhat/i.test(v.name) && !/female/i.test(v.name));
  return preferMale && male ? male : pool[0];
}

export const voiceSettings = { rate: 0.9 };

/** null = can't tell yet; false = this phone has no voice for the language. */
export function hasVoiceFor(lang) {
  if (!canSpeak) return false;
  if (!voices.length) loadVoices();
  if (!voices.length) return null;
  return voices.some((v) => v.lang.replace('_', '-').startsWith(locale(lang).slice(0, 2)));
}

/** Speak text and resolve when finished. `asDoctor` uses a different voice for the sample doctor. */
export function speak(text, lang = 'hi', { asDoctor = false } = {}) {
  return new Promise((resolve) => {
    if (!canSpeak || !text) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale(lang);
    const v = pickVoice(u.lang, asDoctor);
    if (v) u.voice = v;
    u.rate = asDoctor ? 1 : voiceSettings.rate;
    u.pitch = asDoctor ? 0.85 : 1;
    let finished = false;
    const done = () => { if (!finished) { finished = true; resolve(); } };
    u.onend = done;
    u.onerror = done;
    // Some browsers never fire onend — don't hang the flow.
    setTimeout(done, 1500 + text.length * 120);
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { if (canSpeak) speechSynthesis.cancel(); }

// ---------- listening for a short answer ----------

/**
 * Listen once for a short reply ("haan", "le li", a correction...).
 * Resolves with { text, confidence } or null after `timeoutMs` of nothing.
 */
let abortCurrent = null;
/** Stop any short listen in progress (e.g. when the user taps a button instead). */
export function abortListening() { if (abortCurrent) abortCurrent(); }

export function listenOnce(lang = 'hi', { timeoutMs = 6000, onInterim } = {}) {
  return new Promise((resolve) => {
    if (!canListen) return resolve(null);
    abortListening();
    const rec = new Recognition();
    rec.lang = locale(lang);
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let best = null;
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      abortCurrent = null;
      clearTimeout(timer);
      try { rec.abort(); } catch (e) { /* already stopped */ }
      resolve(val);
    };
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      const text = r[0].transcript.trim();
      if (onInterim) onInterim(text);
      if (r.isFinal) finish({ text, confidence: r[0].confidence || 0.5 });
      else best = { text, confidence: 0.4 };
    };
    rec.onerror = () => finish(best);
    rec.onend = () => finish(best);
    const timer = setTimeout(() => finish(best), timeoutMs);
    abortCurrent = () => finish(null);
    try { rec.start(); } catch (e) { finish(null); }
  });
}

// ---------- recording the consultation ----------

/** Plain-language meaning of each speech-recognition error, and what to do. */
export const ERROR_HELP = {
  'not-allowed': { hi: 'माइक की अनुमति नहीं मिली। पता-बार में 🔒 दबाएँ → माइक्रोफ़ोन → अनुमति दें, फिर पेज रीलोड करें।', en: 'Microphone permission is blocked. Tap 🔒 in the address bar → Microphone → Allow, then reload.' },
  'service-not-allowed': { hi: 'यह ब्राउज़र आवाज़ पहचान की अनुमति नहीं देता। Google Chrome में खोलें।', en: 'This browser does not allow speech recognition. Open in Google Chrome.' },
  'network': { hi: 'आवाज़ पहचान के लिए इंटरनेट चाहिए (या यह ब्राउज़र, जैसे Brave, इसे रोकता है)। Chrome में, इंटरनेट के साथ खोलें।', en: 'Speech recognition needs internet (or this browser, e.g. Brave, blocks it). Use Chrome, online.' },
  'audio-capture': { hi: 'माइक नहीं मिला या कोई और ऐप इसे इस्तेमाल कर रहा है। बाकी ऐप बंद करें।', en: 'No microphone found, or another app is using it. Close other apps.' },
  'language-not-supported': { hi: 'इस ब्राउज़र में हिंदी पहचान नहीं है — अंग्रेज़ी में सुन रही हूँ।', en: 'This browser cannot recognise Hindi — listening in English instead.' },
  'insecure': { hi: 'माइक सिर्फ़ https:// लिंक पर चलता है। GitHub Pages वाला लिंक खोलें, या कंप्यूटर पर localhost से।', en: 'The microphone only works on an https:// link. Open the GitHub Pages link, or localhost on the computer.' },
  'browser-blocked': { hi: 'यह ब्राउज़र (जैसे Dia, Arc, Brave) Chrome जैसा दिखता है, पर इसमें Google की आवाज़-पहचान सेवा नहीं है। Med-Aid को Google Chrome, Safari या Edge में खोलें।', en: 'This browser (e.g. Dia, Arc, Brave) looks like Chrome but lacks Google’s speech service. Open Med-Aid in Google Chrome, Safari or Edge.' },
  'aborted': { hi: 'आवाज़ पहचान शुरू होते ही बंद हो गई। यह ब्राउज़र (जैसे Dia, Arc, Brave) शायद Google की आवाज़-पहचान सेवा नहीं देता। Google Chrome, Safari या Edge में खोलें।', en: 'Speech recognition stopped as soon as it started. This browser (e.g. Dia, Arc, Brave) probably lacks Google’s speech service. Open in Google Chrome, Safari or Edge.' },
  'no-words': { hi: 'माइक आवाज़ सुन रहा है, पर शब्द नहीं आ रहे। जाँचें: (1) Chrome सेटिंग → माइक्रोफ़ोन में सही माइक चुना हो (जैसे MacBook माइक, ब्लूटूथ हेडफ़ोन नहीं), (2) इंटरनेट चालू हो, (3) साफ़ और पास से बोलें। या नीचे टाइप करें।', en: 'The mic hears sound but no words come back. Check: (1) Chrome Settings → Microphone uses the right mic (e.g. the MacBook mic, not Bluetooth headphones), (2) internet is on, (3) speak clearly and close. Or type below.' },
  'no-words-again': { hi: 'कुछ देर से शब्द नहीं आ रहे। पास से, साफ़ बोलें — या नीचे टाइप करें।', en: 'No words for a while. Speak closer and clearly — or type below.' },
  'unsupported': { hi: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Google Chrome में खोलें।', en: 'This browser has no speech recognition. Open in Google Chrome.' },
};

/**
 * Continuous recognition for the consultation.
 * Only speech recognition uses the microphone here — opening the mic a second
 * time (to save audio) makes recognition fail silently on many phones.
 * onStatus reports what the browser is doing: 'starting', 'mic-on', 'hearing', or an error code.
 */
export function startConsultation(lang, { onInterim, onFinal, onSilence, onError, onStatus, onEvent }) {
  const finals = []; // { text, startMs, endMs, confidence }
  const t0 = performance.now();
  let active = true;
  let lastHeard = performance.now();
  let pendingStart = null;
  let failures = 0;
  let abortedEarly = 0;
  let loc = locale(lang);
  const status = (x) => onStatus && onStatus(x);
  const ev = (name, data) => onEvent && onEvent(name, data);
  let sessions = 0;
  let resultsSeen = 0;
  let speechSince = null;

  if (!window.isSecureContext) { active = false; setTimeout(() => onError && onError('insecure'), 0); }
  else if (!canListen) { active = false; setTimeout(() => onError && onError('unsupported'), 0); }

  let rec = null;
  function startRec() {
    if (!active) return;
    rec = new Recognition();
    rec.lang = loc;
    rec.continuous = true;
    rec.interimResults = true;
    sessions++;
    rec.onstart = () => { ev('start', `#${sessions} ${loc}`); };
    rec.onspeechstart = () => { ev('speechstart'); status('hearing'); if (speechSince === null) speechSince = performance.now(); };
    rec.onresult = (e) => {
      resultsSeen++;
      speechSince = null;
      ev('result', e.results[e.results.length - 1][0].transcript.slice(0, 40));
      failures = 0;
      abortedEarly = 0;
      lastHeard = performance.now();
      status('hearing');
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (pendingStart === null) pendingStart = performance.now() - t0;
        if (r.isFinal) {
          const item = { text: r[0].transcript.trim(), confidence: r[0].confidence || 0.5, startMs: Math.max(0, pendingStart - 500), endMs: performance.now() - t0 + 300 };
          pendingStart = null;
          if (item.text) { finals.push(item); onFinal && onFinal(item, finals); }
        } else interim += r[0].transcript;
      }
      onInterim && onInterim(interim);
    };
    let gotAudio = false;
    rec.onaudiostart = () => { gotAudio = true; ev('audiostart'); status('mic-on'); };
    rec.onerror = (e) => {
      ev('error', e.error);
      // "aborted" before the mic ever opened, again and again = the browser has no speech service
      if (e.error === 'aborted' && !gotAudio) { abortedEarly++; if (abortedEarly === 3) { active = false; onError && onError('browser-blocked'); } return; }
      if (e.error === 'no-speech' || e.error === 'aborted') return; // normal pauses — just restart
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { active = false; onError && onError(e.error); return; }
      if (e.error === 'language-not-supported' && loc !== 'en-IN') { loc = 'en-IN'; onError && onError(e.error); return; }
      failures++;
      if (failures === 3) onError && onError(e.error); // e.g. 'network', 'audio-capture' — tell the user once
    };
    // Chrome ends continuous recognition after a pause — restart while recording.
    rec.onend = () => { ev('end'); if (active) setTimeout(startRec, failures > 2 ? 1500 : 250); };
    try { rec.start(); } catch (e) {
      // the previous recogniser may still be closing — try again shortly
      ev('start-failed', e.message);
      setTimeout(startRec, 400);
    }
  }
  // give any earlier listening a moment to release the mic
  setTimeout(startRec, 350);

  let warnedNoWords = false;
  const silenceTimer = setInterval(() => {
    // silence = no words AND no speech detected (if speech is detected, the no-words warning handles it)
    if (active && speechSince === null && performance.now() - lastHeard > 10000) { lastHeard = performance.now(); onSilence && onSilence(); }
    // speech detected for 10 s but no words came back from the recogniser
    if (active && !warnedNoWords && speechSince !== null && performance.now() - speechSince > 10000) {
      warnedNoWords = true;
      onError && onError(resultsSeen ? 'no-words-again' : 'no-words');
    }
  }, 1000);

  return {
    finals,
    /** Stop listening; resolves with the transcript pieces. */
    stop() {
      active = false;
      clearInterval(silenceTimer);
      try { rec && rec.stop(); } catch (e) { /* ignore */ }
      return new Promise((resolve) => setTimeout(() => resolve({ finals, audio: null }), 300));
    },
  };
}

/** Mic test: listen for a few seconds and report every browser event. */
export function micTest(lang, onEvent, seconds = 8) {
  const info = {
    secure: window.isSecureContext,
    recognition: canListen,
    browser: navigator.userAgent,
  };
  onEvent('info', info);
  if (!info.secure) return onEvent('error', 'insecure');
  if (!canListen) return onEvent('error', 'unsupported');
  if (navigator.permissions) navigator.permissions.query({ name: 'microphone' }).then((p) => onEvent('permission', p.state)).catch(() => {});
  const rec = new Recognition();
  rec.lang = locale(lang);
  rec.continuous = true;
  rec.interimResults = true;
  ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'end'].forEach((ev) => { rec['on' + ev] = () => onEvent(ev); });
  rec.onresult = (e) => { const r = e.results[e.results.length - 1]; onEvent(r.isFinal ? 'final' : 'interim', r[0].transcript); };
  rec.onerror = (e) => onEvent('error', e.error);
  try { rec.start(); } catch (e) { onEvent('error', 'start-failed: ' + e.message); }
  setTimeout(() => { try { rec.stop(); } catch (e) { /* ignore */ } }, seconds * 1000);
}

// ---------- alarm sound ----------

let ctx = null;
export function beep(times = 3) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = i % 2 ? 660 : 880;
      o.connect(g); g.connect(ctx.destination);
      const at = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.6, at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
      o.start(at); o.stop(at + 0.3);
    }
  } catch (e) { /* no audio */ }
  return new Promise((r) => setTimeout(r, times * 350 + 100));
}

/** Browsers only allow sound after a tap — call this on the first tap. */
export function unlockAudio() {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch (e) { /* ignore */ }
  if (canSpeak) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); }
}
