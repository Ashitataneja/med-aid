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

/**
 * Continuous recognition for the consultation, plus (where the device allows)
 * an audio recording of the doctor so each medicine's own words can be
 * replayed at dose time, and a sound-level meter for the "too noisy" warning.
 */
export function startConsultation(lang, { onInterim, onFinal, onLevel, onSilence, onError }) {
  const finals = []; // { text, startMs, endMs, confidence }
  const t0 = performance.now();
  let active = true;
  let lastHeard = performance.now();
  let pendingStart = null;
  let stream = null;
  let recorder = null;
  const chunks = [];
  let audioCtx = null;
  let levelTimer = null;

  // Android Chrome can't record audio and recognise speech at the same time:
  // there, skip the recording (and the doctor's-words replay) so recognition works.
  const isAndroid = /Android/i.test(navigator.userAgent);
  let failures = 0;
  const releaseMic = () => {
    try { recorder && recorder.state !== 'inactive' && recorder.stop(); } catch (e) { /* ignore */ }
    stream && stream.getTracks().forEach((t) => t.stop());
    clearInterval(levelTimer);
    stream = null; recorder = null;
    onLevel && onLevel(null);
  };

  // audio recording + level meter (optional — recognition works without it)
  if (!isAndroid) (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true } });
      if (!active) { stream.getTracks().forEach((t) => t.stop()); return; }
      if (window.MediaRecorder) {
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.start(1000);
      }
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      audioCtx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      levelTimer = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const x of buf) sum += x * x;
        const rms = Math.sqrt(sum / buf.length);
        const db = 20 * Math.log10(rms || 1e-6); // dBFS, roughly -90 (silent) to 0 (max)
        onLevel && onLevel(Math.max(0, Math.min(1, (db + 70) / 60)));
      }, 150);
    } catch (e) {
      onLevel && onLevel(null);
    }
  })();
  else onLevel && onLevel(null);

  let rec = null;
  function startRec() {
    if (!canListen || !active) return;
    rec = new Recognition();
    rec.lang = locale(lang);
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      lastHeard = performance.now();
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
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { active = false; onError && onError(e.error); return; }
      // the microphone is busy with our own recording — give it to recognition
      if (e.error === 'audio-capture' && stream) { releaseMic(); return; }
      if (e.error !== 'no-speech' && e.error !== 'aborted') failures++;
      if (failures === 4) onError && onError(e.error); // e.g. 'network' — tell the user once
    };
    rec.onresult = ((orig) => (e) => { failures = 0; orig(e); })(rec.onresult);
    // Chrome ends continuous recognition after a pause — restart while recording.
    rec.onend = () => { if (active) setTimeout(startRec, failures > 3 ? 1500 : 150); };
    try { rec.start(); } catch (e) { /* restart race */ }
  }
  startRec();

  const silenceTimer = setInterval(() => {
    if (active && performance.now() - lastHeard > 10000) { lastHeard = performance.now(); onSilence && onSilence(); }
  }, 1000);

  return {
    finals,
    /** Stop everything; resolves with the transcript pieces and the audio (if any). */
    stop() {
      active = false;
      clearInterval(silenceTimer);
      clearInterval(levelTimer);
      try { rec && rec.stop(); } catch (e) { /* ignore */ }
      return new Promise((resolve) => {
        const finish = () => {
          stream && stream.getTracks().forEach((t) => t.stop());
          audioCtx && audioCtx.close().catch(() => {});
          const audio = chunks.length ? new Blob(chunks, { type: chunks[0].type || 'audio/webm' }) : null;
          resolve({ finals, audio });
        };
        if (recorder && recorder.state !== 'inactive') { recorder.onstop = finish; recorder.stop(); } else finish();
      });
    },
  };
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
